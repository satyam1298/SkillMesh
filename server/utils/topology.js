// Service dependency DAG engine: cycle detection, blast-radius traversal, topological auto-layout

export function wouldCreateCycle(edges, fromId, toId) {
  const from = String(fromId);
  const to = String(toId);
  if (from === to) return true;

  const adj = new Map();
  for (const e of edges) {
    const u = String(e.fromService);
    const v = String(e.toService);
    if (!adj.has(u)) adj.set(u, []);
    adj.get(u).push(v);
  }

  const visited = new Set();
  const stack = [to];
  while (stack.length > 0) {
    const curr = stack.pop();
    if (curr === from) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const next of adj.get(curr) || []) stack.push(next);
  }
  return false;
}

// Compute blast radius when `rootServiceId` degrades or fails.
// Edge A -> B means "A depends on B", so B failing impacts A (reverse BFS).
export function computeBlastRadius(services, edges, rootServiceId) {
  const rootId = String(rootServiceId);
  const serviceMap = new Map(services.map((s) => [String(s._id || s.id), s]));
  const root = serviceMap.get(rootId);
  if (!root) return null;

  const dependents = new Map(); // targetId -> [{ id, critical }]
  for (const e of edges) {
    const from = String(e.fromService);
    const to = String(e.toService);
    if (!dependents.has(to)) dependents.set(to, []);
    dependents.get(to).push({ id: from, critical: e.critical !== false });
  }

  const visited = new Map([[rootId, 0]]); // id -> hop depth
  const queue = [rootId];
  const impacted = [];

  while (queue.length > 0) {
    const curr = queue.shift();
    const depth = visited.get(curr);
    for (const dep of dependents.get(curr) || []) {
      if (!visited.has(dep.id) && serviceMap.has(dep.id)) {
        visited.set(dep.id, depth + 1);
        queue.push(dep.id);
        const svc = serviceMap.get(dep.id);
        impacted.push({
          id: dep.id,
          name: svc.name,
          tier: svc.tier,
          provider: svc.provider,
          hop: depth + 1,
          viaCriticalLink: dep.critical,
          monthlyCostUsd: svc.monthlyCostUsd || 0,
        });
      }
    }
  }

  impacted.sort((a, b) => a.hop - b.hop || a.name.localeCompare(b.name));
  const criticalImpacted = impacted.filter((i) => i.tier === 'critical').length + (root.tier === 'critical' ? 1 : 0);
  const costAtRiskUsd =
    (root.monthlyCostUsd || 0) + impacted.reduce((sum, i) => sum + i.monthlyCostUsd, 0);

  return {
    rootServiceId: rootId,
    rootName: root.name,
    rootTier: root.tier,
    impactedServiceIds: impacted.map((i) => i.id),
    impacted,
    totalAffected: impacted.length + 1,
    directCount: impacted.filter((i) => i.hop === 1).length,
    transitiveCount: impacted.filter((i) => i.hop > 1).length,
    criticalImpacted,
    costAtRiskUsd: Number(costAtRiskUsd.toFixed(0)),
  };
}

// Return all upstream dependencies (services that `serviceId` relies on directly or transitively)
export function getUpstreamDependencies(edges, serviceId) {
  const start = String(serviceId);
  const outgoing = new Map();
  for (const e of edges) {
    const from = String(e.fromService);
    const to = String(e.toService);
    if (!outgoing.has(from)) outgoing.set(from, []);
    outgoing.get(from).push(to);
  }

  const visited = new Set();
  const stack = [...(outgoing.get(start) || [])];
  while (stack.length > 0) {
    const curr = stack.pop();
    if (visited.has(curr) || curr === start) continue;
    visited.add(curr);
    for (const next of outgoing.get(curr) || []) stack.push(next);
  }
  return Array.from(visited);
}

// Place entry/gateway services on the left, data/storage layers on the right
export function computeTopologyLayout(services, edges) {
  const ids = services.map((s) => String(s._id || s.id));
  const idSet = new Set(ids);
  const inDeg = new Map(ids.map((id) => [id, 0]));
  const adj = new Map(ids.map((id) => [id, []]));

  for (const e of edges) {
    const u = String(e.fromService);
    const v = String(e.toService);
    if (!idSet.has(u) || !idSet.has(v)) continue;
    adj.get(u).push(v);
    inDeg.set(v, inDeg.get(v) + 1);
  }

  const queue = [];
  const layer = new Map();
  for (const id of ids) {
    if (inDeg.get(id) === 0) {
      queue.push(id);
      layer.set(id, 0);
    }
  }

  while (queue.length > 0) {
    const u = queue.shift();
    const curL = layer.get(u) || 0;
    for (const v of adj.get(u) || []) {
      layer.set(v, Math.max(layer.get(v) || 0, curL + 1));
      inDeg.set(v, inDeg.get(v) - 1);
      if (inDeg.get(v) === 0) queue.push(v);
    }
  }
  for (const id of ids) {
    if (!layer.has(id)) layer.set(id, 0);
  }

  const maxLayer = Math.max(0, ...layer.values());
  const byLayer = Array.from({ length: maxLayer + 1 }, (_, l) =>
    ids.filter((id) => layer.get(id) === l)
  );
  const maxRows = Math.max(1, ...byLayer.map((arr) => arr.length));
  const colW = 268;
  const rowH = 148;
  const totalH = maxRows * rowH;

  const positions = new Map();
  byLayer.forEach((group, l) => {
    const offsetY = Math.round((totalH - group.length * rowH) / 2);
    group.forEach((id, idx) => {
      positions.set(id, { x: 56 + l * colW, y: 56 + offsetY + idx * rowH });
    });
  });

  return positions;
}

export function computeServiceReadiness(service, hasRunbook, openIncidentsForSvc) {
  let score = 0;
  const checks = [];

  const add = (label, passed, pts) => {
    if (passed) score += pts;
    checks.push({ label, passed, pts });
  };

  add('Owner team assigned', Boolean(service.ownerTeam), 20);
  add('Repository linked', Boolean(service.repoUrl), 15);
  add('Runbook documented', hasRunbook, 25);
  add('SLO target defined', Number(service.sloTarget) >= 95, 10);
  add('No active incidents', openIncidentsForSvc === 0, 20);
  add('Healthy utilization (<85%)', service.cpuUtilization < 85 && service.memUtilization < 85, 10);

  return { score, checks };
}
