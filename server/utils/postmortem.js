// Generates structured Markdown postmortem reports from incident records

export function generatePostmortemMarkdown(incident, service, suspectedDeploy, blast) {
  const started = new Date(incident.startedAt).toISOString();
  const resolved = incident.resolvedAt ? new Date(incident.resolvedAt).toISOString() : 'Ongoing';
  const mttr =
    incident.mttrMinutes !== null && incident.mttrMinutes !== undefined
      ? `${incident.mttrMinutes} minutes`
      : 'TBD (open)';

  const timelineLines = (incident.timeline || [])
    .map((ev) => `- **${new Date(ev.createdAt).toISOString().slice(11, 16)} UTC** [${ev.kind}] ${ev.message} _(${ev.actor})_`)
    .join('\n');

  const actionLines = (incident.actionItems || []).length
    ? incident.actionItems
        .map((a) => `- [${a.done ? 'x' : ' '}] ${a.text}${a.owner ? ` (@${a.owner})` : ''}`)
        .join('\n')
    : '- [ ] Document preventive guardrail or alert rule';

  const blastSection =
    blast && blast.impacted.length > 0
      ? blast.impacted.map((i) => `- ${i.name} (${i.tier}, hop ${i.hop})`).join('\n')
      : '- Isolated to primary service';

  return `# Postmortem: ${incident.key} — ${incident.title}

- **Severity:** ${incident.severity.toUpperCase()}
- **Status:** ${incident.status}
- **Primary Service:** ${service?.name || 'unknown'} (${service?.provider?.toUpperCase() || ''} / ${service?.region || ''})
- **Incident Commander:** ${incident.commander || 'Unassigned'}
- **Started:** ${started}
- **Resolved:** ${resolved}
- **MTTR:** ${mttr}

## Impact & Blast Radius
${incident.summary || 'No summary recorded yet.'}

Affected downstream services (${blast?.totalAffected || 1} total):
${blastSection}

## Root Cause & Suspect Change
${incident.rootCause || 'Under investigation.'}
${
  suspectedDeploy
    ? `\n**Correlated deployment:** \`${suspectedDeploy.version}\` (${suspectedDeploy.commitSha || 'no sha'}) deployed at ${new Date(suspectedDeploy.deployedAt).toISOString()} — risk score ${suspectedDeploy.riskScore}/100.`
    : ''
}

## Timeline
${timelineLines || '- No timeline events logged.'}

## Action Items
${actionLines}
`;
}
