import React from 'react';

/**
 * Crisp faceted snow-capped mountain progress visualization modeled directly after
 * the NORTH Progres Belajar design. Transparent background blends cleanly onto the
 * frosted-glass progress card, and all labels stay legible without colliding.
 */
export default function MountainProgress({ topic }) {
  const pct = Math.max(5, Math.min(100, Number(topic?.percent ?? 68)));
  const baseLabel = topic?.baseLabel || 'Dasar AI';
  const midLabel = topic?.midLabel || 'Konsep Fundamental';
  const peakLabel = topic?.peak || 'Machine Learning';

  // Route control points from Base Camp (106, 266) -> Mid (268, 211) -> Summit (484, 52)
  const p0 = { x: 106, y: 266 };
  const p1 = { x: 268, y: 211 };
  const p2 = { x: 362, y: 173 }; // ~68% anchor
  const summit = { x: 484, y: 52 };

  // Compute current point smoothly along the climbing ridge based on pct (0..100)
  function pointAt(percent) {
    const t = percent / 100;
    if (t <= 0.42) {
      const k = t / 0.42;
      return {
        x: p0.x + (p1.x - p0.x) * k,
        y: p0.y + (p1.y - p0.y) * k,
      };
    }
    if (t <= 0.68) {
      const k = (t - 0.42) / 0.26;
      return {
        x: p1.x + (p2.x - p1.x) * k,
        y: p1.y + (p2.y - p1.y) * k,
      };
    }
    const k = (t - 0.68) / 0.32;
    // Slight ridge curve matching the dashed ascent
    const cx = 428;
    const cy = 126;
    const inv = 1 - k;
    return {
      x: inv * inv * p2.x + 2 * inv * k * cx + k * k * summit.x,
      y: inv * inv * p2.y + 2 * inv * k * cy + k * k * summit.y,
    };
  }

  const cur = pointAt(pct);
  const reachedMid = pct >= 42;
  const reachedSummit = pct >= 100;

  // Solid completed path
  const solidPath = reachedMid
    ? `M ${p0.x} ${p0.y} L ${p1.x} ${p1.y} L ${cur.x.toFixed(1)} ${cur.y.toFixed(1)}`
    : `M ${p0.x} ${p0.y} L ${cur.x.toFixed(1)} ${cur.y.toFixed(1)}`;

  // Remaining dashed path winding gently up the ridge to summit
  const dashedPath = reachedSummit
    ? ''
    : `M ${cur.x.toFixed(1)} ${cur.y.toFixed(1)} C ${(cur.x + 28).toFixed(1)} ${(cur.y - 38).toFixed(1)}, ${(summit.x - 42).toFixed(1)} ${(summit.y + 70).toFixed(1)}, ${(summit.x - 36).toFixed(1)} ${(summit.y + 42).toFixed(1)} C ${(summit.x - 28).toFixed(1)} ${(summit.y + 16).toFixed(1)}, ${(summit.x - 10).toFixed(1)} ${(summit.y + 8).toFixed(1)}, ${summit.x} ${summit.y}`;

  // Place "Kamu di sini" cleanly to the right (or left if very near right edge)
  const labelOnLeft = cur.x > 460;
  const curLabelX = labelOnLeft ? cur.x - 16 : cur.x + 18;
  const curLabelAnchor = labelOnLeft ? 'end' : 'start';

  return (
    <div className="mountain-wrap" aria-label={`Progres pendakian ${topic?.name || ''}: ${pct}%`}>
      <svg
        viewBox="0 0 840 310"
        className="mountain-svg"
        role="img"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id="mSnowLight" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#dce8f5" stopOpacity="0.92" />
          </linearGradient>
          <linearGradient id="mShadowMid" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#9db8d4" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#7f9fc2" stopOpacity="0.82" />
          </linearGradient>
          <linearGradient id="mShadowDeep" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7796b8" stopOpacity="0.86" />
            <stop offset="100%" stopColor="#9ab6d4" stopOpacity="0.72" />
          </linearGradient>
          <linearGradient id="mFarLeft" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#cde0f2" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#e4effa" stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id="mBaseSnow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f8fbff" stopOpacity="0.97" />
            <stop offset="100%" stopColor="#eef5fc" stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {/* Distant far-left and far-right mountain silhouettes */}
        <polygon points="10,275 110,192 175,230 225,160 285,205 330,152 380,260 10,285" fill="url(#mFarLeft)" />
        <polygon points="560,260 668,148 730,208 776,174 832,248 832,290 560,290" fill="url(#mFarLeft)" />

        {/* Left subsidiary faceted peak */}
        <polygon points="105,270 218,158 258,255" fill="#e8f1fa" opacity="0.92" />
        <polygon points="218,158 278,205 258,255" fill="#b4cce4" opacity="0.82" />
        <polygon points="175,265 268,180 322,258" fill="#dbe9f7" opacity="0.9" />

        {/* Main central summit - sunlit left snow face */}
        <polygon points="296,262 484,52 444,172 390,268" fill="url(#mSnowLight)" />
        {/* Main central summit - sculpted inner highlight ridges */}
        <polygon points="484,52 430,136 458,158 492,118" fill="#eaf3fc" opacity="0.95" />
        <polygon points="362,173 430,136 444,172 390,268 320,268" fill="#cfe1f2" opacity="0.88" />

        {/* Main central summit - right shaded blue-gray facets */}
        <polygon points="484,52 572,154 532,268 444,172" fill="url(#mShadowMid)" />
        <polygon points="484,52 528,118 492,162 458,158" fill="#89a8c9" opacity="0.92" />
        <polygon points="528,118 625,212 586,274 492,162" fill="url(#mShadowDeep)" />
        <polygon points="572,154 676,266 586,274 532,202" fill="#a7c1dc" opacity="0.85" />

        {/* Right secondary faceted peak */}
        <polygon points="594,258 672,148 708,266" fill="#e5f0fa" opacity="0.92" />
        <polygon points="672,148 760,256 708,266" fill="#9fb9d4" opacity="0.82" />
        <polygon points="738,266 782,206 832,262" fill="#d9e8f6" opacity="0.82" />

        {/* Foreground lower snow ridge & smooth white base strip */}
        <path
          d="M 10,278 Q 140,248 286,266 T 572,276 T 832,254 L 832,306 L 10,306 Z"
          fill="url(#mBaseSnow)"
        />
        <path
          d="M 10,292 Q 210,266 420,282 T 832,274 L 832,306 L 10,306 Z"
          fill="#ffffff"
          opacity="0.92"
        />

        {/* Climbing route: solid completed segment */}
        <path
          d={solidPath}
          fill="none"
          stroke="#111827"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Climbing route: dashed upcoming ridge segment */}
        {dashedPath && (
          <path
            d={dashedPath}
            fill="none"
            stroke="#334155"
            strokeWidth="2.2"
            strokeDasharray="6 6"
            strokeLinecap="round"
          />
        )}

        {/* Summit flag */}
        <g transform={`translate(${summit.x}, ${summit.y})`}>
          <line x1="0" y1="0" x2="0" y2="-30" stroke="#111827" strokeWidth="2.4" strokeLinecap="round" />
          <polygon points="0,-30 22,-22 0,-14" fill="#1e293b" />
        </g>

        {/* Base Camp node */}
        <circle cx={p0.x} cy={p0.y} r="6.5" fill="#0f172a" />

        {/* Midpoint node */}
        <circle
          cx={p1.x}
          cy={p1.y}
          r="6.5"
          fill={reachedMid ? '#0f172a' : '#ffffff'}
          stroke="#0f172a"
          strokeWidth="2.4"
        />

        {/* Current user position node ("Kamu di sini") with crisp white ring */}
        <circle cx={cur.x} cy={cur.y} r="10.5" fill="#ffffff" opacity="0.95" />
        <circle cx={cur.x} cy={cur.y} r="6.8" fill="#0f172a" />

        {/* Labels with subtle light stroke halo so they are ALWAYS crystal clear and never covered */}
        <text
          x={p0.x + 15}
          y={p0.y + 16}
          className="m-label"
          textAnchor="start"
        >
          {`Base Camp · ${baseLabel} ✓`}
        </text>

        <text
          x={p1.x + 16}
          y={p1.y + 18}
          className="m-label"
          textAnchor="start"
        >
          {`${midLabel}${reachedMid ? ' ✓' : ''}`}
        </text>

        <text
          x={curLabelX}
          y={cur.y + 5}
          className="m-label m-label-current"
          textAnchor={curLabelAnchor}
        >
          {`Kamu di sini · ${pct}%`}
        </text>

        <text
          x={summit.x + 30}
          y={summit.y - 16}
          className="m-label m-label-peak"
          textAnchor="start"
        >
          {`Puncak: ${peakLabel}`}
        </text>
      </svg>
    </div>
  );
}
