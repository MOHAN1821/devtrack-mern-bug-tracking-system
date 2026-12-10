// Thin wrapper around the Socket.IO server so controllers can emit without importing server.js.
let io = null;

const setIO = (instance) => { io = instance; };

// Everyone in a project (plus admins) listens on these rooms.
function emitToProject(projectId, event, payload) {
  if (!io) return;
  io.to(`project:${projectId}`).to('admins').emit(event, payload);
}

function emitToUser(userId, event, payload) {
  if (!io) return;
  io.to(`user:${userId}`).emit(event, payload);
}

// Called when membership changes so live sockets get the right rooms immediately.
function syncMembership(projectId, addedIds = [], removedIds = []) {
  if (!io) return;
  addedIds.forEach((id) => io.in(`user:${id}`).socketsJoin(`project:${projectId}`));
  removedIds.forEach((id) => io.in(`user:${id}`).socketsLeave(`project:${projectId}`));
}

module.exports = { setIO, emitToProject, emitToUser, syncMembership };
