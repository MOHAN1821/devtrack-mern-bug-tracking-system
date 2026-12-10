const Project = require('../models/Project');
const ApiError = require('../utils/ApiError');

// Admins see every project; developers only the ones they belong to.
async function accessibleProjectIds(user) {
  const filter = user.role === 'admin' ? {} : { members: user._id };
  const projects = await Project.find(filter).select('_id');
  return projects.map((p) => p._id);
}

async function loadProjectForUser(user, projectId) {
  const project = await Project.findById(projectId);
  if (!project) throw new ApiError(404, 'Project not found');
  const isMember = project.members.some((m) => m.equals(user._id));
  if (user.role !== 'admin' && !isMember) throw new ApiError(403, 'You are not a member of this project');
  return project;
}

const isProjectLead = (user, project) =>
  user.role === 'admin' || (project.manager && project.manager.equals(user._id));

function assertMember(project, userId, label = 'Assignee') {
  if (userId && !project.members.some((m) => m.equals(userId))) {
    throw new ApiError(400, `${label} must be a member of the project`);
  }
}

module.exports = { accessibleProjectIds, loadProjectForUser, isProjectLead, assertMember };
