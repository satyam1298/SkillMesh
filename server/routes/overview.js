import { Router } from 'express';
import { Service } from '../models/Service.js';
import { DependencyEdge } from '../models/DependencyEdge.js';
import { Deployment } from '../models/Deployment.js';
import { Incident } from '../models/Incident.js';
import { Runbook } from '../models/Runbook.js';
import { CostSnapshot } from '../models/CostSnapshot.js';
import { AuditLog } from '../models/AuditLog.js';
import { requireAuth } from '../middleware/auth.js';
import { computeBlastRadius, computeServiceReadiness } from '../utils/topology.js';
import { analyzeFinOps } from '../utils/finops.js';

const router = Router();
router.use(requireAuth);

export async function buildPlatformState() {
  const [services, edges, deployments, incidents, runbooks, snapshots, auditLogs] =
    await Promise.all([
      Service.find().sort({ name: 1 }).lean(),
      DependencyEdge.find().lean(),
      Deployment.find().sort({ deployedAt: -1 }).limit(60).lean(),
      Incident.find().sort({ startedAt: -1 }).limit(50).lean(),
      Runbook.find().sort({ updatedAt: -1 }).lean(),
      CostSnapshot.find().sort({ month: 1 }).lean(),
      AuditLog.find().sort({ createdAt: -1 }).limit(40).lean(),
    ]);

  const svcNameById = new Map(services.map((s) => [String(s._id), s.name]));
  const runbookSvcSet = new Set(runbooks.map((r) => String(r.service)));
  const deployById = new Map(deployments.map((d) => [String(d._id), d]));

  const openIncBySvc = new Map();
  for (const inc of incidents) {
    if (inc.status !== 'resolved') {
      const sid = String(inc.service);
      openIncBySvc.set(sid, (openIncBySvc.get(sid) || 0) + 1);
    }
  }

  const enrichedServices = services.map((s) => {
    const id = String(s._id);
    const blast = computeBlastRadius(services, edges, id);
    const openIncidents = openIncBySvc.get(id) || 0;
    const readiness = computeServiceReadiness(s, runbookSvcSet.has(id), openIncidents);

    return {
      id,
      name: s.name,
      description: s.description || '',
      provider: s.provider,
      region: s.region,
      environment: s.environment,
      runtime: s.runtime,
      tier: s.tier,
      health: s.health,
      ownerTeam: s.ownerTeam || '',
      repoUrl: s.repoUrl || '',
      currentVersion: s.currentVersion || 'v1.0.0',
      monthlyCostUsd: s.monthlyCostUsd || 0,
      cpuUtilization: s.cpuUtilization,
      memUtilization: s.memUtilization,
      sloTarget: s.sloTarget,
      errorRatePct: s.errorRatePct,
      p95LatencyMs: s.p95LatencyMs,
      x: s.x,
      y: s.y,
      downstreamCount: blast ? blast.impacted.length : 0,
      openIncidents,
      readiness,
      hasRunbook: runbookSvcSet.has(id),
    };
  });

  const finops = analyzeFinOps(services, edges, snapshots);

  const openIncidents = incidents.filter((i) => i.status !== 'resolved');
  const resolvedWithMttr = incidents.filter(
    (i) => i.status === 'resolved' && typeof i.mttrMinutes === 'number'
  );
  const avgMttrMinutes =
    resolvedWithMttr.length > 0
      ? Math.round(
          resolvedWithMttr.reduce((sum, i) => sum + i.mttrMinutes, 0) / resolvedWithMttr.length
        )
      : 0;

  const avgReadiness =
    enrichedServices.length > 0
      ? Math.round(
          enrichedServices.reduce((s, x) => s + x.readiness.score, 0) / enrichedServices.length
        )
      : 0;

  const degradedCount = enrichedServices.filter((s) => s.health === 'degraded').length;
  const outageCount = enrichedServices.filter((s) => s.health === 'outage').length;
  const failedDeploys = deployments.filter((d) => d.status !== 'succeeded').length;

  return {
    kpis: {
      serviceCount: enrichedServices.length,
      healthyCount: enrichedServices.filter((s) => s.health === 'healthy').length,
      degradedCount,
      outageCount,
      openIncidentCount: openIncidents.length,
      avgMttrMinutes,
      totalMonthlyUsd: finops.totalMonthlyUsd,
      potentialSavingsUsd: finops.potentialSavingsUsd,
      avgReadiness,
      deployCount: deployments.length,
      failedDeploys,
    },
    services: enrichedServices,
    edges: edges.map((e) => ({
      id: String(e._id),
      fromService: String(e.fromService),
      toService: String(e.toService),
      protocol: e.protocol,
      critical: e.critical !== false,
    })),
    deployments: deployments.map((d) => ({
      id: String(d._id),
      serviceId: String(d.service),
      serviceName: svcNameById.get(String(d.service)) || 'unknown',
      version: d.version,
      commitSha: d.commitSha || '',
      branch: d.branch || 'main',
      environment: d.environment,
      status: d.status,
      changeSize: d.changeSize,
      hasRollbackPlan: Boolean(d.hasRollbackPlan),
      riskScore: d.riskScore,
      riskReasons: d.riskReasons || [],
      summary: d.summary || '',
      deployedBy: d.deployedBy || '',
      deployedAt: d.deployedAt,
    })),
    incidents: incidents.map((inc) => {
      const suspect = inc.suspectedDeployment
        ? deployById.get(String(inc.suspectedDeployment))
        : null;
      return {
        id: String(inc._id),
        key: inc.key,
        title: inc.title,
        serviceId: String(inc.service),
        serviceName: svcNameById.get(String(inc.service)) || 'unknown',
        severity: inc.severity,
        status: inc.status,
        commander: inc.commander || '',
        summary: inc.summary || '',
        rootCause: inc.rootCause || '',
        blastRadiusCount: inc.blastRadiusCount || 0,
        suspectedDeployment: suspect
          ? {
              id: String(suspect._id),
              serviceName: svcNameById.get(String(suspect.service)) || 'unknown',
              version: suspect.version,
              commitSha: suspect.commitSha,
              riskScore: suspect.riskScore,
              deployedAt: suspect.deployedAt,
            }
          : null,
        actionItems: (inc.actionItems || []).map((a) => ({
          id: String(a._id),
          text: a.text,
          owner: a.owner || '',
          done: Boolean(a.done),
        })),
        timeline: (inc.timeline || []).map((ev) => ({
          id: String(ev._id),
          kind: ev.kind,
          message: ev.message,
          actor: ev.actor,
          createdAt: ev.createdAt,
        })),
        startedAt: inc.startedAt,
        resolvedAt: inc.resolvedAt,
        mttrMinutes: inc.mttrMinutes,
      };
    }),
    runbooks: runbooks.map((r) => ({
      id: String(r._id),
      serviceId: String(r.service),
      serviceName: svcNameById.get(String(r.service)) || 'unknown',
      title: r.title,
      triggerCondition: r.triggerCondition || '',
      escalationOwner: r.escalationOwner || '',
      targetResponseMins: r.targetResponseMins,
      steps: (r.steps || []).map((st) => ({
        id: String(st._id),
        text: st.text,
        command: st.command || '',
      })),
      tags: r.tags || [],
      updatedBy: r.updatedBy || '',
      updatedAt: r.updatedAt,
    })),
    finops,
    auditLogs: auditLogs.map((a) => ({
      id: String(a._id),
      actorName: a.actorName,
      actorRole: a.actorRole,
      resourceType: a.resourceType,
      action: a.action,
      summary: a.summary,
      createdAt: a.createdAt,
    })),
  };
}

router.get('/', async (_req, res) => {
  res.json(await buildPlatformState());
});

export default router;
