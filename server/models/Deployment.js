import mongoose from 'mongoose';
import { ENVIRONMENTS } from './Service.js';

const deploymentSchema = new mongoose.Schema(
  {
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
    version: { type: String, required: true, trim: true, maxlength: 40 },
    commitSha: { type: String, trim: true, maxlength: 40, default: '' },
    branch: { type: String, trim: true, maxlength: 60, default: 'main' },
    environment: { type: String, enum: ENVIRONMENTS, default: 'prod' },
    status: {
      type: String,
      enum: ['succeeded', 'failed', 'rolled_back'],
      default: 'succeeded',
    },
    changeSize: { type: String, enum: ['small', 'medium', 'large'], default: 'medium' },
    hasRollbackPlan: { type: Boolean, default: true },
    riskScore: { type: Number, default: 20, min: 0, max: 100 },
    riskReasons: { type: [String], default: [] },
    summary: { type: String, trim: true, maxlength: 220, default: '' },
    deployedBy: { type: String, trim: true, maxlength: 60, default: '' },
    deployedAt: { type: Date, default: () => new Date(), index: true },
    rolledBackFrom: { type: mongoose.Schema.Types.ObjectId, ref: 'Deployment', default: null },
  },
  { timestamps: true }
);

export const Deployment = mongoose.model('Deployment', deploymentSchema);
