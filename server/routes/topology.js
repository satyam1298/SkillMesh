import { Router } from 'express';
import {
  Service,
  ENVIRONMENTS,
  HEALTH_STATES,
  PROVIDERS,
  RUNTIMES,
  TIERS,
} from '../models/Service.js';
import { DependencyEdge, EDGE_PROTOCOLS } from '../models/DependencyEdge.js';
import { Deployment } from '../models/Deployment.js';
import { Incident } from '../models/Incident.js';
import { Runbook } from '../models/Runbook.js';
import { requireAuth } from '../middleware/auth.js';
import { logAudit, requireRole } from '../middleware/rbac.js';
import { AppError } from '../utils/AppError.js';
import {
  computeBlastRadius,
  computeTopologyLayout,
  wouldCreateCycle,
} from '../utils/topology.js';
import { assertValidId, cleanText, validateOptionalUrl } from '../utils/validators.js';
import { buildPlatformState } from './overview.js';

const router = Router();
router.use(requireAuth);

// POST /api/topology/services
router.post('/services', requireRole('sre'), async (req, res) => {
  const name = cleanText(req.body.name).toLowerCase().replace(/\s+/g, '-');
  if (!name || name.length < 2 || name.length > 60) {
    throw new AppError('Service name must be between 2 and 60 characters.', 400);
  }
  if (await Service.exists({ name })) {
    throw new AppError(`Service "${name}" already exists.`, 409);
  }

  const svc = await Service.create({
    name,
    description: cleanText(req.body.description).slice(0, 240),
    provider: PROVIDERS.includes(req.body.provider) ? req.body.provider : 'aws',
    region: cleanText(req.body.region).slice(0, 40) || 'ap-south-1',
    environment: ENVIRONMENTS.includes(req.body.environment) ? req.body.environment : 'prod',
    runtime: RUNTIMES.includes(req.body.runtime) ? req.body.runtime : 'kubernetes',
    tier: TIERS.includes(req.body.tier) ? req.body.tier : 'standard',
    health: HEALTH_STATES.includes(req.body.health) ? req.body.health : 'healthy',
    ownerTeam: cleanText(req.body.ownerTeam).slice(0, 60),
    repoUrl: validateOptionalUrl(req.body.repoUrl),
    currentVersion: cleanText(req.body.currentVersion).slice(0, 40) || 'v1.0.0',
    monthlyCostUsd: Math.max(0, Number(req.body.monthlyCostUsd) || 0),
    cpuUtilization: Math.max(0, Math.min(100, Number(req.body.cpuUtilization) || 35)),
    memUtilization: Math.max(0, Math.min(100, Number(req.body.memUtilization) || 40)),
    sloTarget: Math.max(90, Math.min(100, Number(req.body.sloTarget) || 99.9)),
    x: Number.isFinite(req.body.x) ? req.body.x : 120,
    y: Number.isFinite(req.body.y) ? req.body.y : 120,
    createdBy: req.user._id,
  });

  await logAudit(req.user, 'service', 'created', `${req.user.name} registered service "${svc.name}" (${svc.provider.toUpperCase()})`);
  res.status(201).json({ serviceId: String(svc._id), ...(await buildPlatformState()) });
});

// PATCH /api/topology/services/:id
router.patch('/services/:id', requireRole('sre'), async (req, res) => {
  assertValidId(req.params.id, 'service ID');
  const svc = await Service.findById(req.params.id);
  if (!svc) throw new AppError('Service not found.', 404);

  if (req.body.description !== undefined) svc.description = cleanText(req.body.description).slice(0, 240);
  if (PROVIDERS.includes(req.body.provider)) svc.provider = req.body.provider;
  if (req.body.region !== undefined) svc.region = cleanText(req.body.region).slice(0, 40);
  if (ENVIRONMENTS.includes(req.body.environment)) svc.environment = req.body.environment;
  if (RUNTIMES.includes(req.body.runtime)) svc.runtime = req.body.runtime;
  if (TIERS.includes(req.body.tier)) svc.tier = req.body.tier;
  if (HEALTH_STATES.includes(req.body.health)) svc.health = req.body.health;
  if (req.body.ownerTeam !== undefined) svc.ownerTeam = cleanText(req.body.ownerTeam).slice(0, 60);
  if (req.body.repoUrl !== undefined) svc.repoUrl = validateOptionalUrl(req.body.repoUrl);
  if (req.body.monthlyCostUsd !== undefined) svc.monthlyCostUsd = Math.max(0, Number(req.body.monthlyCostUsd) || 0);
  if (req.body.cpuUtilization !== undefined) svc.cpuUtilization = Math.max(0, Math.min(100, Number(req.body.cpuUtilization) || 0));
  if (req.body.memUtilization !== undefined) svc.memUtilization = Math.max(0, Math.min(100, Number(req.body.memUtilization) || 0));
  if (req.body.sloTarget !== undefined) svc.sloTarget = Math.max(90, Math.min(100, Number(req.body.sloTarget) || 99.9));
  if (Number.isFinite(req.body.x)) svc.x = Math.round(req.body.x);
  if (Number.isFinite(req.body.y)) svc.y = Math.round(req.body.y);

  await svc.save();
  res.json(await buildPlatformState());
});

// DELETE /api/topology/services/:id (admin only)
router.delete('/services/:id', requireRole('admin'), async (req, res) => {
  assertValidId(req.params.id, 'service ID');
  const deleted = await Service.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError('Service not found.', 404);

  await Promise.all([
    DependencyEdge.deleteMany({ $or: [{ fromService: deleted._id }, { toService: deleted._id }] }),
    Deployment.deleteMany({ service: deleted._id }),
    Runbook.deleteMany({ service: deleted._id }),
  ]);

  await logAudit(req.user, 'service', 'deleted', `${req.user.name} decommissioned service "${deleted.name}"`);
  res.json(await buildPlatformState());
});

// GET /api/topology/services/:id/blast-radius
router.get('/services/:id/blast-radius', async (req, res) => {
  assertValidId(req.params.id, 'service ID');
  const [services, edges] = await Promise.all([
    Service.find().lean(),
    DependencyEdge.find().lean(),
  ]);
  const blast = computeBlastRadius(services, edges, req.params.id);
  if (!blast) throw new AppError('Service not found.', 404);
  res.json(blast);
});

// POST /api/topology/edges (DFS cycle prevention!)
router.post('/edges', requireRole('sre'), async (req, res) => {
  assertValidId(req.body.fromService, 'source service ID');
  assertValidId(req.body.toService, 'target service ID');

  const [fromSvc, toSvc] = await Promise.all([
    Service.findById(req.body.fromService),
    Service.findById(req.body.toService),
  ]);
  if (!fromSvc || !toSvc) throw new AppError('Both services must exist.', 400);

  const edges = await DependencyEdge.find().lean();
  if (
    edges.some(
      (e) =>
        String(e.fromService) === String(fromSvc._id) &&
        String(e.toService) === String(toSvc._id)
    )
  ) {
    throw new AppError('Dependency link already exists.', 409);
  }

  if (wouldCreateCycle(edges, fromSvc._id, toSvc._id)) {
    throw new AppError(
      'Circular dependency blocked: this edge creates a loop in the service topology.',
      400
    );
  }

  await DependencyEdge.create({
    fromService: fromSvc._id,
    toService: toSvc._id,
    protocol: EDGE_PROTOCOLS.includes(req.body.protocol) ? req.body.protocol : 'http',
    critical: req.body.critical !== false,
  });

  await logAudit(req.user, 'edge', 'created', `${req.user.name} linked ${fromSvc.name} → ${toSvc.name}`);
  res.status(201).json(await buildPlatformState());
});

// DELETE /api/topology/edges/:id
router.delete('/edges/:id', requireRole('sre'), async (req, res) => {
  assertValidId(req.params.id, 'edge ID');
  await DependencyEdge.findByIdAndDelete(req.params.id);
  res.json(await buildPlatformState());
});

// POST /api/topology/auto-layout
router.post('/auto-layout', requireRole('sre'), async (req, res) => {
  const [services, edges] = await Promise.all([Service.find().lean(), DependencyEdge.find().lean()]);
  const positions = computeTopologyLayout(services, edges);
  await Promise.all(
    services.map((s) => {
      const p = positions.get(String(s._id));
      return p ? Service.updateOne({ _id: s._id }, { $set: p }) : null;
    })
  );
  res.json(await buildPlatformState());
});

// POST /api/topology/simulate-drill - Safe in-DB chaos/game-day simulation
router.post('/simulate-drill', requireRole('sre'), async (req, res) => {
  assertValidId(req.body.serviceId, 'service ID');
  const [services, edges] = await Promise.all([Service.find(), DependencyEdge.find().lean()]);
  const target = services.find((s) => String(s._id) === String(req.body.serviceId));
  if (!target) throw new AppError('Service not found.', 404);

  const blast = computeBlastRadius(services, edges, target._id);
  target.health = 'outage';
  target.errorRatePct = 14.8;
  target.p95LatencyMs = 1850;
  await target.save();

  for (const imp of blast.impacted) {
    if (imp.viaCriticalLink) {
      await Service.updateOne(
        { _id: imp.id },
        { $set: { health: 'degraded', errorRatePct: 3.4, p95LatencyMs: 680 } }
      );
    }
  }

  const count = await Incident.countDocuments();
  const key = `INC-${100 + count + 1}`;
  await Incident.create({
    key,
    title: `[Game-Day Drill] Simulated outage on ${target.name}`,
    service: target._id,
    severity: target.tier === 'critical' ? 'sev1' : 'sev2',
    status: 'open',
    commander: req.user.name,
    summary: `Chaos drill triggered on ${target.name}. ${blast.totalAffected} total service(s) in blast radius.`,
    blastRadiusCount: blast.totalAffected,
    timeline: [
      {
        kind: 'alert',
        message: `Synthetic failure injected into ${target.name} (${blast.impacted.length} downstream affected).`,
        actor: 'InfraPulse Chaos Engine',
      },
    ],
    createdBy: req.user._id,
  });

  await logAudit(req.user, 'drill', 'simulated', `${req.user.name} ran chaos drill on "${target.name}" (${key})`);
  res.status(201).json({ blast, incidentKey: key, ...(await buildPlatformState()) });
});

export default router;
