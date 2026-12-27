import {
  Activity,
  AlertOctagon,
  Clock,
  DollarSign,
  TrendingDown,
} from 'lucide-react';
import { timeAgo, usd } from '../../utils/format.js';

const PROVIDER_COLORS = { aws: 'var(--aws)', gcp: 'var(--gcp)', azure: 'var(--azure)' };

export function OverviewView({ data, onJump }) {
  const { kpis, finops, incidents, services, auditLogs } = data;
  const openInc = incidents.filter((i) => i.status !== 'resolved');
  const totalProv = Math.max(1, finops.totalMonthlyUsd);
  const c = 2 * Math.PI * 52;
  let offset = 0;
  const maxTrend = Math.max(1, ...finops.trend.map((t) => t.totalUsd));

  return (
    <main className="page">
      {openInc.length > 0 ? (
        <div className="alert alert-error" role="alert">
          <AlertOctagon size={17} />
          <div style={{ flex: 1 }}>
            <strong>{openInc[0].key} ({openInc[0].severity.toUpperCase()}):</strong> {openInc[0].title}
            {openInc[0].suspectedDeployment ? (
              <span className="muted" style={{ marginLeft: 8 }}>
                Suspect deploy: <code className="mono">{openInc[0].suspectedDeployment.version}</code>
              </span>
            ) : null}
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onJump('incidents')}>
            Open war room
          </button>
        </div>
      ) : null}

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label"><Activity size={13} /> Fleet health</span>
          <span className="kpi-value num">{kpis.healthyCount} / {kpis.serviceCount}</span>
          <span className="muted" style={{ fontSize: '0.76rem' }}>
            {kpis.degradedCount} degraded · {kpis.outageCount} outage · avg readiness {kpis.avgReadiness}%
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label"><AlertOctagon size={13} /> Active incidents</span>
          <span className="kpi-value num" style={{ color: kpis.openIncidentCount > 0 ? 'var(--danger)' : 'var(--ok)' }}>
            {kpis.openIncidentCount}
          </span>
          <span className="muted" style={{ fontSize: '0.76rem' }}>
            <Clock size={11} style={{ verticalAlign: 'middle' }} /> Avg MTTR: {kpis.avgMttrMinutes}m
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label"><DollarSign size={13} /> Cloud spend / mo</span>
          <span className="kpi-value num">{usd(kpis.totalMonthlyUsd)}</span>
          <span className="muted" style={{ fontSize: '0.76rem' }}>Annualized {usd(finops.projectedAnnualUsd)}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label"><TrendingDown size={13} /> Savings identified</span>
          <span className="kpi-value num" style={{ color: 'var(--ok)' }}>{usd(kpis.potentialSavingsUsd)}</span>
          <span className="muted" style={{ fontSize: '0.76rem' }}>
            {finops.savingsPercent}% via {finops.findings.length} FinOps findings
          </span>
        </div>
      </div>

      <div className="two-col">
        <section className="panel">
          <div className="section-head">
            <h2>6-month multi-cloud spend trend</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onJump('finops')}>Open FinOps</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, finops.trend.length)}, 1fr)`, gap: 10, alignItems: 'end', height: 155, paddingTop: 14 }}>
            {finops.trend.map((t) => (
              <div key={t.month} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', gap: 4 }}>
                <span className="muted num" style={{ fontSize: '0.7rem' }}>{usd(t.totalUsd)}</span>
                <div style={{ width: '100%', maxWidth: 44, height: `${Math.max(10, Math.round((t.totalUsd / maxTrend) * 100))}%`, borderRadius: 4, background: 'var(--accent)', opacity: 0.9 }} />
                <span className="muted num" style={{ fontSize: '0.7rem' }}>{t.month.slice(5)}/{t.month.slice(2, 4)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="section-head">
            <h2>Cost by cloud provider</h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.2rem', flexWrap: 'wrap' }}>
            <svg width="136" height="136" viewBox="0 0 136 136" aria-label="Cloud spend by provider">
              <circle cx="68" cy="68" r="52" fill="none" stroke="var(--surface-subtle)" strokeWidth="20" />
              {finops.byProvider.map((p) => {
                const len = (p.costUsd / totalProv) * c;
                const dashOff = c - offset;
                offset += len;
                return (
                  <circle
                    key={p.provider}
                    cx="68"
                    cy="68"
                    r="52"
                    fill="none"
                    stroke={PROVIDER_COLORS[p.provider]}
                    strokeWidth="20"
                    strokeDasharray={`${len} ${c - len}`}
                    strokeDashoffset={dashOff}
                    transform="rotate(-90 68 68)"
                  />
                );
              })}
            </svg>
            <ul className="clean-list" style={{ flex: 1 }}>
              {finops.byProvider.map((p) => (
                <li key={p.provider} className="list-row" style={{ padding: '0.45rem 0' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textTransform: 'uppercase', fontSize: '0.84rem', fontWeight: 620 }}>
                    <span style={{ width: 9, height: 9, borderRadius: 2, background: PROVIDER_COLORS[p.provider] }} />
                    {p.provider}
                  </span>
                  <span className="num muted">{usd(p.costUsd)} ({p.percentage}%)</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <div className="two-col">
        <section className="panel">
          <div className="section-head">
            <h2>Service health & readiness matrix</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onJump('topology')}>View graph</button>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Cloud</th>
                  <th>Health</th>
                  <th>CPU / Mem</th>
                  <th>Readiness</th>
                  <th style={{ textAlign: 'right' }}>Cost/mo</th>
                </tr>
              </thead>
              <tbody>
                {services.map((s) => (
                  <tr key={s.id}>
                    <td className="mono" style={{ fontWeight: 620 }}>{s.name}</td>
                    <td><span className={`badge badge-${s.provider}`}>{s.provider}</span></td>
                    <td><span className={`badge badge-${s.health}`}>{s.health}</span></td>
                    <td className="num muted">{s.cpuUtilization}% / {s.memUtilization}%</td>
                    <td className="num">{s.readiness.score}%</td>
                    <td className="num" style={{ textAlign: 'right' }}>{usd(s.monthlyCostUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <div className="section-head">
            <h2>Control-plane audit trail</h2>
          </div>
          <ul className="clean-list">
            {auditLogs.slice(0, 8).map((a) => (
              <li key={a.id} className="list-row" style={{ padding: '0.48rem 0' }}>
                <div style={{ fontSize: '0.82rem' }}>
                  <div>{a.summary}</div>
                  <span className="muted" style={{ fontSize: '0.72rem' }}>
                    {a.resourceType} · {a.actorRole.toUpperCase()}
                  </span>
                </div>
                <span className="muted num" style={{ fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
                  {timeAgo(a.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
