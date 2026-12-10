const mongoose = require('mongoose');
const { Schema } = mongoose;

const historySchema = new Schema(
  {
    field: String,
    from: String,
    to: String,
    by: { type: Schema.Types.ObjectId, ref: 'User' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const bugSchema = new Schema(
  {
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    stepsToReproduce: { type: String, trim: true, maxlength: 3000, default: '' },
    expectedResult: { type: String, trim: true, maxlength: 1000, default: '' },
    actualResult: { type: String, trim: true, maxlength: 1000, default: '' },
    priority: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
    status: { type: String, enum: ['open', 'in_progress', 'resolved', 'closed'], default: 'open' },
    assignee: { type: Schema.Types.ObjectId, ref: 'User' },
    reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    dueDate: { type: Date },
    history: [historySchema],
  },
  { timestamps: true }
);
bugSchema.index({ title: 'text', description: 'text' });

module.exports = mongoose.model('Bug', bugSchema);
