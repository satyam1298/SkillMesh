import { useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { riskBadgeClass, timeAgo } from '../../utils/format.js';

export function DeploymentsView({ deployments, canEdit, onLogDeploy, onRollback }) {
  const [envFilter, setEnvFilter] = useState('');
  const filtered = deployments.filter((d) => !envFilter || d.environment === envFilter);

  return (
    <main className="page">
      <div className="section-head">
        <div>
          <h1 style={{ fontSize: '1.35rem' }}>Deployments & risk scoring</h1>
          <span className="muted" style={{ fontSize: '0.84rem' }}>
            Every release is scored 0–100 from service tier, blast radius, rollback plan, and recent incident history.
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <select className="select" style={{ width: 'auto', minHeight: 34 }} value={envFilter} onChange={(e) => setEnvFilter(e.target.value)}>
            <option value="">All environments</option>
            <option value="prod">prod</option>
            <option value="staging">staging</option>
            <option value="dev">dev</option>
          </select>
          {canEdit ? (
            <button type="button" className="btn btn-primary" onClick={onLogDeploy}>
              <Plus size={14} /> Log deployment
            </button>
          ) : null}
        </div>
      </div>

      <section className="panel">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Service</th>
                <th>Release</th>
                <th>Env</th>
                <th>Risk score</th>
                <th>Status</th>
                <th>Deployed</th>
                {canEdit ? <th style={{ textAlign: 'right' }}>Action</th> : null}
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => (
                <tr key={d.id}>
                  <td className="mono" style={{ fontWeight: 660 }}>{d.serviceName}</td>
                  <td>
                    <div className="mono" style={{ fontSize: '0.83rem' }}>
                      {d.version} {d.commitSha ? <span className="muted">({d.commitSha})</span> : null}
                    </div>
                    {d.summary ? <div className="muted" style={{ fontSize: '0.76rem' }}>{d.summary}</div> : null}
                  </td>
                  <td><span className="badge">{d.environment}</span></td>
                  <td>
                    <span className={`badge ${riskBadgeClass(d.riskScore)} num`} title={d.riskReasons.join('\n')}>
                      {d.riskScore}/100
                    </span>
                  </td>
                  <td><span className={`badge badge-${d.status}`}>{d.status.replace('_', ' ')}</span></td>
                  <td className="muted num" style={{ fontSize: '0.78rem' }}>{d.deployedBy} · {timeAgo(d.deployedAt)}</td>
                  {canEdit ? (
                    <td style={{ textAlign: 'right' }}>
                      {d.status !== 'rolled_back' ? (
                        <button type="button" className="btn btn-ghost-danger btn-sm" onClick={() => onRollback(d.id)}>
                          <RotateCcw size={13} /> Rollback
                        </button>
                      ) : (
                        <span className="muted" style={{ fontSize: '0.76rem' }}>Reverted</span>
                      )}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
