import mongoose from 'mongoose';

export const PROVIDERS = ['aws', 'gcp', 'azure'];
export const ENVIRONMENTS = ['prod', 'staging', 'dev'];
export const RUNTIMES = ['kubernetes', 'serverless', 'rds', 'redis', 'kafka', 'vm', 'storage', 'gateway'];
export const TIERS = ['critical', 'high', 'standard'];
export const HEALTH_STATES = ['healthy', 'degraded', 'outage'];

const serviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 240, default: '' },
    provider: { type: String, enum: PROVIDERS, default: 'aws' },
    region: { type: String, trim: true, maxlength: 40, default: 'ap-south-1' },
    environment: { type: String, enum: ENVIRONMENTS, default: 'prod' },
    runtime: { type: String, enum: RUNTIMES, default: 'kubernetes' },
    tier: { type: String, enum: TIERS, default: 'standard' },
    health: { type: String, enum: HEALTH_STATES, default: 'healthy' },
    ownerTeam: { type: String, trim: true, maxlength: 60, default: '' },
    repoUrl: { type: String, trim: true, maxlength: 300, default: '' },
    currentVersion: { type: String, trim: true, maxlength: 40, default: 'v1.0.0' },
    monthlyCostUsd: { type: Number, default: 0, min: 0 },
    cpuUtilization: { type: Number, default: 45, min: 0, max: 100 },
    memUtilization: { type: Number, default: 50, min: 0, max: 100 },
    sloTarget: { type: Number, default: 99.9, min: 90, max: 100 },
    errorRatePct: { type: Number, default: 0.05, min: 0, max: 100 },
    p95LatencyMs: { type: Number, default: 48, min: 0 },
    x: { type: Number, default: 100 },
    y: { type: Number, default: 100 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const Service = mongoose.model('Service', serviceSchema);
