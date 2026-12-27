import { Router } from 'express';
import { Incident, INCIDENT_STATUSES, SEVERITIES } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { DependencyEdge } from '../models/DependencyEdge.js';
import { Deployment } from '../models/Deployment.js';
import { requireAuth } from '../middleware/auth.js';
import { logAudit, requireRole } from '../middleware/rbac.js';
import { AppError } from '../utils/AppError.js';
import { computeBlastRadius, getUpstreamDependencies } from '../utils/topology.js';
import { generatePostmortemMarkdown } from '../utils/postmortem.js';
import { assertValidId, cleanText } from '../utils/validators.js';
import { buildPlatformState } from './overview.js';

const router = Router();
router.use(requireAuth);

// POST /api/incidents - auto-correlates blast radius and suspect recent deployment!
router.post('/', requireRole('sre'), async (req, res) => {
  assertValidId(req.body.serviceId, 'service ID');
  const [svc, allServices, allEdges] = await Promise.all([
    Service.findById(req.body.serviceId),
    Service.find().lean(),
    DependencyEdge.find().lean(),
  ]);
  if (!svc) throw new AppError('Service not found.', 404);

  const title = cleanText(req.body.title);
  if (title.length < 4) throw new AppError('Incident title must be at least 4 characters.', 400);

  const severity = SEVERITIES.includes(req.body.severity) ? req.body.severity : 'sev2';
  const blast = computeBlastRadius(allServices, allEdges, svc._id);
  const upstreamIds = [svc._id, ...getUpstreamDependencies(allEdges, svc._id)];
  const windowStart = new Date(Date.now() - 48 * 3_600_000);

  // Suspect deployment: most recent prod deploy in last 48h across service + upstream deps
  const suspect = await Deployment.findOne({
    service: { $in: upstreamIds },
    environment: 'prod',
    deployedAt: { $gte: windowStart },
  })
    .sort({ deployedAt: -1 })
    .lean();

  const count = await Incident.countDocuments();
  const key = `INC-${100 + count + 1}`;

  const timeline = [
    {
      kind: 'alert',
      message: `Incident opened on ${svc.name} (${severity.toUpperCase()}). Blast radius: ${blast.totalAffected} service(s).`,
      actor: req.user.name,
    },
  ];
  if (suspect) {
    timeline.push({
      kind: 'deploy',
      message: `Auto-correlated suspect release ${suspect.version} (risk ${suspect.riskScore}/100).`,
      actor: 'InfraPulse Correlator',
    });
  }

  const incident = await Incident.create({
    key,
    title,
    service: svc._id,
    severity,
    status: 'open',
    commander: cleanText(req.body.commander) || req.user.name,
    summary: cleanText(req.body.summary).slice(0, 400),
    suspectedDeployment: suspect ? suspect._id : null,
    blastRadiusCount: blast.totalAffected,
    timeline,
    createdBy: req.user._id,
  });

  if (severity === 'sev1') svc.health = 'outage';
  else if (svc.health === 'healthy') svc.health = 'degraded';
  await svc.save();

  await logAudit(req.user, 'incident', 'created', `${req.user.name} declared ${key} (${severity.toUpperCase()}) on ${svc.name}`);
  res.status(201).json({ incidentId: String(incident._id), ...(await buildPlatformState()) });
});

// PATCH /api/incidents/:id - update status, root cause, action items; computes MTTR on resolve
router.patch('/:id', requireRole('sre'), async (req, res) => {
  assertValidId(req.params.id, 'incident ID');
  const inc = await Incident.findById(req.params.id);
  if (!inc) throw new AppError('Incident not found.', 404);

  if (req.body.rootCause !== undefined) inc.rootCause = cleanText(req.body.rootCause).slice(0, 400);
  if (req.body.summary !== undefined) inc.summary = cleanText(req.body.summary).slice(0, 400);
  if (req.body.commander !== undefined) inc.commander = cleanText(req.body.commander).slice(0, 60);

  if (Array.isArray(req.body.actionItems)) {
    inc.actionItems = req.body.actionItems
      .map((a) => ({ text: cleanText(a.text), owner: cleanText(a.owner), done: Boolean(a.done) }))
      .filter((a) => a.text);
  }

  if (req.body.status && INCIDENT_STATUSES.includes(req.body.status) && req.body.status !== inc.status) {
    const prev = inc.status;
    inc.status = req.body.status;
    inc.timeline.push({
      kind: 'status',
      message: `Status changed: ${prev} → ${req.body.status}`,
      actor: req.user.name,
    });

    if (req.body.status === 'resolved') {
      inc.resolvedAt = new Date();
      inc.mttrMinutes = Math.max(
        1,
        Math.round((inc.resolvedAt.getTime() - new Date(inc.startedAt).getTime()) / 60_000)
      );
      // Check if service still has any other open incident
      const otherOpen = await Incident.countDocuments({
        _id: { $ne: inc._id },
        service: inc.service,
        status: { $ne: 'resolved' },
      });
      if (otherOpen === 0) {
        await Service.updateOne(
          { _id: inc.service },
          { $set: { health: 'healthy', errorRatePct: 0.08, p95LatencyMs: 52 } }
        );
      }
      await logAudit(req.user, 'incident', 'resolved', `${req.user.name} resolved ${inc.key} (MTTR ${inc.mttrMinutes}m)`);
    }
  }

  await inc.save();
  res.json(await buildPlatformState());
});

// POST /api/incidents/:id/timeline - add timeline update note
router.post('/:id/timeline', requireRole('sre'), async (req, res) => {
  assertValidId(req.params.id, 'incident ID');
  const inc = await Incident.findById(req.params.id);
  if (!inc) throw new AppError('Incident not found.', 404);

  const message = cleanText(req.body.message);
  if (!message) throw new AppError('Update message is required.', 400);

  inc.timeline.push({
    kind: ['alert', 'note', 'status', 'deploy', 'action'].includes(req.body.kind)
      ? req.body.kind
      : 'note',
    message: message.slice(0, 300),
    actor: req.user.name,
  });
  await inc.save();
  res.json(await buildPlatformState());
});

// GET /api/incidents/:id/postmortem - generate Markdown postmortem report
router.get('/:id/postmortem', async (req, res) => {
  assertValidId(req.params.id, 'incident ID');
  const inc = await Incident.findById(req.params.id).lean();
  if (!inc) throw new AppError('Incident not found.', 404);

  const [services, edges, suspect] = await Promise.all([
    Service.find().lean(),
    DependencyEdge.find().lean(),
    inc.suspectedDeployment ? Deployment.findById(inc.suspectedDeployment).lean() : Promise.resolve(null),
  ]);
  const svc = services.find((s) => String(s._id) === String(inc.service));
  const blast = computeBlastRadius(services, edges, inc.service);
  const markdown = generatePostmortemMarkdown(inc, svc, suspect, blast);

  res.json({ key: inc.key, markdown });
});

export default router;
