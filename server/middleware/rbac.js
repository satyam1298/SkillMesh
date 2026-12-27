import { AuditLog } from '../models/AuditLog.js';
import { AppError } from '../utils/AppError.js';

const RANK = { viewer: 1, sre: 2, admin: 3 };

export function requireRole(minRole) {
  return (req, _res, next) => {
    const role = req.user?.role || 'viewer';
    if ((RANK[role] || 0) < (RANK[minRole] || 0)) {
      throw new AppError(`Requires ${minRole.toUpperCase()} role or higher.`, 403);
    }
    next();
  };
}

export async function logAudit(user, resourceType, action, summary) {
  try {
    await AuditLog.create({
      actorName: user?.name || 'System',
      actorRole: user?.role || 'system',
      resourceType,
      action,
      summary: summary.slice(0, 240),
    });
  } catch {
    // Audit write should never break primary mutations
  }
}
