import { useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { Modal } from '../Modal.jsx';

export function RunbooksView({ runbooks, services, canEdit, onCreate, onDelete, onNotify }) {
  const [open, setOpen] = useState(false);
  const [serviceId, setServiceId] = useState(services[0]?.id || '');
  const [title, setTitle] = useState('');
  const [trigger, setTrigger] = useState('');
  const [owner, setOwner] = useState('');
  const [stepsText, setStepsText] = useState('');

  async function submit(e) {
    e.preventDefault();
    const steps = stepsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [text, command] = line.split('|').map((s) => s.trim());
        return { text, command: command || '' };
      });
    await onCreate({ serviceId, title: title.trim(), triggerCondition: trigger.trim(), escalationOwner: owner.trim(), steps });
    setOpen(false);
    setTitle('');
    setTrigger('');
    setOwner('');
    setStepsText('');
  }

  return (
    <main className="page">
      <div className="section-head">
        <div>
          <h1 style={{ fontSize: '1.35rem' }}>Operational runbooks</h1>
          <span className="muted" style={{ fontSize: '0.84rem' }}>
            Step-by-step recovery playbooks linked to services (directly improves production readiness scores).
          </span>
        </div>
        {canEdit ? (
          <button type="button" className="btn btn-primary" onClick={() => { setServiceId(services[0]?.id || ''); setOpen(true); }}>
            <Plus size={14} /> New runbook
          </button>
        ) : null}
      </div>

      <div className="two-col-eq">
        {runbooks.map((r) => (
          <article key={r.id} className="panel form-stack">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <div>
                <div style={{ display: 'flex', gap: 5, marginBottom: 4 }}>
                  <span className="badge mono">{r.serviceName}</span>
                  <span className="badge badge-ok num">SLA {r.targetResponseMins}m</span>
                </div>
                <h2 style={{ fontSize: '1rem' }}>{r.title}</h2>
                {r.triggerCondition ? <span className="muted" style={{ fontSize: '0.78rem' }}>Trigger: {r.triggerCondition}</span> : null}
              </div>
              {canEdit ? (
                <button type="button" className="btn btn-ghost-danger btn-icon" aria-label="Delete runbook" onClick={() => onDelete(r.id)}>
                  <Trash2 size={14} />
                </button>
              ) : null}
            </div>

            <ol style={{ margin: 0, paddingLeft: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.85rem' }}>
              {r.steps.map((st) => (
                <li key={st.id}>
                  <div>{st.text}</div>
                  {st.command ? (
                    <div className="code-cmd">
                      <code>{st.command}</code>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        aria-label="Copy command"
                        onClick={() => {
                          navigator.clipboard?.writeText(st.command).catch(() => {});
                          onNotify('Command copied.');
                        }}
                      >
                        <Copy size={13} />
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ol>

            {r.escalationOwner ? (
              <div className="muted" style={{ fontSize: '0.76rem', borderTop: '1px solid var(--surface-subtle)', paddingTop: 6 }}>
                Escalation: {r.escalationOwner} · Updated by {r.updatedBy}
              </div>
            ) : null}
          </article>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create operational runbook">
        <form onSubmit={submit}>
          <div className="modal-body form-stack">
            <div className="form-row">
              <div className="field">
                <label htmlFor="rb-svc">Service</label>
                <select id="rb-svc" className="select" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                  {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="rb-owner">Escalation owner</label>
                <input id="rb-owner" className="input" placeholder="Platform On-Call" value={owner} onChange={(e) => setOwner(e.target.value)} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="rb-title">Runbook title</label>
              <input id="rb-title" className="input" required minLength={3} value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="rb-trig">Trigger condition</label>
              <input id="rb-trig" className="input" placeholder="5xx error rate > 2% for 5m" value={trigger} onChange={(e) => setTrigger(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="rb-steps">Steps (one per line, optional command after | )</label>
              <textarea id="rb-steps" className="textarea" style={{ minHeight: 110 }} placeholder={'Check pod status | kubectl get pods -n prod\nRollback deploy | kubectl rollout undo deploy/api'} value={stepsText} onChange={(e) => setStepsText(e.target.value)} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save runbook</button>
          </div>
        </form>
      </Modal>
    </main>
  );
}
