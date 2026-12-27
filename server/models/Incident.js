import mongoose from 'mongoose';

export const SEVERITIES = ['sev1', 'sev2', 'sev3', 'sev4'];
export const INCIDENT_STATUSES = ['open', 'investigating', 'identified', 'mitigating', 'resolved'];

const timelineEventSchema = new mongoose.Schema(
  {
    kind: {
      type: String,
      enum: ['alert', 'note', 'status', 'deploy', 'action'],
      default: 'note',
    },
    message: { type: String, required: true, trim: true, maxlength: 300 },
    actor: { type: String, trim: true, default: 'System' },
    createdAt: { type: Date, default: () => new Date() },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
    severity: { type: String, enum: SEVERITIES, default: 'sev2' },
    status: { type: String, enum: INCIDENT_STATUSES, default: 'open', index: true },
    commander: { type: String, trim: true, maxlength: 60, default: '' },
    summary: { type: String, trim: true, maxlength: 400, default: '' },
    rootCause: { type: String, trim: true, maxlength: 400, default: '' },
    suspectedDeployment: { type: mongoose.Schema.Types.ObjectId, ref: 'Deployment', default: null },
    blastRadiusCount: { type: Number, default: 0 },
    actionItems: {
      type: [{ text: String, owner: String, done: { type: Boolean, default: false } }],
      default: [],
    },
    timeline: { type: [timelineEventSchema], default: [] },
    startedAt: { type: Date, default: () => new Date(), index: true },
    acknowledgedAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
    mttrMinutes: { type: Number, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const Incident = mongoose.model('Incident', incidentSchema);
