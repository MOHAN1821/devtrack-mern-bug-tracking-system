const mongoose = require('mongoose');
const { Schema } = mongoose;

const projectSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    manager: { type: Schema.Types.ObjectId, ref: 'User' },
    members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    deadline: { type: Date },
    status: { type: String, enum: ['active', 'on_hold', 'completed'], default: 'active' },
  },
  { timestamps: true }
);
projectSchema.index({ members: 1 });
projectSchema.index({ name: 'text' });

module.exports = mongoose.model('Project', projectSchema);
