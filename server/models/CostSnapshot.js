import mongoose from 'mongoose';

const costSnapshotSchema = new mongoose.Schema(
  {
    month: { type: String, required: true, unique: true, index: true }, // YYYY-MM
    awsUsd: { type: Number, default: 0 },
    gcpUsd: { type: Number, default: 0 },
    azureUsd: { type: Number, default: 0 },
    totalUsd: { type: Number, default: 0 },
  },
  { timestamps: false }
);

export const CostSnapshot = mongoose.model('CostSnapshot', costSnapshotSchema);
