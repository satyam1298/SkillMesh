import mongoose from 'mongoose';

const runbookSchema = new mongoose.Schema(
  {
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    triggerCondition: { type: String, trim: true, maxlength: 200, default: '' },
    escalationOwner: { type: String, trim: true, maxlength: 80, default: '' },
    targetResponseMins: { type: Number, default: 15, min: 1, max: 240 },
    steps: {
      type: [{ text: String, command: { type: String, default: '' } }],
      default: [],
    },
    tags: { type: [String], default: [] },
    updatedBy: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

export const Runbook = mongoose.model('Runbook', runbookSchema);
