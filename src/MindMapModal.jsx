import React, { useState } from 'react';
import { X, ZoomIn, ZoomOut, MessageSquare } from 'lucide-react';

/**
 * Interactive SVG Concept Mind Map Modal for NORTH v0.7.0.
 * Parses headings and key bullet points from any AI reply or Saved Material into a
 * zoomable, clickable concept map — clicking a node asks NORTH to dive deeper.
 */
export function buildMindMapFromMarkdown(title, markdown) {
  const rootLabel = String(title || 'Peta Konsep').slice(0, 42);
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const branches = [];
  let currentBranch = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const h = line.match(/^#{1,3}\s+(.+)/);
    if (h) {
      const clean = h[1].replace(/\*\*/g, '').replace(/`/g, '').trim().slice(0, 40);
      if (clean) {
        currentBranch = { label: clean, children: [] };
        branches.push(currentBranch);
      }
      continue;
    }
    const b = line.match(/^(?:[-*•]|\d+\.)\s+(.+)/);
    if (b) {
      const text = b[1].replace(/\*\*/g, '').replace(/`/g, '').trim();
      const short = text.split(/[:—–-]/)[0].trim().slice(0, 38) || text.slice(0, 38);
      if (!currentBranch) {
        currentBranch = { label: short, children: [] };
        branches.push(currentBranch);
      } else if (currentBranch.children.length < 4) {
        currentBranch.children.push(short);
      }
    }
  }

  if (branches.length === 0) {
    const sentences = String(markdown || '')
      .replace(/[#*`]/g, '')
      .split(/[.!?]\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 10)
      .slice(0, 5);
    sentences.forEach((s) => branches.push({ label: s.slice(0, 38), children: [] }));
  }

  return {
    root: rootLabel,
    branches: branches.slice(0, 6),
  };
}

export default function MindMapModal({ data, onClose, onAskNode }) {
  const [zoom, setZoom] = useState(1);
  if (!data) return null;

  const branches = data.branches || [];
  const W = 860;
  const H = 520;
  const cx = W / 2;
  const cy = H / 2;
  const radiusX = 250;
  const radiusY = 175;

  return (
    <div className="mindmap-backdrop" onClick={onClose}>
      <div className="mindmap-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mindmap-head">
          <div>
            <h3 className="mindmap-title">Peta Konsep Interaktif</h3>
            <p className="mindmap-sub">Klik cabang mana saja untuk langsung minta penjelasan detail ke NORTH.</p>
          </div>
          <div className="mindmap-tools">
            <button type="button" className="icon-btn-ghost" onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.15).toFixed(2)))} title="Perkecil">
              <ZoomOut size={15} />
            </button>
            <span className="mindmap-zoom-val">{Math.round(zoom * 100)}%</span>
            <button type="button" className="icon-btn-ghost" onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.15).toFixed(2)))} title="Perbesar">
              <ZoomIn size={15} />
            </button>
            <button type="button" className="icon-btn-ghost" onClick={onClose} title="Tutup">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="mindmap-canvas-wrap">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="mindmap-svg"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
          >
            {branches.map((br, i) => {
              const angle = (i / Math.max(1, branches.length)) * Math.PI * 2 - Math.PI / 2;
              const bx = cx + Math.cos(angle) * radiusX;
              const by = cy + Math.sin(angle) * radiusY;
              const ctrlX = cx + Math.cos(angle) * (radiusX * 0.5);
              const ctrlY = cy + Math.sin(angle) * (radiusY * 0.5);

              return (
                <g key={i}>
                  <path
                    d={`M ${cx} ${cy} Q ${ctrlX} ${ctrlY}, ${bx} ${by}`}
                    fill="none"
                    className="mm-edge"
                    strokeWidth="2"
                  />
                  {(br.children || []).map((child, j) => {
                    const spread = (j - ((br.children.length - 1) / 2)) * 0.26;
                    const cAngle = angle + spread;
                    const chx = bx + Math.cos(cAngle) * 118;
                    const chy = by + Math.sin(cAngle) * 68;
                    return (
                      <g key={j}>
                        <line x1={bx} y1={by} x2={chx} y2={chy} className="mm-sub-edge" strokeWidth="1.4" />
                        <g
                          className="mm-node mm-child-node"
                          transform={`translate(${chx}, ${chy})`}
                          onClick={() => onAskNode?.(child)}
                        >
                          <rect x="-74" y="-15" width="148" height="30" rx="15" />
                          <text textAnchor="middle" dy="4" fontSize="11">
                            {child.length > 22 ? `${child.slice(0, 21)}…` : child}
                          </text>
                        </g>
                      </g>
                    );
                  })}

                  <g
                    className="mm-node mm-branch-node"
                    transform={`translate(${bx}, ${by})`}
                    onClick={() => onAskNode?.(br.label)}
                  >
                    <rect x="-86" y="-20" width="172" height="40" rx="20" />
                    <text textAnchor="middle" dy="4" fontSize="12" fontWeight="600">
                      {br.label.length > 24 ? `${br.label.slice(0, 23)}…` : br.label}
                    </text>
                  </g>
                </g>
              );
            })}

            <g className="mm-node mm-root-node" transform={`translate(${cx}, ${cy})`}>
              <rect x="-98" y="-26" width="196" height="52" rx="26" />
              <text textAnchor="middle" dy="5" fontSize="13.5" fontWeight="700">
                {data.root.length > 24 ? `${data.root.slice(0, 23)}…` : data.root}
              </text>
            </g>
          </svg>
        </div>

        <div className="mindmap-foot">
          <MessageSquare size={13} />
          <span>Tip: Klik node mana saja untuk langsung menanyakan penjelasan lanjutannya di chat aktif.</span>
        </div>
      </div>
    </div>
  );
}
