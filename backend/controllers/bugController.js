const { z } = require('zod');
const Bug = require('../models/Bug');
const Comment = require('../models/Comment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex, paginate, parseSort } = require('../utils/helpers');
const { accessibleProjectIds, loadProjectForUser, isProjectLead, assertMember } = require('../services/access');
const { emitToProject } = require('../services/realtime');
const { logActivity, notifyUsers } = require('../services/activity');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const PRIORITIES = ['low', 'medium', 'high', 'critical'];
const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];

const bugSchema = z.object({
  project: objectId,
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(3).max(5000),
  stepsToReproduce: z.string().trim().max(3000).optional(),
  expectedResult: z.string().trim().max(1000).optional(),
  actualResult: z.string().trim().max(1000).optional(),
  priority: z.enum(PRIORITIES).optional(),
  status: z.enum(STATUSES).optional(),
  assignee: objectId.nullable().optional(),
  dueDate: z.coerce.date().nullable().optional(),
});

const populate = [
  { path: 'assignee', select: 'name email' },
  { path: 'reporter', select: 'name email' },
  { path: 'project', select: 'name' },
  { path: 'history.by', select: 'name' },
];

exports.listBugs = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query, 10);
  const { project, status, priority, assignee, search } = req.query;
  const filter = {};

  if (project) {
    await loadProjectForUser(req.user, project); // 403/404 if not allowed
    filter.project = project;
  } else if (req.user.role !== 'admin') {
    filter.project = { $in: await accessibleProjectIds(req.user) };
  }
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (assignee === 'me') filter.assignee = req.user._id;
  else if (assignee === 'unassigned') filter.assignee = null;
  else if (assignee) filter.assignee = assignee;
  if (search) {
    const re = new RegExp(escapeRegex(String(search)), 'i');
    filter.$or = [{ title: re }, { description: re }];
  }

  const sort = parseSort(req.query.sort, ['createdAt', 'dueDate', 'priority', 'updatedAt']);
  const [bugs, total] = await Promise.all([
    Bug.find(filter).populate(populate.slice(0, 3)).sort(sort).skip(skip).limit(limit),
    Bug.countDocuments(filter),
  ]);
  res.json({ data: bugs, page, pages: Math.ceil(total / limit), total });
});

exports.createBug = asyncHandler(async (req, res) => {
  const data = bugSchema.parse(req.body);
  const project = await loadProjectForUser(req.user, data.project);
  assertMember(project, data.assignee);

  const bug = await Bug.create({ ...data, reporter: req.user._id, assignee: data.assignee || undefined });
  await bug.populate(populate);
  emitToProject(project._id, 'bug:created', bug);
  await logActivity({ project: project._id, actor: req.user, action: 'bug.created', entityType: 'bug', entityId: bug._id, message: `${req.user.name} reported bug "${bug.title}"` });
  if (data.assignee) {
    await notifyUsers([data.assignee], req.user, { message: `${req.user.name} assigned you bug "${bug.title}"`, type: 'bug', project: project._id, entityType: 'bug', entityId: bug._id });
  }
  res.status(201).json({ bug });
});

exports.getBug = asyncHandler(async (req, res) => {
  const bug = await Bug.findById(req.params.id).populate(populate);
  if (!bug) throw new ApiError(404, 'Bug not found');
  await loadProjectForUser(req.user, bug.project._id);
  res.json({ bug });
});

const TRACKED = ['title', 'status', 'priority', 'assignee'];

exports.updateBug = asyncHandler(async (req, res) => {
  const bug = await Bug.findById(req.params.id);
  if (!bug) throw new ApiError(404, 'Bug not found');
  const project = await loadProjectForUser(req.user, bug.project);
  const data = bugSchema.omit({ project: true }).partial().parse(req.body);
  if (data.assignee !== undefined) assertMember(project, data.assignee);

  // Build the change history before applying updates.
  const prevAssignee = bug.assignee ? String(bug.assignee) : null;
  const prevStatus = bug.status;
  TRACKED.forEach((field) => {
    if (data[field] === undefined) return;
    const from = field === 'assignee' ? prevAssignee : bug[field];
    const to = data[field] === null ? null : String(data[field]);
    if (String(from ?? '') !== String(to ?? '')) {
      bug.history.push({ field, from: from ? String(from) : '', to: to || '', by: req.user._id });
    }
  });
  Object.entries(data).forEach(([k, v]) => { bug[k] = v === null ? undefined : v; });
  await bug.save();
  await bug.populate(populate);

  emitToProject(project._id, 'bug:updated', bug);
  const statusChanged = Boolean(data.status) && data.status !== prevStatus;
  await logActivity({
    project: project._id, actor: req.user, action: 'bug.updated', entityType: 'bug', entityId: bug._id,
    message: statusChanged ? `${req.user.name} moved bug "${bug.title}" to ${data.status.replace('_', ' ')}` : `${req.user.name} updated bug "${bug.title}"`,
  });

  const newAssignee = data.assignee && data.assignee !== prevAssignee ? data.assignee : null;
  if (newAssignee) await notifyUsers([newAssignee], req.user, { message: `${req.user.name} assigned you bug "${bug.title}"`, type: 'bug', project: project._id, entityType: 'bug', entityId: bug._id });
  if (statusChanged) await notifyUsers([bug.reporter._id, bug.assignee?._id], req.user, { message: `Bug "${bug.title}" is now ${data.status.replace('_', ' ')}`, type: 'bug', project: project._id, entityType: 'bug', entityId: bug._id });
  res.json({ bug });
});

exports.deleteBug = asyncHandler(async (req, res) => {
  const bug = await Bug.findById(req.params.id);
  if (!bug) throw new ApiError(404, 'Bug not found');
  const project = await loadProjectForUser(req.user, bug.project);
  if (!isProjectLead(req.user, project) && !bug.reporter.equals(req.user._id)) {
    throw new ApiError(403, 'Only admins, the project manager or the reporter can delete a bug');
  }
  await Promise.all([bug.deleteOne(), Comment.deleteMany({ target: bug._id })]);
  emitToProject(project._id, 'bug:deleted', { _id: bug._id, project: project._id });
  await logActivity({ project: project._id, actor: req.user, action: 'bug.deleted', entityType: 'bug', entityId: bug._id, message: `${req.user.name} deleted bug "${bug.title}"` });
  res.json({ message: 'Bug deleted' });
});
