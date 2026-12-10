const { z } = require('zod');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex, paginate, parseSort } = require('../utils/helpers');
const { accessibleProjectIds, loadProjectForUser, isProjectLead, assertMember } = require('../services/access');
const { emitToProject } = require('../services/realtime');
const { logActivity, notifyUsers } = require('../services/activity');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const taskSchema = z.object({
  project: objectId,
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().max(3000).optional(),
  status: z.enum(['todo', 'in_progress', 'done']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  assignee: objectId.nullable().optional(),
  deadline: z.coerce.date().nullable().optional(),
  completion: z.number().int().min(0).max(100).optional(),
});

const populate = [
  { path: 'assignee', select: 'name email' },
  { path: 'createdBy', select: 'name' },
  { path: 'project', select: 'name' },
];

// Keeps status and completion % consistent.
function normalizeProgress(task) {
  if (task.status === 'done') task.completion = 100;
  else if (task.status === 'todo' && task.isModified('status')) task.completion = 0;
}

exports.listTasks = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query, 10);
  const { project, status, priority, assignee, search } = req.query;
  const filter = {};
  if (project) {
    await loadProjectForUser(req.user, project);
    filter.project = project;
  } else if (req.user.role !== 'admin') {
    filter.project = { $in: await accessibleProjectIds(req.user) };
  }
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (assignee === 'me') filter.assignee = req.user._id;
  else if (assignee === 'unassigned') filter.assignee = null;
  else if (assignee) filter.assignee = assignee;
  if (search) filter.title = new RegExp(escapeRegex(String(search)), 'i');

  const sort = parseSort(req.query.sort, ['createdAt', 'deadline', 'priority']);
  const [tasks, total] = await Promise.all([
    Task.find(filter).populate(populate).sort(sort).skip(skip).limit(limit),
    Task.countDocuments(filter),
  ]);
  res.json({ data: tasks, page, pages: Math.ceil(total / limit), total });
});

exports.createTask = asyncHandler(async (req, res) => {
  const data = taskSchema.parse(req.body);
  const project = await loadProjectForUser(req.user, data.project);
  assertMember(project, data.assignee);
  const task = new Task({ ...data, assignee: data.assignee || undefined, createdBy: req.user._id });
  normalizeProgress(task);
  await task.save();
  await task.populate(populate);
  emitToProject(project._id, 'task:created', task);
  await logActivity({ project: project._id, actor: req.user, action: 'task.created', entityType: 'task', entityId: task._id, message: `${req.user.name} created task "${task.title}"` });
  if (data.assignee) await notifyUsers([data.assignee], req.user, { message: `${req.user.name} assigned you task "${task.title}"`, type: 'task', project: project._id, entityType: 'task', entityId: task._id });
  res.status(201).json({ task });
});

exports.getTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id).populate(populate);
  if (!task) throw new ApiError(404, 'Task not found');
  await loadProjectForUser(req.user, task.project._id);
  res.json({ task });
});

exports.updateTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found');
  const project = await loadProjectForUser(req.user, task.project);
  const data = taskSchema.omit({ project: true }).partial().parse(req.body);
  if (data.assignee !== undefined) assertMember(project, data.assignee);

  const prevAssignee = task.assignee ? String(task.assignee) : null;
  const prevStatus = task.status;
  Object.entries(data).forEach(([k, v]) => { task[k] = v === null ? undefined : v; });
  normalizeProgress(task);
  await task.save();
  await task.populate(populate);

  emitToProject(project._id, 'task:updated', task);
  const statusChanged = data.status && data.status !== prevStatus;
  await logActivity({ project: project._id, actor: req.user, action: 'task.updated', entityType: 'task', entityId: task._id, message: statusChanged ? `${req.user.name} moved task "${task.title}" to ${task.status.replace('_', ' ')}` : `${req.user.name} updated task "${task.title}"` });
  if (data.assignee && data.assignee !== prevAssignee) await notifyUsers([data.assignee], req.user, { message: `${req.user.name} assigned you task "${task.title}"`, type: 'task', project: project._id, entityType: 'task', entityId: task._id });
  if (statusChanged) await notifyUsers([task.createdBy._id, task.assignee?._id], req.user, { message: `Task "${task.title}" is now ${task.status.replace('_', ' ')}`, type: 'task', project: project._id, entityType: 'task', entityId: task._id });
  res.json({ task });
});

exports.deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found');
  const project = await loadProjectForUser(req.user, task.project);
  if (!isProjectLead(req.user, project) && !task.createdBy.equals(req.user._id)) {
    throw new ApiError(403, 'Only admins, the project manager or the creator can delete a task');
  }
  await Promise.all([task.deleteOne(), Comment.deleteMany({ target: task._id })]);
  emitToProject(project._id, 'task:deleted', { _id: task._id, project: project._id });
  await logActivity({ project: project._id, actor: req.user, action: 'task.deleted', entityType: 'task', entityId: task._id, message: `${req.user.name} deleted task "${task.title}"` });
  res.json({ message: 'Task deleted' });
});
