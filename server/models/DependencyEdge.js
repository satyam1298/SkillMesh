import mongoose from 'mongoose';

export const EDGE_PROTOCOLS = ['http', 'grpc', 'database', 'cache', 'queue'];

// fromService DEPENDS ON toService
const dependencyEdgeSchema = new mongoose.Schema(
  {
    fromService: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
    toService: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
    protocol: { type: String, enum: EDGE_PROTOCOLS, default: 'http' },
    critical: { type: Boolean, default: true },
  },
  { timestamps: true }
);

dependencyEdgeSchema.index({ fromService: 1, toService: 1 }, { unique: true });

export const DependencyEdge = mongoose.model('DependencyEdge', dependencyEdgeSchema);
