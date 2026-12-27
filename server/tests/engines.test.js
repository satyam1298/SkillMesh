import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBlastRadius,
  getUpstreamDependencies,
  wouldCreateCycle,
} from '../utils/topology.js';
import { scoreDeploymentRisk } from '../utils/risk.js';
import { analyzeFinOps } from '../utils/finops.js';

describe('topology & blast-radius engine', () => {
  const services = [
    { _id: 'gw', name: 'gateway', tier: 'critical', provider: 'aws', monthlyCostUsd: 200, cpuUtilization: 50, memUtilization: 50 },
    { _id: 'api', name: 'orders-api', tier: 'critical', provider: 'aws', monthlyCostUsd: 400, cpuUtilization: 88, memUtilization: 75 },
    { _id: 'db', name: 'postgres', tier: 'critical', provider: 'aws', monthlyCostUsd: 800, cpuUtilization: 55, memUtilization: 60 },
    { _id: 'orphan', name: 'old-vm', tier: 'standard', provider: 'azure', monthlyCostUsd: 300, cpuUtilization: 8, memUtilization: 15, ownerTeam: '' },
  ];
  const edges = [
    { fromService: 'gw', toService: 'api', critical: true },
    { fromService: 'api', toService: 'db', critical: true },
  ];

  it('blocks circular service dependencies', () => {
    assert.equal(wouldCreateCycle(edges, 'db', 'gw'), true);
    assert.equal(wouldCreateCycle(edges, 'gw', 'gw'), true);
    assert.equal(wouldCreateCycle(edges, 'gw', 'db'), false);
  });

  it('computes downstream blast radius via reverse BFS', () => {
    const blast = computeBlastRadius(services, edges, 'db');
    assert.equal(blast.totalAffected, 3);
    assert.equal(blast.directCount, 1);
    assert.equal(blast.transitiveCount, 1);
    assert.equal(blast.costAtRiskUsd, 1400);
    assert.deepEqual(getUpstreamDependencies(edges, 'gw'), ['api', 'db']);
  });

  it('scores high-risk prod deployments higher than safe staging deploys', () => {
    const risky = scoreDeploymentRisk({
      service: services[2],
      allServices: services,
      allEdges: edges,
      environment: 'prod',
      changeSize: 'large',
      hasRollbackPlan: false,
      openIncidentsCount: 1,
      recentFailuresCount: 1,
    });
    const safe = scoreDeploymentRisk({
      service: services[3],
      allServices: services,
      allEdges: edges,
      environment: 'staging',
      changeSize: 'small',
      hasRollbackPlan: true,
    });
    assert.ok(risky.riskScore >= 85);
    assert.ok(safe.riskScore <= 25);
  });

  it('detects over-provisioned, orphan, saturation, and unowned FinOps findings', () => {
    const fin = analyzeFinOps(services, edges, []);
    assert.equal(fin.totalMonthlyUsd, 1700);
    assert.ok(fin.potentialSavingsUsd > 0);
    const types = fin.findings.map((f) => f.type);
    assert.ok(types.includes('over_provisioned'));
    assert.ok(types.includes('orphan'));
    assert.ok(types.includes('saturation'));
    assert.ok(types.includes('governance'));
  });
});
