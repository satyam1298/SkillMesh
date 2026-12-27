import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  BookOpen,
  DollarSign,
  LayoutDashboard,
  Moon,
  Network,
  Rocket,
  Search,
  Sun,
} from 'lucide-react';
import { apiRequest } from './api/client.js';
import { useAuth } from './context/AuthContext.jsx';
import { useTheme } from './context/ThemeContext.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { TopologyCanvas } from './components/TopologyCanvas.jsx';
import { ServiceInspector } from './components/ServiceInspector.jsx';
import { OverviewView } from './components/views/OverviewView.jsx';
import { IncidentsView } from './components/views/IncidentsView.jsx';
import { DeploymentsView } from './components/views/DeploymentsView.jsx';
import { FinOpsView } from './components/views/FinOpsView.jsx';
import { RunbooksView } from './components/views/RunbooksView.jsx';
import { Modal } from './components/Modal.jsx';

export default function App() {
  const { user, loading: authLoading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [view, setView] = useState('overview');
  const [data, setData] = useState(null);
  const [selectedSvcId, setSelectedSvcId] = useState(null);
  const [blastResult, setBlastResult] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Modals
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [addSvcOpen, setAddSvcOpen] = useState(false);
  const [deployOpen, setDeployOpen] = useState(false);
  const [incOpen, setIncOpen] = useState(false);

  // Form states
  const [svcForm, setSvcForm] = useState({ name: '', provider: 'aws', region: 'ap-south-1', runtime: 'kubernetes', tier: 'standard', monthlyCostUsd: 250, ownerTeam: '' });
  const [depForm, setDepForm] = useState({ serviceId: '', version: 'v1.2.0', commitSha: '', environment: 'prod', changeSize: 'medium', hasRollbackPlan: true, summary: '' });
  const [incForm, setIncForm] = useState({ serviceId: '', title: '', severity: 'sev2', summary: '' });

  const notify = useCallback((m) => setToast(m), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const loadState = useCallback(async () => {
    try {
      const next = await apiRequest('/overview');
      setData(next);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    if (user) loadState();
    else setData(null);
  }, [user, loadState]);

  useEffect(() => {
    if (!user) return;
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
        setCmdQuery('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [user]);

  const cmdEntries = useMemo(() => {
    if (!data) return [];
    const list = [
      { id: 'v-ov', group: 'View', label: 'Overview', run: () => { setView('overview'); setCmdOpen(false); } },
      { id: 'v-tp', group: 'View', label: 'Service Topology & Blast Radius', run: () => { setView('topology'); setCmdOpen(false); } },
      { id: 'v-in', group: 'View', label: 'Incidents & Postmortems', run: () => { setView('incidents'); setCmdOpen(false); } },
      { id: 'v-dp', group: 'View', label: 'Deployments & Risk Scoring', run: () => { setView('deployments'); setCmdOpen(false); } },
      { id: 'v-fn', group: 'View', label: 'Multi-Cloud FinOps', run: () => { setView('finops'); setCmdOpen(false); } },
      { id: 'v-rb', group: 'View', label: 'Operational Runbooks', run: () => { setView('runbooks'); setCmdOpen(false); } },
      ...data.services.map((s) => ({
        id: `s-${s.id}`,
        group: `Service (${s.provider})`,
        label: s.name,
        run: () => { setSelectedSvcId(s.id); setView('topology'); setCmdOpen(false); },
      })),
      ...data.incidents.map((i) => ({
        id: `i-${i.id}`,
        group: i.severity.toUpperCase(),
        label: `${i.key}: ${i.title}`,
        run: () => { setView('incidents'); setCmdOpen(false); },
      })),
    ];
    const q = cmdQuery.trim().toLowerCase();
    return q ? list.filter((e) => `${e.label} ${e.group}`.toLowerCase().includes(q)) : list.slice(0, 14);
  }, [data, cmdQuery]);

  if (authLoading) return <main className="auth-main" style={{ minHeight: '100vh' }}><p className="muted">Booting InfraPulse...</p></main>;
  if (!user) return <AuthPage />;

  const isAdmin = user.role === 'admin';
  const canEdit = isAdmin || user.role === 'sre';
  const selectedSvc = data?.services?.find((s) => s.id === selectedSvcId) || null;

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'topology', label: 'Topology', icon: Network, count: data?.kpis?.serviceCount },
    { id: 'incidents', label: 'Incidents', icon: AlertOctagon, count: data?.kpis?.openIncidentCount, alert: (data?.kpis?.openIncidentCount || 0) > 0 },
    { id: 'deployments', label: 'Deployments', icon: Rocket },
    { id: 'finops', label: 'FinOps', icon: DollarSign },
    { id: 'runbooks', label: 'Runbooks', icon: BookOpen },
  ];

  async function handleAddService(e) {
    e.preventDefault();
    try {
      const next = await apiRequest('/topology/services', {
        method: 'POST',
        body: { ...svcForm, monthlyCostUsd: Number(svcForm.monthlyCostUsd) || 0 },
      });
      setData(next);
      setSelectedSvcId(next.serviceId);
      setAddSvcOpen(false);
      notify(`Registered ${svcForm.name}`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleLogDeploy(e) {
    e.preventDefault();
    try {
      const next = await apiRequest('/deployments', { method: 'POST', body: depForm });
      setData(next);
      setDeployOpen(false);
      setView('deployments');
      notify(`Deployed ${depForm.version} (Risk score: ${next.riskScore}/100)`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeclareIncident(e) {
    e.preventDefault();
    try {
      const next = await apiRequest('/incidents', { method: 'POST', body: incForm });
      setData(next);
      setIncOpen(false);
      setView('incidents');
      notify('Incident declared & upstream changes correlated.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function simulateBlast(serviceId) {
    try {
      const res = await apiRequest(`/topology/services/${serviceId}/blast-radius`);
      setBlastResult(res);
      setView('topology');
      notify(`Blast radius: ${res.totalAffected} service(s) affected.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function runChaosDrill(svc) {
    try {
      const next = await apiRequest('/topology/simulate-drill', { method: 'POST', body: { serviceId: svc.id } });
      setData(next);
      setBlastResult(next.blast);
      notify(`Chaos drill ${next.incidentKey} injected on ${svc.name}`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <button type="button" className="brand-mark" style={{ padding: '0 0.4rem' }} onClick={() => setView('overview')}>
          <span className="brand-icon"><Activity size={17} /></span>
          <span>InfraPulse</span>
        </button>

        <nav aria-label="Primary navigation">
          <ul className="nav-list">
            {navItems.map((n) => {
              const Icon = n.icon;
              return (
                <li key={n.id}>
                  <button type="button" className={`nav-btn ${view === n.id ? 'active' : ''}`} onClick={() => setView(n.id)}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <Icon size={16} />
                      {n.label}
                    </span>
                    {n.count !== undefined ? (
                      <span className={`badge num ${n.alert ? 'badge-danger' : ''}`} style={{ padding: '0.05rem 0.4rem' }}>
                        {n.count}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div style={{ marginTop: 'auto', padding: '0.65rem', borderRadius: 8, background: 'var(--surface-subtle)', fontSize: '0.78rem' }}>
          <div style={{ fontWeight: 650 }}>{user.name}</div>
          <div className="muted" style={{ textTransform: 'uppercase', fontSize: '0.7rem' }}>{user.role} · {user.team}</div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <button type="button" className="cmd-trigger" onClick={() => { setCmdOpen(true); setCmdQuery(''); }}>
            <Search size={13} />
            <span>Search services, incidents...</span>
            <span className="kbd">Ctrl K</span>
          </button>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button type="button" className="btn btn-secondary btn-icon" onClick={toggleTheme} aria-label="Toggle theme">
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={logout}>Sign out</button>
          </div>
        </header>

        {error ? (
          <div style={{ padding: '0.8rem 1.2rem 0' }}>
            <div className="alert alert-error" role="alert">
              <span style={{ flex: 1 }}>{error}</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setError('')}>Dismiss</button>
            </div>
          </div>
        ) : null}

        {!data ? (
          <main className="page"><p className="muted">Loading control plane...</p></main>
        ) : (
          <>
            {view === 'overview' ? <OverviewView data={data} onJump={setView} /> : null}

            {view === 'topology' ? (
              <div className={`topology-wrap ${selectedSvc ? '' : 'no-inspector'}`}>
                <TopologyCanvas
                  services={data.services}
                  edges={data.edges}
                  selectedId={selectedSvcId}
                  blastResult={blastResult}
                  canEdit={canEdit}
                  onSelect={setSelectedSvcId}
                  onMove={async (id, x, y) => {
                    const next = await apiRequest(`/topology/services/${id}`, { method: 'PATCH', body: { x, y } });
                    setData(next);
                  }}
                  onAddService={() => setAddSvcOpen(true)}
                  onAutoLayout={async () => {
                    const next = await apiRequest('/topology/auto-layout', { method: 'POST' });
                    setData(next);
                    notify('Topology arranged into dependency layers.');
                  }}
                  onConnectEdge={async (fromService, toService) => {
                    try {
                      const next = await apiRequest('/topology/edges', { method: 'POST', body: { fromService, toService, protocol: 'http' } });
                      setData(next);
                      notify('Dependency edge added.');
                    } catch (err) {
                      setError(err.message);
                    }
                  }}
                  onDeleteEdge={async (edge) => {
                    const next = await apiRequest(`/topology/edges/${edge.id}`, { method: 'DELETE' });
                    setData(next);
                    notify('Dependency removed.');
                  }}
                  onClearBlast={() => setBlastResult(null)}
                />
                {selectedSvc ? (
                  <ServiceInspector
                    service={selectedSvc}
                    canEdit={canEdit}
                    isAdmin={isAdmin}
                    onClose={() => setSelectedSvcId(null)}
                    onSimulateBlast={simulateBlast}
                    onRunChaosDrill={runChaosDrill}
                    onDeclareIncident={(s) => {
                      setIncForm({ serviceId: s.id, title: '', severity: 'sev2', summary: '' });
                      setIncOpen(true);
                    }}
                    onLogDeploy={(s) => {
                      setDepForm({ serviceId: s.id, version: '', commitSha: '', environment: 'prod', changeSize: 'medium', hasRollbackPlan: true, summary: '' });
                      setDeployOpen(true);
                    }}
                    onUpdate={async (id, patch) => {
                      const next = await apiRequest(`/topology/services/${id}`, { method: 'PATCH', body: patch });
                      setData(next);
                    }}
                    onDelete={async (s) => {
                      try {
                        const next = await apiRequest(`/topology/services/${s.id}`, { method: 'DELETE' });
                        setSelectedSvcId(null);
                        setData(next);
                        notify(`Decommissioned ${s.name}`);
                      } catch (err) {
                        setError(err.message);
                      }
                    }}
                  />
                ) : null}
              </div>
            ) : null}

            {view === 'incidents' ? (
              <IncidentsView
                incidents={data.incidents}
                canEdit={canEdit}
                onNewIncident={() => {
                  setIncForm({ serviceId: data.services[0]?.id || '', title: '', severity: 'sev2', summary: '' });
                  setIncOpen(true);
                }}
                onUpdateStatus={async (id, status) => {
                  const next = await apiRequest(`/incidents/${id}`, { method: 'PATCH', body: { status } });
                  setData(next);
                  notify(`Incident marked ${status}.`);
                }}
                onAddNote={async (id, message) => {
                  const next = await apiRequest(`/incidents/${id}/timeline`, { method: 'POST', body: { message, kind: 'note' } });
                  setData(next);
                }}
                onRollbackDeploy={async (deployId) => {
                  try {
                    const next = await apiRequest(`/deployments/${deployId}/rollback`, { method: 'POST' });
                    setData(next);
                    notify('Release rolled back.');
                  } catch (err) {
                    setError(err.message);
                  }
                }}
                onLoadPostmortem={(id) => apiRequest(`/incidents/${id}/postmortem`)}
                onNotify={notify}
              />
            ) : null}

            {view === 'deployments' ? (
              <DeploymentsView
                deployments={data.deployments}
                canEdit={canEdit}
                onLogDeploy={() => {
                  setDepForm({ serviceId: data.services[0]?.id || '', version: '', commitSha: '', environment: 'prod', changeSize: 'medium', hasRollbackPlan: true, summary: '' });
                  setDeployOpen(true);
                }}
                onRollback={async (id) => {
                  try {
                    const next = await apiRequest(`/deployments/${id}/rollback`, { method: 'POST' });
                    setData(next);
                    notify('Release rolled back.');
                  } catch (err) {
                    setError(err.message);
                  }
                }}
              />
            ) : null}

            {view === 'finops' ? <FinOpsView finops={data.finops} /> : null}

            {view === 'runbooks' ? (
              <RunbooksView
                runbooks={data.runbooks}
                services={data.services}
                canEdit={canEdit}
                onCreate={async (payload) => {
                  const next = await apiRequest('/runbooks', { method: 'POST', body: payload });
                  setData(next);
                  notify('Runbook created.');
                }}
                onDelete={async (id) => {
                  const next = await apiRequest(`/runbooks/${id}`, { method: 'DELETE' });
                  setData(next);
                  notify('Runbook removed.');
                }}
                onNotify={notify}
              />
            ) : null}
          </>
        )}
      </div>

      {/* Modals */}
      <Modal open={cmdOpen} onClose={() => setCmdOpen(false)} title="Quick jump">
        <div className="modal-body">
          <input className="input" placeholder="Search services, incidents, views..." value={cmdQuery} onChange={(e) => setCmdQuery(e.target.value)} autoFocus />
          <ul className="cmd-list">
            {cmdEntries.map((item) => (
              <li key={item.id}>
                <button type="button" className="cmd-item" onClick={item.run}>
                  <span>{item.label}</span>
                  <span className="badge">{item.group}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </Modal>

      <Modal open={addSvcOpen} onClose={() => setAddSvcOpen(false)} title="Register cloud service">
        <form onSubmit={handleAddService}>
          <div className="modal-body form-stack">
            <div className="form-row">
              <div className="field">
                <label htmlFor="ns-name">Service name</label>
                <input id="ns-name" className="input mono" required placeholder="billing-api" value={svcForm.name} onChange={(e) => setSvcForm({ ...svcForm, name: e.target.value })} autoFocus />
              </div>
              <div className="field">
                <label htmlFor="ns-team">Owner team</label>
                <input id="ns-team" className="input" placeholder="Platform Engineering" value={svcForm.ownerTeam} onChange={(e) => setSvcForm({ ...svcForm, ownerTeam: e.target.value })} />
              </div>
            </div>
            <div className="form-row-3">
              <div className="field">
                <label htmlFor="ns-prov">Provider</label>
                <select id="ns-prov" className="select" value={svcForm.provider} onChange={(e) => setSvcForm({ ...svcForm, provider: e.target.value })}>
                  <option value="aws">AWS</option>
                  <option value="gcp">GCP</option>
                  <option value="azure">Azure</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="ns-run">Runtime</label>
                <select id="ns-run" className="select" value={svcForm.runtime} onChange={(e) => setSvcForm({ ...svcForm, runtime: e.target.value })}>
                  <option value="kubernetes">Kubernetes</option>
                  <option value="serverless">Serverless</option>
                  <option value="rds">RDS / Postgres</option>
                  <option value="redis">Redis</option>
                  <option value="kafka">Kafka</option>
                  <option value="vm">VM</option>
                  <option value="gateway">Gateway</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="ns-tier">Tier</label>
                <select id="ns-tier" className="select" value={svcForm.tier} onChange={(e) => setSvcForm({ ...svcForm, tier: e.target.value })}>
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="standard">Standard</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="field">
                <label htmlFor="ns-reg">Region</label>
                <input id="ns-reg" className="input mono" value={svcForm.region} onChange={(e) => setSvcForm({ ...svcForm, region: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="ns-cost">Monthly cost (USD)</label>
                <input id="ns-cost" type="number" min="0" className="input num" value={svcForm.monthlyCostUsd} onChange={(e) => setSvcForm({ ...svcForm, monthlyCostUsd: e.target.value })} />
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setAddSvcOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Register service</button>
          </div>
        </form>
      </Modal>

      <Modal open={deployOpen} onClose={() => setDeployOpen(false)} title="Log deployment">
        <form onSubmit={handleLogDeploy}>
          <div className="modal-body form-stack">
            <div className="form-row">
              <div className="field">
                <label htmlFor="dp-svc">Service</label>
                <select id="dp-svc" className="select" value={depForm.serviceId} onChange={(e) => setDepForm({ ...depForm, serviceId: e.target.value })}>
                  {(data?.services || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="dp-ver">Version tag</label>
                <input id="dp-ver" className="input mono" required placeholder="v2.15.0" value={depForm.version} onChange={(e) => setDepForm({ ...depForm, version: e.target.value })} />
              </div>
            </div>
            <div className="form-row-3">
              <div className="field">
                <label htmlFor="dp-env">Environment</label>
                <select id="dp-env" className="select" value={depForm.environment} onChange={(e) => setDepForm({ ...depForm, environment: e.target.value })}>
                  <option value="prod">prod</option>
                  <option value="staging">staging</option>
                  <option value="dev">dev</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="dp-size">Change size</label>
                <select id="dp-size" className="select" value={depForm.changeSize} onChange={(e) => setDepForm({ ...depForm, changeSize: e.target.value })}>
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="dp-sha">Commit SHA</label>
                <input id="dp-sha" className="input mono" placeholder="e92ab4f" value={depForm.commitSha} onChange={(e) => setDepForm({ ...depForm, commitSha: e.target.value })} />
              </div>
            </div>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={depForm.hasRollbackPlan} onChange={(e) => setDepForm({ ...depForm, hasRollbackPlan: e.target.checked })} />
              Verified rollback plan attached
            </label>
            <div className="field">
              <label htmlFor="dp-sum">Summary</label>
              <input id="dp-sum" className="input" placeholder="Short release summary..." value={depForm.summary} onChange={(e) => setDepForm({ ...depForm, summary: e.target.value })} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setDeployOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Record & score risk</button>
          </div>
        </form>
      </Modal>

      <Modal open={incOpen} onClose={() => setIncOpen(false)} title="Declare incident">
        <form onSubmit={handleDeclareIncident}>
          <div className="modal-body form-stack">
            <div className="form-row">
              <div className="field">
                <label htmlFor="in-svc">Affected service</label>
                <select id="in-svc" className="select" value={incForm.serviceId} onChange={(e) => setIncForm({ ...incForm, serviceId: e.target.value })}>
                  {(data?.services || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="in-sev">Severity</label>
                <select id="in-sev" className="select" value={incForm.severity} onChange={(e) => setIncForm({ ...incForm, severity: e.target.value })}>
                  <option value="sev1">SEV-1 (Critical outage)</option>
                  <option value="sev2">SEV-2 (Major degradation)</option>
                  <option value="sev3">SEV-3 (Minor impact)</option>
                  <option value="sev4">SEV-4 (Low)</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="in-title">Incident title</label>
              <input id="in-title" className="input" required minLength={4} placeholder="Checkout timeouts in ap-south-1" value={incForm.title} onChange={(e) => setIncForm({ ...incForm, title: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="in-sum">Impact summary</label>
              <textarea id="in-sum" className="textarea" value={incForm.summary} onChange={(e) => setIncForm({ ...incForm, summary: e.target.value })} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setIncOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-danger">Declare incident</button>
          </div>
        </form>
      </Modal>

      {toast ? <div className="toast" role="status" aria-live="polite">{toast}</div> : null}
    </div>
  );
}
