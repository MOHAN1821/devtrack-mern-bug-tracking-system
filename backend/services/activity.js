const Activity = require('../models/Activity');
const Notification = require('../models/Notification');
const { emitToProject, emitToUser } = require('./realtime');

// Persists an activity-log entry and pushes it to everyone watching the project.
async function logActivity({ project, actor, action, entityType, entityId, message }) {
  const activity = await Activity.create({ project, actor: actor._id, action, entityType, entityId, message });
  const payload = { ...activity.toObject(), actor: { _id: actor._id, name: actor.name } };
  if (project) emitToProject(project, 'activity:new', payload);
  return payload;
}

// Creates notifications for each recipient (never for the actor) and pushes them live.
async function notifyUsers(recipientIds, actor, { message, type, project, entityType, entityId }) {
  const unique = [...new Set(recipientIds.filter(Boolean).map(String))].filter((id) => id !== String(actor._id));
  await Promise.all(
    unique.map(async (userId) => {
      const n = await Notification.create({ user: userId, message, type, project, entityType, entityId });
      emitToUser(userId, 'notification:new', n);
    })
  );
}

module.exports = { logActivity, notifyUsers };
