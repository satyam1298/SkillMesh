import {
  AlertOctagon,
  CheckCircle2,
  ExternalLink,
  Flame,
  Rocket,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { usd } from '../utils/format.js';

export function ServiceInspector({
  service,
  canEdit,
  isAdmin,
  onClose,
  onSimulateBlast,
  onRunChaosDrill,
  onDeclareIncident,
  onLogDeploy,
  onUpdate,
  onDelete,
}) {
  if (!service) return null;

  return (
    <aside className="inspector" aria-label="Service inspector">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 4 }}>
            <span className={`badge badge-${service.health}`}>{service.health}</span>
            <span className={`badge badge-${service.provider}`}>{service.provider}</span>
            <span className="badge">{service.tier}</span>
          </div>
          <h2 className="mono" style={{ fontSize: '1.08rem' }}>{service.name}</h2>
          <span className="muted" style={{ fontSize: '0.76rem' }}>{service.region} · {service.runtime} · {service.currentVersion}</span>
        </div>
        <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close inspector">
          <X size={16} />
        </button>
      </div>

      {service.description ? <p className="muted" style={{ fontSize: '0.82rem' }}>{service.description}</p> : null}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div className="kpi-card" style={{ padding: '0.6rem 0.72rem' }}>
          <span className="kpi-label">Cost / mo</span>
          <span className="num" style={{ fontSize: '1.08rem', fontWeight: 720 }}>{usd(service.monthlyCostUsd)}</span>
        </div>
        <div className="kpi-card" style={{ padding: '0.6rem 0.72rem' }}>
          <span className="kpi-label">Blast radius</span>
          <span className="num" style={{ fontSize: '1.08rem', fontWeight: 720 }}>{service.downstreamCount} svc</span>
        </div>
      </div>

      <div className="form-stack" style={{ gap: 8 }}>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.77rem', marginBottom: 3 }}>
            <span className="muted">CPU utilization</span>
            <span className="num">{service.cpuUtilization}%</span>
          </div>
          <div className="progress-track">
            <div className={`progress-fill ${service.cpuUtilization >= 85 ? 'danger' : service.cpuUtilization >= 65 ? 'warn' : ''}`} style={{ width: `${service.cpuUtilization}%` }} />
          </div>
        </div>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.77rem', marginBottom: 3 }}>
            <span className="muted">Memory utilization</span>
            <span className="num">{service.memUtilization}%</span>
          </div>
          <div className="progress-track">
            <div className={`progress-fill ${service.memUtilization >= 85 ? 'danger' : service.memUtilization >= 65 ? 'warn' : ''}`} style={{ width: `${service.memUtilization}%` }} />
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }} className="num">
          <span className="muted">Error rate: <strong>{service.errorRatePct}%</strong></span>
          <span className="muted">p95: <strong>{service.p95LatencyMs}ms</strong></span>
          <span className="muted">SLO: <strong>{service.sloTarget}%</strong></span>
        </div>
      </div>

      <div className="form-stack" style={{ gap: 6 }}>
        <button type="button" className="btn btn-secondary btn-sm btn-block" onClick={() => onSimulateBlast(service.id)}>
          <Flame size={14} color="var(--warn)" /> Simulate outage (blast radius)
        </button>
        {canEdit ? (
          <div className="form-row">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onLogDeploy(service)}>
              <Rocket size={13} /> Deploy
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onDeclareIncident(service)}>
              <AlertOctagon size={13} /> Incident
            </button>
          </div>
        ) : null}
        {canEdit ? (
          <button type="button" className="btn btn-ghost-danger btn-sm btn-block" onClick={() => onRunChaosDrill(service)}>
            <Zap size={13} /> Run chaos game-day drill
          </button>
        ) : null}
      </div>

      {/* Readiness Checklist */}
      <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.75rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', fontWeight: 640, marginBottom: 6 }}>
          <span>Production readiness</span>
          <span className={`badge ${service.readiness.score >= 80 ? 'badge-ok' : 'badge-warn'} num`}>
            {service.readiness.score}%
          </span>
        </div>
        <ul className="clean-list">
          {service.readiness.checks.map((c) => (
            <li key={c.label} className="list-row" style={{ padding: '0.3rem 0', fontSize: '0.78rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: c.passed ? 'var(--ink)' : 'var(--ink-muted)' }}>
                <CheckCircle2 size={13} color={c.passed ? 'var(--ok)' : 'var(--border-strong)'} />
                {c.label}
              </span>
              <span className="muted num">+{c.pts}</span>
            </li>
          ))}
        </ul>
      </div>

      {canEdit ? (
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.75rem' }} className="form-stack">
          <div className="field">
            <label htmlFor="si-health">Override health state</label>
            <select id="si-health" className="select" value={service.health} onChange={(e) => onUpdate(service.id, { health: e.target.value })}>
              <option value="healthy">Healthy</option>
              <option value="degraded">Degraded</option>
              <option value="outage">Outage</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="si-owner">Owner team</label>
            <input id="si-owner" className="input" defaultValue={service.ownerTeam} onBlur={(e) => e.target.value !== service.ownerTeam && onUpdate(service.id, { ownerTeam: e.target.value })} />
          </div>
        </div>
      ) : null}

      {service.repoUrl ? (
        <a href={service.repoUrl} target="_blank" rel="noreferrer" style={{ fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          Open linked repository <ExternalLink size={12} />
        </a>
      ) : null}

      {isAdmin ? (
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.7rem' }}>
          <button type="button" className="btn btn-ghost-danger btn-sm btn-block" onClick={() => onDelete(service)}>
            <Trash2 size={13} /> Decommission service
          </button>
        </div>
      ) : null}
    </aside>
  );
}
