import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    actorName: { type: String, required: true, trim: true },
    actorRole: { type: String, trim: true, default: 'sre' },
    action: { type: String, required: true, trim: true },
    resourceType: {
      type: String,
      enum: ['service', 'edge', 'deployment', 'incident', 'runbook', 'drill'],
      required: true,
    },
    summary: { type: String, required: true, trim: true, maxlength: 240 },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
