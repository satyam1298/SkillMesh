import { AlertTriangle, DollarSign, TrendingDown } from 'lucide-react';
import { usd } from '../../utils/format.js';

export function FinOpsView({ finops }) {
  const maxSpend = Math.max(1, ...finops.topSpenders.map((s) => s.monthlyCostUsd));

  return (
    <main className="page">
      <div>
        <h1 style={{ fontSize: '1.35rem' }}>Multi-cloud FinOps & waste analysis</h1>
        <span className="muted" style={{ fontSize: '0.84rem' }}>
          Detects over-provisioned compute, orphaned resources, saturation risks, and unowned spend across AWS, GCP, and Azure.
        </span>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label"><DollarSign size={13} /> Monthly spend</span>
          <span className="kpi-value num">{usd(finops.totalMonthlyUsd)}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Annualized run rate</span>
          <span className="kpi-value num">{usd(finops.projectedAnnualUsd)}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label"><TrendingDown size={13} /> Est. monthly savings</span>
          <span className="kpi-value num" style={{ color: 'var(--ok)' }}>{usd(finops.potentialSavingsUsd)}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label"><AlertTriangle size={13} /> Optimization findings</span>
          <span className="kpi-value num">{finops.findings.length}</span>
        </div>
      </div>

      <div className="two-col">
        <section className="panel">
          <div className="section-head">
            <h2>Actionable recommendations</h2>
          </div>
          {finops.findings.length === 0 ? (
            <div className="alert alert-ok">No cloud waste or governance findings detected.</div>
          ) : (
            <ul className="clean-list">
              {finops.findings.map((f) => (
                <li key={f.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                      <span className={`badge badge-${f.severity === 'critical' || f.severity === 'high' ? 'danger' : f.severity === 'medium' ? 'warn' : ''}`}>
                        {f.severity}
                      </span>
                      <span className={`badge badge-${f.provider}`}>{f.provider}</span>
                      <span className="badge">{f.type.replace('_', ' ')}</span>
                    </div>
                    <strong style={{ fontSize: '0.9rem' }}>{f.title}</strong>
                    <p className="muted" style={{ fontSize: '0.8rem', marginTop: 2 }}>{f.detail}</p>
                  </div>
                  {f.estimatedMonthlySavingsUsd > 0 ? (
                    <span className="badge badge-ok num">Save {usd(f.estimatedMonthlySavingsUsd)}/mo</span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="section-head">
            <h2>Top spending services</h2>
          </div>
          <div className="form-stack">
            {finops.topSpenders.map((s) => (
              <div key={s.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: 4 }}>
                  <span className="mono" style={{ fontWeight: 620 }}>{s.name}</span>
                  <span className="num muted">{usd(s.monthlyCostUsd)}/mo · CPU {s.cpuUtilization}%</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${Math.round((s.monthlyCostUsd / maxSpend) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
