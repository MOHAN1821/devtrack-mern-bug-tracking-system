const mongoose = require('mongoose');
const { Schema } = mongoose;

const activitySchema = new Schema(
  {
    project: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    actor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true },
    entityType: { type: String, enum: ['bug', 'task', 'project', 'comment'] },
    entityId: { type: Schema.Types.ObjectId },
    message: { type: String, required: true },
  },
  { timestamps: true }
);
activitySchema.index({ createdAt: -1 });

module.exports = mongoose.model('Activity', activitySchema);
