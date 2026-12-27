import { Router } from 'express';
import { Service, ENVIRONMENTS } from '../models/Service.js';
import { DependencyEdge } from '../models/DependencyEdge.js';
import { Deployment } from '../models/Deployment.js';
import { Incident } from '../models/Incident.js';
import { requireAuth } from '../middleware/auth.js';
import { logAudit, requireRole } from '../middleware/rbac.js';
import { AppError } from '../utils/AppError.js';
import { scoreDeploymentRisk } from '../utils/risk.js';
import { assertValidId, cleanText } from '../utils/validators.js';
import { buildPlatformState } from './overview.js';

const router = Router();
router.use(requireAuth);

// POST /api/deployments - log a release and score risk dynamically
router.post('/', requireRole('sre'), async (req, res) => {
  assertValidId(req.body.serviceId, 'service ID');
  const [svc, allServices, allEdges] = await Promise.all([
    Service.findById(req.body.serviceId),
    Service.find().lean(),
    DependencyEdge.find().lean(),
  ]);
  if (!svc) throw new AppError('Service not found.', 404);

  const version = cleanText(req.body.version);
  if (!version) throw new AppError('Version tag is required (e.g. v2.15.0).', 400);

  const environment = ENVIRONMENTS.includes(req.body.environment) ? req.body.environment : 'prod';
  const changeSize = ['small', 'medium', 'large'].includes(req.body.changeSize) ? req.body.changeSize : 'medium';
  const hasRollbackPlan = req.body.hasRollbackPlan !== false;
  const status = ['succeeded', 'failed', 'rolled_back'].includes(req.body.status) ? req.body.status : 'succeeded';

  const weekAgo = new Date(Date.now() - 7 * 86_400_000);
  const [openIncidentsCount, recentFailuresCount] = await Promise.all([
    Incident.countDocuments({ service: svc._id, status: { $ne: 'resolved' } }),
    Deployment.countDocuments({
      service: svc._id,
      status: { $in: ['failed', 'rolled_back'] },
      deployedAt: { $gte: weekAgo },
    }),
  ]);

  const { riskScore, riskReasons } = scoreDeploymentRisk({
    service: svc,
    allServices,
    allEdges,
    environment,
    changeSize,
    hasRollbackPlan,
    openIncidentsCount,
    recentFailuresCount,
  });

  const deploy = await Deployment.create({
    service: svc._id,
    version,
    commitSha: cleanText(req.body.commitSha).slice(0, 40),
    branch: cleanText(req.body.branch).slice(0, 60) || 'main',
    environment,
    status,
    changeSize,
    hasRollbackPlan,
    riskScore,
    riskReasons,
    summary: cleanText(req.body.summary).slice(0, 220),
    deployedBy: req.user.name,
  });

  if (status === 'succeeded' && environment === 'prod') {
    svc.currentVersion = version;
    await svc.save();
  }

  await logAudit(
    req.user,
    'deployment',
    'created',
    `${req.user.name} deployed ${svc.name} ${version} (${environment}, risk ${riskScore}/100)`
  );

  res.status(201).json({ deploymentId: String(deploy._id), riskScore, riskReasons, ...(await buildPlatformState()) });
});

// POST /api/deployments/:id/rollback - one-click rollback
router.post('/:id/rollback', requireRole('sre'), async (req, res) => {
  assertValidId(req.params.id, 'deployment ID');
  const target = await Deployment.findById(req.params.id);
  if (!target) throw new AppError('Deployment not found.', 404);
  if (target.status === 'rolled_back') throw new AppError('Deployment already rolled back.', 409);

  const svc = await Service.findById(target.service);
  target.status = 'rolled_back';
  await target.save();

  // Attach rollback note to any open incident referencing this deployment
  await Incident.updateMany(
    { suspectedDeployment: target._id, status: { $ne: 'resolved' } },
    {
      $push: {
        timeline: {
          kind: 'deploy',
          message: `Rolled back suspect release ${target.version} on ${svc?.name || 'service'}.`,
          actor: req.user.name,
        },
      },
    }
  );

  await logAudit(
    req.user,
    'deployment',
    'rolled_back',
    `${req.user.name} rolled back ${svc?.name || 'service'} release ${target.version}`
  );

  res.json(await buildPlatformState());
});

export default router;
