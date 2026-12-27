import { useState } from 'react';
import { Copy, FileText, Plus, Rocket } from 'lucide-react';
import { timeAgo } from '../../utils/format.js';
import { Modal } from '../Modal.jsx';

export function IncidentsView({
  incidents,
  canEdit,
  onNewIncident,
  onUpdateStatus,
  onAddNote,
  onRollbackDeploy,
  onLoadPostmortem,
  onNotify,
}) {
  const [selectedId, setSelectedId] = useState(incidents[0]?.id || '');
  const [noteText, setNoteText] = useState('');
  const [pmModal, setPmModal] = useState({ open: false, key: '', markdown: '' });

  const selected = incidents.find((i) => i.id === selectedId) || incidents[0] || null;

  async function submitNote(e) {
    e.preventDefault();
    if (!selected || !noteText.trim()) return;
    await onAddNote(selected.id, noteText.trim());
    setNoteText('');
  }

  async function openPostmortem(inc) {
    const res = await onLoadPostmortem(inc.id);
    setPmModal({ open: true, key: res.key, markdown: res.markdown });
  }

  return (
    <main className="page">
      <div className="section-head">
        <div>
          <h1 style={{ fontSize: '1.35rem' }}>Incidents & postmortem war room</h1>
          <span className="muted" style={{ fontSize: '0.84rem' }}>
            Automatically correlates upstream deployments and computes MTTR on resolution.
          </span>
        </div>
        {canEdit ? (
          <button type="button" className="btn btn-primary" onClick={onNewIncident}>
            <Plus size={14} /> Declare incident
          </button>
        ) : null}
      </div>

      <div className="two-col">
        <section className="panel">
          <ul className="clean-list">
            {incidents.map((inc) => (
              <li
                key={inc.id}
                role="button"
                tabIndex={0}
                className="list-row"
                style={{
                  cursor: 'pointer',
                  padding: '0.72rem 0.65rem',
                  borderRadius: 'var(--radius-sm)',
                  background: selected?.id === inc.id ? 'var(--surface-subtle)' : undefined,
                }}
                onClick={() => setSelectedId(inc.id)}
                onKeyDown={(e) => { if (e.key === 'Enter') setSelectedId(inc.id); }}
              >
                <div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                    <span className="mono" style={{ fontWeight: 700, fontSize: '0.8rem' }}>{inc.key}</span>
                    <span className={`badge badge-${inc.severity}`}>{inc.severity}</span>
                    <span className={`badge badge-${inc.status}`}>{inc.status}</span>
                  </div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 620 }}>{inc.title}</div>
                  <div className="muted" style={{ fontSize: '0.76rem' }}>
                    {inc.serviceName} · blast {inc.blastRadiusCount} · {timeAgo(inc.startedAt)}
                    {inc.mttrMinutes ? ` · MTTR ${inc.mttrMinutes}m` : ''}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {selected ? (
          <section className="panel form-stack">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
              <div>
                <div style={{ display: 'flex', gap: 5, marginBottom: 5 }}>
                  <span className="mono" style={{ fontWeight: 720 }}>{selected.key}</span>
                  <span className={`badge badge-${selected.severity}`}>{selected.severity}</span>
                  <span className={`badge badge-${selected.status}`}>{selected.status}</span>
                </div>
                <h2 style={{ fontSize: '1.08rem' }}>{selected.title}</h2>
                <span className="muted" style={{ fontSize: '0.8rem' }}>
                  Service: <strong className="mono">{selected.serviceName}</strong> · Commander: {selected.commander || 'Unassigned'}
                </span>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => openPostmortem(selected)}>
                <FileText size={13} /> Postmortem
              </button>
            </div>

            {selected.suspectedDeployment ? (
              <div className="alert alert-warn" style={{ flexWrap: 'wrap' }}>
                <Rocket size={15} />
                <div style={{ flex: 1, fontSize: '0.82rem' }}>
                  <strong>Suspect correlated deploy:</strong>{' '}
                  <code className="mono">{selected.suspectedDeployment.serviceName} {selected.suspectedDeployment.version}</code>{' '}
                  (risk {selected.suspectedDeployment.riskScore}/100, {timeAgo(selected.suspectedDeployment.deployedAt)})
                </div>
                {canEdit ? (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => onRollbackDeploy(selected.suspectedDeployment.id)}
                  >
                    Rollback
                  </button>
                ) : null}
              </div>
            ) : null}

            {canEdit && selected.status !== 'resolved' ? (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {['investigating', 'identified', 'mitigating', 'resolved'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`btn btn-sm ${st === 'resolved' ? 'btn-primary' : 'btn-secondary'}`}
                    disabled={selected.status === st}
                    onClick={() => onUpdateStatus(selected.id, st)}
                  >
                    Mark {st}
                  </button>
                ))}
              </div>
            ) : null}

            <div>
              <h3 style={{ fontSize: '0.84rem', marginBottom: 6 }}>Timeline</h3>
              <ul className="clean-list">
                {selected.timeline.map((ev) => (
                  <li key={ev.id} className="list-row" style={{ padding: '0.42rem 0', fontSize: '0.82rem' }}>
                    <div>
                      <span className="badge" style={{ marginRight: 6 }}>{ev.kind}</span>
                      {ev.message}
                      <span className="muted" style={{ marginLeft: 6, fontSize: '0.74rem' }}>({ev.actor})</span>
                    </div>
                    <span className="muted num" style={{ fontSize: '0.72rem', whiteSpace: 'nowrap' }}>{timeAgo(ev.createdAt)}</span>
                  </li>
                ))}
              </ul>

              {canEdit ? (
                <form onSubmit={submitNote} style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                  <input className="input" placeholder="Add investigation update..." value={noteText} onChange={(e) => setNoteText(e.target.value)} />
                  <button type="submit" className="btn btn-secondary btn-sm">Post</button>
                </form>
              ) : null}
            </div>
          </section>
        ) : null}
      </div>

      <Modal open={pmModal.open} onClose={() => setPmModal({ open: false, key: '', markdown: '' })} title={`Postmortem Report — ${pmModal.key}`} size="lg">
        <div className="modal-body form-stack">
          <pre className="mono" style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '1rem', fontSize: '0.78rem', whiteSpace: 'pre-wrap', overflowX: 'auto' }}>
            {pmModal.markdown}
          </pre>
        </div>
        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              navigator.clipboard?.writeText(pmModal.markdown).catch(() => {});
              onNotify('Postmortem Markdown copied.');
            }}
          >
            <Copy size={14} /> Copy Markdown
          </button>
        </div>
      </Modal>
    </main>
  );
}
