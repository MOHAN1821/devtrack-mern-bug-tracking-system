const { z } = require('zod');
const Comment = require('../models/Comment');
const Bug = require('../models/Bug');
const Task = require('../models/Task');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { loadProjectForUser } = require('../services/access');
const { emitToProject } = require('../services/realtime');
const { logActivity, notifyUsers } = require('../services/activity');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const commentSchema = z.object({
  targetType: z.enum(['bug', 'task']),
  target: objectId,
  text: z.string().trim().min(1).max(2000),
});

async function loadTarget(targetType, id) {
  const Model = targetType === 'bug' ? Bug : Task;
  const doc = await Model.findById(id);
  if (!doc) throw new ApiError(404, `${targetType} not found`);
  return doc;
}

exports.listComments = asyncHandler(async (req, res) => {
  const { targetType, target } = z.object({ targetType: z.enum(['bug', 'task']), target: objectId }).parse(req.query);
  const doc = await loadTarget(targetType, target);
  await loadProjectForUser(req.user, doc.project);
  const comments = await Comment.find({ targetType, target }).populate('author', 'name').sort('createdAt');
  res.json({ data: comments });
});

exports.createComment = asyncHandler(async (req, res) => {
  const data = commentSchema.parse(req.body);
  const doc = await loadTarget(data.targetType, data.target);
  const project = await loadProjectForUser(req.user, doc.project);
  const comment = await Comment.create({ ...data, project: project._id, author: req.user._id });
  await comment.populate('author', 'name');
  emitToProject(project._id, 'comment:created', comment);
  await logActivity({ project: project._id, actor: req.user, action: 'comment.created', entityType: 'comment', entityId: comment._id, message: `${req.user.name} commented on ${data.targetType} "${doc.title}"` });
  await notifyUsers([doc.reporter || doc.createdBy, doc.assignee], req.user, { message: `${req.user.name} commented on "${doc.title}"`, type: 'comment', project: project._id, entityType: data.targetType, entityId: doc._id });
  res.status(201).json({ comment });
});

exports.deleteComment = asyncHandler(async (req, res) => {
  const comment = await Comment.findById(req.params.id);
  if (!comment) throw new ApiError(404, 'Comment not found');
  if (req.user.role !== 'admin' && !comment.author.equals(req.user._id)) throw new ApiError(403, 'You can only delete your own comments');
  await comment.deleteOne();
  emitToProject(comment.project, 'comment:deleted', { _id: comment._id, target: comment.target });
  res.json({ message: 'Comment deleted' });
});
