const mongoose = require('mongoose');
const Project = require('../models/Project');
const Bug = require('../models/Bug');
const Task = require('../models/Task');
const Activity = require('../models/Activity');
const asyncHandler = require('../utils/asyncHandler');
const { accessibleProjectIds } = require('../services/access');

const groupCount = async (Model, match, field) => {
  const rows = await Model.aggregate([{ $match: match }, { $group: { _id: `$${field}`, count: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map((r) => [r._id, r.count]));
};

exports.getDashboard = asyncHandler(async (req, res) => {
  const ids = await accessibleProjectIds(req.user);
  const scope = { project: { $in: ids } };
  const me = new mongoose.Types.ObjectId(req.user._id);

  const [bugsByStatus, bugsByPriority, tasksByStatus, assignedTasks, assignedBugs, projects, activities] = await Promise.all([
    groupCount(Bug, scope, 'status'),
    groupCount(Bug, scope, 'priority'),
    groupCount(Task, scope, 'status'),
    Task.countDocuments({ ...scope, assignee: me, status: { $ne: 'done' } }),
    Bug.countDocuments({ ...scope, assignee: me, status: { $in: ['open', 'in_progress'] } }),
    Project.find({ _id: { $in: ids } }).select('name status deadline').sort('-createdAt').limit(8),
    Activity.find({ project: { $in: ids } }).populate('actor', 'name').sort('-createdAt').limit(10),
  ]);

  // Per-project progress for the chart (done work items / all work items).
  const [taskRows, bugRows] = await Promise.all([
    Task.aggregate([{ $match: { project: { $in: projects.map((p) => p._id) } } }, { $group: { _id: '$project', total: { $sum: 1 }, done: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] } } } }]),
    Bug.aggregate([{ $match: { project: { $in: projects.map((p) => p._id) } } }, { $group: { _id: '$project', total: { $sum: 1 }, done: { $sum: { $cond: [{ $in: ['$status', ['resolved', 'closed']] }, 1, 0] } } } }]),
  ]);
  const totals = {};
  [...taskRows, ...bugRows].forEach((r) => {
    const k = String(r._id);
    totals[k] = totals[k] || { total: 0, done: 0 };
    totals[k].total += r.total;
    totals[k].done += r.done;
  });

  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  res.json({
    stats: {
      totalProjects: ids.length,
      totalBugs: sum(bugsByStatus),
      openBugs: bugsByStatus.open || 0,
      resolvedBugs: (bugsByStatus.resolved || 0) + (bugsByStatus.closed || 0),
      inProgressTasks: tasksByStatus.in_progress || 0,
      assignedTasks,
      assignedBugs,
    },
    bugsByStatus,
    bugsByPriority,
    tasksByStatus,
    projectProgress: projects.map((p) => {
      const t = totals[String(p._id)];
      return { _id: p._id, name: p.name, status: p.status, progress: t && t.total ? Math.round((t.done / t.total) * 100) : 0 };
    }),
    recentActivities: activities,
  });
});

exports.listActivities = asyncHandler(async (req, res) => {
  const ids = req.query.project ? [req.query.project] : await accessibleProjectIds(req.user);
  const allowed = await accessibleProjectIds(req.user);
  const scoped = ids.filter((id) => allowed.some((a) => String(a) === String(id)));
  const data = await Activity.find({ project: { $in: scoped } }).populate('actor', 'name').sort('-createdAt').limit(50);
  res.json({ data });
});
