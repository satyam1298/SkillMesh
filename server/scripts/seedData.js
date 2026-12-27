import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Service } from '../models/Service.js';
import { DependencyEdge } from '../models/DependencyEdge.js';
import { Deployment } from '../models/Deployment.js';
import { Incident } from '../models/Incident.js';
import { Runbook } from '../models/Runbook.js';
import { CostSnapshot } from '../models/CostSnapshot.js';
import { AuditLog } from '../models/AuditLog.js';
import { computeTopologyLayout } from '../utils/topology.js';
import { scoreDeploymentRisk } from '../utils/risk.js';

export const DEMO_ADMIN_EMAIL = 'satyam@example.com';
export const DEMO_SRE_EMAIL = 'rohan@example.com';
export const DEMO_PASSWORD = 'Password123';

export async function seedDatabase({ reset = false } = {}) {
  let admin = await User.findOne({ email: DEMO_ADMIN_EMAIL });
  if (admin && !reset) return { seeded: false };

  if (reset) {
    await Promise.all([
      Service.deleteMany({}),
      DependencyEdge.deleteMany({}),
      Deployment.deleteMany({}),
      Incident.deleteMany({}),
      Runbook.deleteMany({}),
      CostSnapshot.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);
  }

  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  if (!admin) {
    admin = await User.create({
      name: 'Satyam',
      email: DEMO_ADMIN_EMAIL,
      passwordHash: hash,
      role: 'admin',
      team: 'Platform Engineering',
    });
  }
  let sre = await User.findOne({ email: DEMO_SRE_EMAIL });
  if (!sre) {
    sre = await User.create({
      name: 'Rohan',
      email: DEMO_SRE_EMAIL,
      passwordHash: hash,
      role: 'sre',
      team: 'Cloud SRE',
    });
  }

  const defs = [
    { name: 'edge-gateway', description: 'Public ingress & rate-limiting proxy.', provider: 'aws', region: 'ap-south-1', runtime: 'gateway', tier: 'critical', health: 'healthy', ownerTeam: 'Platform Engineering', repoUrl: 'https://github.com/org/edge-gateway', currentVersion: 'v3.4.1', monthlyCostUsd: 420, cpuUtilization: 54, memUtilization: 48, sloTarget: 99.95, errorRatePct: 0.04, p95LatencyMs: 28 },
    { name: 'auth-service', description: 'JWT issuance, RBAC policies, and session tokens.', provider: 'aws', region: 'ap-south-1', runtime: 'kubernetes', tier: 'critical', health: 'healthy', ownerTeam: 'Identity Team', repoUrl: 'https://github.com/org/auth-service', currentVersion: 'v2.8.0', monthlyCostUsd: 380, cpuUtilization: 46, memUtilization: 52, sloTarget: 99.95, errorRatePct: 0.02, p95LatencyMs: 41 },
    { name: 'orders-api', description: 'Checkout & order state machine.', provider: 'aws', region: 'ap-south-1', runtime: 'kubernetes', tier: 'critical', health: 'degraded', ownerTeam: 'Commerce Core', repoUrl: 'https://github.com/org/orders-api', currentVersion: 'v2.14.3', monthlyCostUsd: 640, cpuUtilization: 86, memUtilization: 78, sloTarget: 99.9, errorRatePct: 2.9, p95LatencyMs: 540 },
    { name: 'payments-api', description: 'Payment provider webhooks & ledger writes.', provider: 'gcp', region: 'asia-south1', runtime: 'kubernetes', tier: 'critical', health: 'healthy', ownerTeam: 'Payments Squad', repoUrl: 'https://github.com/org/payments-api', currentVersion: 'v4.1.0', monthlyCostUsd: 510, cpuUtilization: 49, memUtilization: 55, sloTarget: 99.99, errorRatePct: 0.03, p95LatencyMs: 92 },
    { name: 'inventory-worker', description: 'Async stock reservation consumer.', provider: 'gcp', region: 'asia-south1', runtime: 'kubernetes', tier: 'high', health: 'healthy', ownerTeam: 'Commerce Core', repoUrl: 'https://github.com/org/inventory-worker', currentVersion: 'v1.9.2', monthlyCostUsd: 260, cpuUtilization: 39, memUtilization: 42, sloTarget: 99.5, errorRatePct: 0.06, p95LatencyMs: 65 },
    { name: 'notification-svc', description: 'Email, SMS, and webhook dispatcher.', provider: 'azure', region: 'centralindia', runtime: 'serverless', tier: 'standard', health: 'healthy', ownerTeam: 'Messaging', repoUrl: 'https://github.com/org/notification-svc', currentVersion: 'v1.6.0', monthlyCostUsd: 140, cpuUtilization: 28, memUtilization: 31, sloTarget: 99.0, errorRatePct: 0.12, p95LatencyMs: 110 },
    { name: 'orders-postgres', description: 'Primary multi-AZ PostgreSQL instance.', provider: 'aws', region: 'ap-south-1', runtime: 'rds', tier: 'critical', health: 'healthy', ownerTeam: 'Data Infra', repoUrl: '', currentVersion: 'pg-16.4', monthlyCostUsd: 1280, cpuUtilization: 61, memUtilization: 72, sloTarget: 99.95, errorRatePct: 0.01, p95LatencyMs: 14 },
    { name: 'session-redis', description: 'Clustered Redis for sessions & hot cache.', provider: 'aws', region: 'ap-south-1', runtime: 'redis', tier: 'high', health: 'healthy', ownerTeam: 'Data Infra', repoUrl: '', currentVersion: 'redis-7.2', monthlyCostUsd: 490, cpuUtilization: 33, memUtilization: 64, sloTarget: 99.9, errorRatePct: 0.0, p95LatencyMs: 3 },
    { name: 'events-kafka', description: 'Domain event backbone across clouds.', provider: 'gcp', region: 'asia-south1', runtime: 'kafka', tier: 'high', health: 'healthy', ownerTeam: 'Platform Engineering', repoUrl: '', currentVersion: 'kafka-3.7', monthlyCostUsd: 710, cpuUtilization: 42, memUtilization: 58, sloTarget: 99.9, errorRatePct: 0.01, p95LatencyMs: 9 },
    { name: 'analytics-warehouse', description: 'Batch BI cluster (heavily over-provisioned).', provider: 'azure', region: 'centralindia', runtime: 'vm', tier: 'standard', health: 'healthy', ownerTeam: 'Data Infra', repoUrl: 'https://github.com/org/analytics-jobs', currentVersion: 'v1.2.0', monthlyCostUsd: 840, cpuUtilization: 12, memUtilization: 22, sloTarget: 99.0, errorRatePct: 0.0, p95LatencyMs: 320 },
    { name: 'legacy-report-worker', description: 'Old cron export VM with zero active links.', provider: 'aws', region: 'us-east-1', runtime: 'vm', tier: 'standard', health: 'healthy', ownerTeam: '', repoUrl: '', currentVersion: 'v0.9.4', monthlyCostUsd: 310, cpuUtilization: 4, memUtilization: 11, sloTarget: 95.0, errorRatePct: 0.0, p95LatencyMs: 0 },
  ];

  const svcs = await Service.insertMany(defs.map((d) => ({ ...d, createdBy: admin._id })));
  const byName = Object.fromEntries(svcs.map((s) => [s.name, s]));

  // fromService DEPENDS ON toService
  const edgeDefs = [
    ['edge-gateway', 'auth-service', 'grpc', true],
    ['edge-gateway', 'orders-api', 'http', true],
    ['edge-gateway', 'payments-api', 'http', true],
    ['auth-service', 'session-redis', 'cache', true],
    ['auth-service', 'orders-postgres', 'database', true],
    ['orders-api', 'orders-postgres', 'database', true],
    ['orders-api', 'session-redis', 'cache', true],
    ['orders-api', 'payments-api', 'grpc', true],
    ['orders-api', 'events-kafka', 'queue', true],
    ['payments-api', 'orders-postgres', 'database', true],
    ['inventory-worker', 'events-kafka', 'queue', true],
    ['notification-svc', 'events-kafka', 'queue', false],
    ['analytics-warehouse', 'events-kafka', 'queue', false],
  ];

  const edges = await DependencyEdge.insertMany(
    edgeDefs.map(([from, to, protocol, critical]) => ({
      fromService: byName[from]._id,
      toService: byName[to]._id,
      protocol,
      critical,
    }))
  );

  const positions = computeTopologyLayout(svcs, edges);
  await Promise.all(
    svcs.map((s) => {
      const p = positions.get(String(s._id));
      return p ? Service.updateOne({ _id: s._id }, { $set: p }) : null;
    })
  );

  // Deployments
  const now = Date.now();
  const riskOrders = scoreDeploymentRisk({
    service: byName['orders-api'],
    allServices: svcs,
    allEdges: edges,
    environment: 'prod',
    changeSize: 'large',
    hasRollbackPlan: false,
    openIncidentsCount: 0,
    recentFailuresCount: 1,
  });

  const deployOrders = await Deployment.create({
    service: byName['orders-api']._id,
    version: 'v2.14.3',
    commitSha: 'a84c91f',
    branch: 'release/checkout-batch',
    environment: 'prod',
    status: 'succeeded',
    changeSize: 'large',
    hasRollbackPlan: false,
    riskScore: riskOrders.riskScore,
    riskReasons: riskOrders.riskReasons,
    summary: 'Switched order line-item batch inserts to new pooling helper.',
    deployedBy: 'Rohan',
    deployedAt: new Date(now - 3 * 3_600_000),
  });

  await Deployment.insertMany([
    {
      service: byName['payments-api']._id,
      version: 'v4.1.0',
      commitSha: 'f03b21d',
      environment: 'prod',
      status: 'succeeded',
      changeSize: 'medium',
      hasRollbackPlan: true,
      riskScore: 54,
      riskReasons: ['Production deployment (+22)', 'Critical tier service (+18)'],
      summary: 'Added idempotency key validation for retry webhooks.',
      deployedBy: 'Satyam',
      deployedAt: new Date(now - 26 * 3_600_000),
    },
    {
      service: byName['auth-service']._id,
      version: 'v2.8.0',
      commitSha: 'c771e2a',
      environment: 'prod',
      status: 'rolled_back',
      changeSize: 'small',
      hasRollbackPlan: true,
      riskScore: 58,
      riskReasons: ['Production deployment (+22)', 'Critical tier service (+18)'],
      summary: 'Token clock-skew adjustment reverted after canary errors.',
      deployedBy: 'Rohan',
      deployedAt: new Date(now - 4 * 86_400_000),
    },
  ]);

  // Incidents (1 active auto-correlated + 2 resolved for real MTTR)
  await Incident.insertMany([
    {
      key: 'INC-103',
      title: 'Elevated p95 latency & 5xx errors on orders-api checkout',
      service: byName['orders-api']._id,
      severity: 'sev2',
      status: 'investigating',
      commander: 'Satyam',
      summary: 'Checkout latency spiked from 65ms to 540ms following batch pooling update.',
      rootCause: 'Suspected DB connection pool exhaustion introduced in v2.14.3.',
      suspectedDeployment: deployOrders._id,
      blastRadiusCount: 2,
      actionItems: [
        { text: 'Verify connection pool size cap in Kubernetes ConfigMap', owner: 'Rohan', done: true },
        { text: 'Roll back orders-api to v2.14.2 if error rate stays > 1%', owner: 'Satyam', done: false },
      ],
      timeline: [
        { kind: 'alert', message: 'Error rate crossed 2.5% SLO threshold on orders-api.', actor: 'Alertmanager', createdAt: new Date(now - 2.2 * 3_600_000) },
        { kind: 'deploy', message: 'Auto-correlated suspect release v2.14.3 (risk score ' + riskOrders.riskScore + '/100).', actor: 'InfraPulse Correlator', createdAt: new Date(now - 2.1 * 3_600_000) },
        { kind: 'note', message: 'pg_stat_activity shows 94/100 active connections held by checkout pods.', actor: 'Rohan', createdAt: new Date(now - 1.4 * 3_600_000) },
      ],
      startedAt: new Date(now - 2.2 * 3_600_000),
      createdBy: admin._id,
    },
    {
      key: 'INC-102',
      title: 'Redis cache eviction spike during flash sale',
      service: byName['session-redis']._id,
      severity: 'sev2',
      status: 'resolved',
      commander: 'Rohan',
      summary: 'Increased session lookup misses briefly elevated auth-service latency.',
      rootCause: 'TTL misconfiguration on ephemeral cart keys.',
      blastRadiusCount: 3,
      startedAt: new Date(now - 9 * 86_400_000),
      resolvedAt: new Date(now - 9 * 86_400_000 + 38 * 60_000),
      mttrMinutes: 38,
      createdBy: sre._id,
    },
    {
      key: 'INC-101',
      title: 'Kafka consumer lag on inventory-worker',
      service: byName['events-kafka']._id,
      severity: 'sev3',
      status: 'resolved',
      commander: 'Satyam',
      summary: 'Partition rebalance stalled stock updates for 22 minutes.',
      rootCause: 'Single consumer pod stuck in GC pause.',
      blastRadiusCount: 4,
      startedAt: new Date(now - 18 * 86_400_000),
      resolvedAt: new Date(now - 18 * 86_400_000 + 22 * 60_000),
      mttrMinutes: 22,
      createdBy: admin._id,
    },
  ]);

  // Runbooks
  await Runbook.insertMany([
    {
      service: byName['orders-api']._id,
      title: 'orders-api High 5xx / Pool Exhaustion Recovery',
      triggerCondition: 'Error rate > 1% for 5m or p95 latency > 400ms',
      escalationOwner: 'Commerce Core On-Call',
      targetResponseMins: 10,
      steps: [
        { text: 'Check pod restarts and recent rollout history', command: 'kubectl rollout history deploy/orders-api -n prod' },
        { text: 'Inspect active PostgreSQL connections', command: 'psql "$DATABASE_URL" -c "SELECT state, count(*) FROM pg_stat_activity GROUP BY state;"' },
        { text: 'Roll back if linked to latest deploy', command: 'kubectl rollout undo deploy/orders-api -n prod' },
      ],
      tags: ['k8s', 'checkout', 'postgres'],
      updatedBy: 'Satyam',
    },
    {
      service: byName['auth-service']._id,
      title: 'Token Verification Latency Playbook',
      triggerCondition: 'JWT verify p95 > 120ms',
      escalationOwner: 'Identity Team',
      targetResponseMins: 15,
      steps: [
        { text: 'Check Redis cluster health and hit rate', command: 'redis-cli -h session-redis INFO stats' },
        { text: 'Confirm HPA replica ceiling has headroom', command: 'kubectl get hpa auth-service -n prod' },
      ],
      tags: ['jwt', 'redis'],
      updatedBy: 'Rohan',
    },
    {
      service: byName['edge-gateway']._id,
      title: 'Edge Gateway Rate-Limit Spike Mitigation',
      triggerCondition: 'HTTP 429 or 502 surge > 5%',
      escalationOwner: 'Platform Engineering',
      targetResponseMins: 5,
      steps: [
        { text: 'Inspect top offending client IPs in ingress logs', command: 'kubectl logs -l app=edge-gateway --tail=200' },
        { text: 'Apply temporary WAF block rule if abusive traffic confirmed', command: '' },
      ],
      tags: ['ingress', 'security'],
      updatedBy: 'Satyam',
    },
  ]);

  // 6-month multi-cloud spend snapshots
  await CostSnapshot.insertMany([
    { month: '2026-07', awsUsd: 3120, gcpUsd: 1180, azureUsd: 790, totalUsd: 5090 },
    { month: '2026-08', awsUsd: 3250, gcpUsd: 1240, azureUsd: 820, totalUsd: 5310 },
    { month: '2026-09', awsUsd: 3340, gcpUsd: 1320, azureUsd: 860, totalUsd: 5520 },
    { month: '2026-10', awsUsd: 3390, gcpUsd: 1390, azureUsd: 910, totalUsd: 5690 },
    { month: '2026-11', awsUsd: 3480, gcpUsd: 1440, azureUsd: 940, totalUsd: 5860 },
    { month: '2026-12', awsUsd: 3520, gcpUsd: 1480, azureUsd: 980, totalUsd: 5980 },
  ]);

  await AuditLog.insertMany([
    { actorName: 'Rohan', actorRole: 'sre', resourceType: 'deployment', action: 'created', summary: `Rohan deployed orders-api v2.14.3 (prod, risk ${riskOrders.riskScore}/100)` },
    { actorName: 'Satyam', actorRole: 'admin', resourceType: 'incident', action: 'created', summary: 'Satyam declared INC-103 (SEV2) on orders-api' },
    { actorName: 'Satyam', actorRole: 'admin', resourceType: 'runbook', action: 'created', summary: 'Satyam updated runbook for orders-api pool exhaustion' },
    { actorName: 'Rohan', actorRole: 'sre', resourceType: 'deployment', action: 'rolled_back', summary: 'Rohan rolled back auth-service release v2.8.0' },
  ]);

  return { seeded: true };
}
