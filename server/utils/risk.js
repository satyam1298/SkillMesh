import { computeBlastRadius } from './topology.js';

// Scores deployment risk from 0-100 based on live architecture & incident context
export function scoreDeploymentRisk({
  service,
  allServices,
  allEdges,
  environment = 'prod',
  changeSize = 'medium',
  hasRollbackPlan = true,
  openIncidentsCount = 0,
  recentFailuresCount = 0,
}) {
  let score = 10;
  const reasons = [];

  if (environment === 'prod') {
    score += 22;
    reasons.push('Production deployment (+22)');
  } else if (environment === 'staging') {
    score += 8;
    reasons.push('Staging deployment (+8)');
  }

  if (service.tier === 'critical') {
    score += 18;
    reasons.push('Critical tier service (+18)');
  } else if (service.tier === 'high') {
    score += 10;
    reasons.push('High tier service (+10)');
  }

  const blast = computeBlastRadius(allServices, allEdges, service._id || service.id);
  const downstream = blast ? blast.impacted.length : 0;
  if (downstream >= 3) {
    score += 18;
    reasons.push(`Wide blast radius: ${downstream} dependent services (+18)`);
  } else if (downstream >= 1) {
    score += 9;
    reasons.push(`${downstream} dependent service(s) affected (+9)`);
  }

  if (changeSize === 'large') {
    score += 14;
    reasons.push('Large change size (+14)');
  } else if (changeSize === 'medium') {
    score += 6;
  }

  if (!hasRollbackPlan) {
    score += 14;
    reasons.push('Missing rollback plan (+14)');
  }

  if (openIncidentsCount > 0) {
    score += 12;
    reasons.push(`${openIncidentsCount} active incident(s) on this service (+12)`);
  }

  if (recentFailuresCount > 0) {
    score += 10;
    reasons.push(`${recentFailuresCount} recent failed/rolled-back deploy(s) (+10)`);
  }

  return {
    riskScore: Math.min(100, score),
    riskReasons: reasons,
  };
}
