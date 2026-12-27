import { useMemo, useState } from 'react';
import {
  Flame,
  LayoutGrid,
  Link2,
  Plus,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { usd } from '../utils/format.js';

const NODE_W = 206;
const NODE_H = 104;

export function TopologyCanvas({
  services,
  edges,
  selectedId,
  blastResult,
  canEdit,
  onSelect,
  onMove,
  onAddService,
  onAutoLayout,
  onConnectEdge,
  onDeleteEdge,
  onClearBlast,
}) {
  const [zoom, setZoom] = useState(1);
  const [connectMode, setConnectMode] = useState(false);
  const [connectSrc, setConnectSrc] = useState(null);
  const [providerFilter, setProviderFilter] = useState('all');
  const [drag, setDrag] = useState(null);

  const blastHitSet = useMemo(() => new Set(blastResult?.impactedServiceIds || []), [blastResult]);

  const rendered = useMemo(
    () => services.map((s) => (drag && drag.id === s.id ? { ...s, x: drag.cx, y: drag.cy } : s)),
    [services, drag]
  );
  const byId = useMemo(() => new Map(rendered.map((s) => [s.id, s])), [rendered]);

  const dims = useMemo(() => ({
    w: Math.max(980, ...rendered.map((s) => (s.x || 0) + NODE_W + 120)),
    h: Math.max(580, ...rendered.map((s) => (s.y || 0) + NODE_H + 120)),
  }), [rendered]);

  function onDown(e, svc) {
    if (!canEdit || connectMode || e.button !== 0) return;
    e.stopPropagation();
    setDrag({ id: svc.id, sx: e.clientX, sy: e.clientY, ox: svc.x || 0, oy: svc.y || 0, cx: svc.x || 0, cy: svc.y || 0, moved: false });
  }
  function onMovePtr(e) {
    if (!drag) return;
    const dx = (e.clientX - drag.sx) / zoom;
    const dy = (e.clientY - drag.sy) / zoom;
    setDrag((p) => (p ? { ...p, cx: Math.max(20, Math.round(p.ox + dx)), cy: Math.max(20, Math.round(p.oy + dy)), moved: p.moved || Math.abs(dx) > 4 || Math.abs(dy) > 4 } : null));
  }
  function onUp() {
    if (!drag) return;
    if (drag.moved) onMove(drag.id, drag.cx, drag.cy);
    else onSelect(drag.id);
    setDrag(null);
  }

  function handleClick(e, svc) {
    e.stopPropagation();
    if (connectMode && canEdit) {
      if (!connectSrc) setConnectSrc(svc.id);
      else if (connectSrc === svc.id) setConnectSrc(null);
      else {
        onConnectEdge(connectSrc, svc.id);
        setConnectSrc(null);
      }
      return;
    }
    onSelect(svc.id);
  }

  return (
    <div className="canvas-stage" onPointerMove={onMovePtr} onPointerUp={onUp} onPointerLeave={onUp}>
      <div className="canvas-toolbar">
        {canEdit ? (
          <>
            <button type="button" className="btn btn-primary btn-sm" onClick={onAddService}>
              <Plus size={13} /> Service
            </button>
            <button
              type="button"
              className={`btn btn-sm ${connectMode ? 'btn-active' : 'btn-secondary'}`}
              onClick={() => { setConnectMode((m) => !m); setConnectSrc(null); }}
            >
              <Link2 size={13} />
              {connectMode ? (connectSrc ? 'Click dependency target' : 'Click caller service') : 'Connect dep'}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onAutoLayout}>
              <LayoutGrid size={13} /> Auto-layout
            </button>
          </>
        ) : null}

        <select
          className="select"
          aria-label="Filter provider"
          style={{ width: 'auto', minHeight: 29, padding: '0.12rem 0.5rem', fontSize: '0.77rem' }}
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value)}
        >
          <option value="all">All clouds ({services.length})</option>
          <option value="aws">AWS</option>
          <option value="gcp">GCP</option>
          <option value="azure">Azure</option>
        </select>

        <button type="button" className="btn btn-ghost btn-icon" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.1).toFixed(2))))}>
          <ZoomOut size={14} />
        </button>
        <span className="num muted" style={{ fontSize: '0.74rem', width: 34, textAlign: 'center' }}>{Math.round(zoom * 100)}%</span>
        <button type="button" className="btn btn-ghost btn-icon" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}>
          <ZoomIn size={14} />
        </button>
      </div>

      {blastResult ? (
        <div className="alert alert-error" style={{ margin: '0 0.7rem 0.7rem', maxWidth: 640 }}>
          <Flame size={16} />
          <div style={{ flex: 1, fontSize: '0.82rem' }}>
            <strong>Blast radius for {blastResult.rootName}:</strong> {blastResult.totalAffected} total service(s) affected
            ({blastResult.directCount} direct, {blastResult.transitiveCount} transitive, {blastResult.criticalImpacted} critical) · {usd(blastResult.costAtRiskUsd)}/mo stack at risk
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClearBlast} aria-label="Clear simulation">
            <X size={14} />
          </button>
        </div>
      ) : null}

      <div className="canvas-world" style={{ width: dims.w, height: dims.h, transform: `scale(${zoom})` }}>
        <svg width={dims.w} height={dims.h} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'visible' }}>
          <defs>
            <marker id="edge-arr" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <path d="M0,0.8 L6,3.5 L0,6.2 Z" fill="var(--border-strong)" />
            </marker>
            <marker id="edge-arr-hit" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <path d="M0,0.8 L6,3.5 L0,6.2 Z" fill="var(--danger)" />
            </marker>
          </defs>
          {edges.map((edge) => {
            const from = byId.get(edge.fromService);
            const to = byId.get(edge.toService);
            if (!from || !to) return null;
            const x1 = (from.x || 0) + NODE_W;
            const y1 = (from.y || 0) + NODE_H / 2;
            const x2 = to.x || 0;
            const y2 = (to.y || 0) + NODE_H / 2;
            const dx = Math.max(48, Math.abs(x2 - x1) * 0.42);
            const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
            const isBlastEdge =
              blastResult &&
              (blastResult.rootServiceId === to.id || blastHitSet.has(to.id)) &&
              blastHitSet.has(from.id);
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2 - 5;

            return (
              <g key={edge.id} style={{ pointerEvents: canEdit ? 'stroke' : 'none' }}>
                <path d={d} fill="none" stroke="transparent" strokeWidth="13" style={{ cursor: canEdit ? 'pointer' : 'default' }} onClick={() => canEdit && onDeleteEdge(edge)}>
                  {canEdit ? <title>Click to remove dependency</title> : null}
                </path>
                <path
                  d={d}
                  fill="none"
                  stroke={isBlastEdge ? 'var(--danger)' : 'var(--border-strong)'}
                  strokeWidth={isBlastEdge ? 2.5 : 1.6}
                  strokeDasharray={edge.critical ? undefined : '5 4'}
                  markerEnd={isBlastEdge ? 'url(#edge-arr-hit)' : 'url(#edge-arr)'}
                  style={{ pointerEvents: 'none' }}
                />
                <text x={mx} y={my} textAnchor="middle" fill={isBlastEdge ? 'var(--danger)' : 'var(--ink-muted)'} fontSize="10" style={{ pointerEvents: 'none' }}>
                  {edge.protocol}
                </text>
              </g>
            );
          })}
        </svg>

        {rendered.map((s) => {
          const faded = providerFilter !== 'all' && s.provider !== providerFilter;
          const isRoot = blastResult?.rootServiceId === s.id;
          const isHit = blastHitSet.has(s.id);
          return (
            <div
              key={s.id}
              role="button"
              tabIndex={0}
              onPointerDown={(e) => onDown(e, s)}
              onClick={(e) => handleClick(e, s)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleClick(e, s); }}
              className={`svc-node ${s.health} ${selectedId === s.id ? 'selected' : ''} ${isRoot ? 'blast-root' : isHit ? 'blast-hit' : ''} ${connectSrc === s.id ? 'connect-src' : ''}`}
              style={{ left: s.x || 0, top: s.y || 0, opacity: faded ? 0.25 : 1 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.72rem', fontWeight: 620 }}>
                  <span className={`svc-dot ${s.health}`} />
                  <span className={`badge badge-${s.provider}`} style={{ padding: '0.06rem 0.36rem' }}>{s.provider}</span>
                </span>
                <span className="muted num mono" style={{ fontSize: '0.7rem' }}>{s.currentVersion}</span>
              </div>

              <div className="mono" style={{ fontSize: '0.86rem', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {s.name}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.71rem', color: 'var(--ink-muted)' }} className="num">
                <span>{s.runtime} · CPU {s.cpuUtilization}%</span>
                <span>{usd(s.monthlyCostUsd)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
