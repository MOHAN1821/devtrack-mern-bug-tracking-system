const { z } = require('zod');
const Project = require('../models/Project');
const Bug = require('../models/Bug');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const Activity = require('../models/Activity');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex, paginate, parseSort } = require('../utils/helpers');
const { loadProjectForUser, isProjectLead } = require('../services/access');
const { emitToProject, syncMembership } = require('../services/realtime');
const { logActivity, notifyUsers } = require('../services/activity');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const projectSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(2000).optional(),
  manager: objectId.nullable().optional(),
  members: z.array(objectId).optional(),
  deadline: z.coerce.date().nullable().optional(),
  status: z.enum(['active', 'on_hold', 'completed']).optional(),
});

const populate = [
  { path: 'manager', select: 'name email' },
  { path: 'owner', select: 'name' },
  { path: 'members', select: 'name email role title' },
];

// Progress = finished work items / all work items (tasks done + bugs resolved/closed).
async function progressFor(projectIds) {
  const [tasks, bugs] = await Promise.all([
    Task.aggregate([{ $match: { project: { $in: projectIds } } }, { $group: { _id: { p: '$project', done: { $eq: ['$status', 'done'] } }, n: { $sum: 1 } } }]),
    Bug.aggregate([{ $match: { project: { $in: projectIds } } }, { $group: { _id: { p: '$project', done: { $in: ['$status', ['resolved', 'closed']] } }, n: { $sum: 1 } } }]),
  ]);
  const map = {};
  [...tasks, ...bugs].forEach(({ _id, n }) => {
    const k = String(_id.p);
    map[k] = map[k] || { done: 0, total: 0 };
    map[k].total += n;
    if (_id.done) map[k].done += n;
  });
  return (id) => {
    const m = map[String(id)];
    return m && m.total ? Math.round((m.done / m.total) * 100) : 0;
  };
}

const withProgress = async (projects) => {
  const getP = await progressFor(projects.map((p) => p._id));
  return projects.map((p) => ({ ...p.toObject(), progress: getP(p._id) }));
};

// Members always include owner + manager so access checks stay simple.
const buildMembers = (owner, manager, members = []) => [...new Set([String(owner), manager && String(manager), ...members.map(String)].filter(Boolean))];

exports.listProjects = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query, 12);
  const filter = req.user.role === 'admin' ? {} : { members: req.user._id };
  if (req.query.search) filter.name = new RegExp(escapeRegex(String(req.query.search)), 'i');
  if (req.query.status) filter.status = req.query.status;
  const sort = parseSort(req.query.sort, ['createdAt', 'deadline', 'name']);
  const [projects, total] = await Promise.all([
    Project.find(filter).populate(populate).sort(sort).skip(skip).limit(limit),
    Project.countDocuments(filter),
  ]);
  res.json({ data: await withProgress(projects), page, pages: Math.ceil(total / limit), total });
});

exports.createProject = asyncHandler(async (req, res) => {
  const data = projectSchema.parse(req.body);
  const project = await Project.create({
    ...data,
    owner: req.user._id,
    members: buildMembers(req.user._id, data.manager, data.members),
  });
  syncMembership(project._id, project.members);
  await logActivity({ project: project._id, actor: req.user, action: 'project.created', entityType: 'project', entityId: project._id, message: `${req.user.name} created project "${project.name}"` });
  await notifyUsers(project.members, req.user, { message: `You were added to project "${project.name}"`, type: 'project', project: project._id, entityType: 'project', entityId: project._id });
  await project.populate(populate);
  res.status(201).json({ project: { ...project.toObject(), progress: 0 } });
});

exports.getProject = asyncHandler(async (req, res) => {
  const project = await loadProjectForUser(req.user, req.params.id);
  await project.populate(populate);
  const [withP] = await withProgress([project]);
  const [bugCount, taskCount] = await Promise.all([Bug.countDocuments({ project: project._id }), Task.countDocuments({ project: project._id })]);
  res.json({ project: { ...withP, bugCount, taskCount } });
});

exports.updateProject = asyncHandler(async (req, res) => {
  const project = await loadProjectForUser(req.user, req.params.id);
  if (!isProjectLead(req.user, project)) throw new ApiError(403, 'Only admins or the project manager can edit a project');
  const data = projectSchema.partial().parse(req.body);
  const before = project.members.map(String);

  ['name', 'description', 'deadline', 'status'].forEach((k) => { if (data[k] !== undefined) project[k] = data[k]; });
  if (data.manager !== undefined) project.manager = data.manager;
  if (data.members !== undefined || data.manager !== undefined) {
    project.members = buildMembers(project.owner, project.manager, data.members ?? project.members);
  }
  await project.save();

  const after = project.members.map(String);
  const added = after.filter((id) => !before.includes(id));
  const removed = before.filter((id) => !after.includes(id));
  syncMembership(project._id, added, removed);
  if (added.length) await notifyUsers(added, req.user, { message: `You were added to project "${project.name}"`, type: 'project', project: project._id, entityType: 'project', entityId: project._id });

  await logActivity({ project: project._id, actor: req.user, action: 'project.updated', entityType: 'project', entityId: project._id, message: `${req.user.name} updated project "${project.name}"` });
  await project.populate(populate);
  const [withP] = await withProgress([project]);
  emitToProject(project._id, 'project:updated', withP);
  res.json({ project: withP });
});

exports.deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) throw new ApiError(404, 'Project not found');
  await Promise.all([
    Bug.deleteMany({ project: project._id }),
    Task.deleteMany({ project: project._id }),
    Comment.deleteMany({ project: project._id }),
    Activity.deleteMany({ project: project._id }),
    Notification.deleteMany({ project: project._id }),
  ]);
  await project.deleteOne();
  emitToProject(project._id, 'project:deleted', { _id: project._id, name: project.name });
  res.json({ message: 'Project deleted' });
});
