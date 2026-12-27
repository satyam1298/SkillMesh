// Multi-cloud FinOps analyzer: waste detection, right-sizing, cost breakdown

export function analyzeFinOps(services, edges, costSnapshots = []) {
  const connected = new Set();
  for (const e of edges) {
    connected.add(String(e.fromService));
    connected.add(String(e.toService));
  }

  const totalMonthlyUsd = services.reduce((sum, s) => sum + (s.monthlyCostUsd || 0), 0);

  const byProviderMap = new Map([
    ['aws', 0],
    ['gcp', 0],
    ['azure', 0],
  ]);
  for (const s of services) {
    byProviderMap.set(s.provider, (byProviderMap.get(s.provider) || 0) + (s.monthlyCostUsd || 0));
  }

  const byProvider = Array.from(byProviderMap.entries()).map(([provider, costUsd]) => ({
    provider,
    costUsd: Number(costUsd.toFixed(0)),
    percentage: totalMonthlyUsd > 0 ? Number(((costUsd / totalMonthlyUsd) * 100).toFixed(1)) : 0,
  }));

  const findings = [];
  let potentialSavingsUsd = 0;

  for (const s of services) {
    const id = String(s._id || s.id);
    const cost = s.monthlyCostUsd || 0;

    // 1. Over-provisioned resource
    if (cost >= 100 && s.cpuUtilization < 22 && s.memUtilization < 35) {
      const save = Math.round(cost * 0.42);
      potentialSavingsUsd += save;
      findings.push({
        id: `rightsize-${id}`,
        serviceId: id,
        serviceName: s.name,
        provider: s.provider,
        severity: save >= 250 ? 'high' : 'medium',
        type: 'over_provisioned',
        title: `Right-size ${s.name}`,
        detail: `Avg CPU is ${s.cpuUtilization}% and memory is ${s.memUtilization}% — downsize cluster tier to save ~42%.`,
        estimatedMonthlySavingsUsd: save,
      });
    }

    // 2. Orphaned service (no incoming or outgoing dependencies)
    if (!connected.has(id) && cost > 0) {
      const save = Math.round(cost * 0.85);
      potentialSavingsUsd += save;
      findings.push({
        id: `orphan-${id}`,
        serviceId: id,
        serviceName: s.name,
        provider: s.provider,
        severity: 'high',
        type: 'orphan',
        title: `Orphaned resource: ${s.name}`,
        detail: 'Zero incoming or outgoing dependencies in topology. Verify if this workload can be decommissioned.',
        estimatedMonthlySavingsUsd: save,
      });
    }

    // 3. Hot/saturated workload (reliability risk)
    if (s.cpuUtilization >= 85 || s.memUtilization >= 88) {
      findings.push({
        id: `hot-${id}`,
        serviceId: id,
        serviceName: s.name,
        provider: s.provider,
        severity: 'critical',
        type: 'saturation',
        title: `High saturation on ${s.name}`,
        detail: `CPU ${s.cpuUtilization}% / Mem ${s.memUtilization}%. Scale horizontally before peak traffic.`,
        estimatedMonthlySavingsUsd: 0,
      });
    }

    // 4. Unassigned owner on paid service
    if (!s.ownerTeam && cost >= 50) {
      findings.push({
        id: `owner-${id}`,
        serviceId: id,
        serviceName: s.name,
        provider: s.provider,
        severity: 'low',
        type: 'governance',
        title: `Missing owner on ${s.name}`,
        detail: 'Unowned cloud spend reduces accountability during cost reviews and incidents.',
        estimatedMonthlySavingsUsd: 0,
      });
    }
  }

  findings.sort((a, b) => b.estimatedMonthlySavingsUsd - a.estimatedMonthlySavingsUsd);

  const topSpenders = [...services]
    .sort((a, b) => (b.monthlyCostUsd || 0) - (a.monthlyCostUsd || 0))
    .slice(0, 6)
    .map((s) => ({
      id: String(s._id || s.id),
      name: s.name,
      provider: s.provider,
      monthlyCostUsd: s.monthlyCostUsd || 0,
      cpuUtilization: s.cpuUtilization,
    }));

  const trend = [...costSnapshots]
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((c) => ({
      month: c.month,
      awsUsd: c.awsUsd,
      gcpUsd: c.gcpUsd,
      azureUsd: c.azureUsd,
      totalUsd: c.totalUsd,
    }));

  return {
    totalMonthlyUsd: Number(totalMonthlyUsd.toFixed(0)),
    projectedAnnualUsd: Number((totalMonthlyUsd * 12).toFixed(0)),
    potentialSavingsUsd,
    savingsPercent:
      totalMonthlyUsd > 0 ? Number(((potentialSavingsUsd / totalMonthlyUsd) * 100).toFixed(1)) : 0,
    byProvider,
    topSpenders,
    findings,
    trend,
  };
}
