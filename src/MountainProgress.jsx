import React from 'react';
import { t } from './i18n.js';

/**
 * Exact sculpted mountain illustration (/mountain-clean.png) extracted directly from
 * the user's Progres Belajar reference design, overlaid with an animated SVG climbing
 * route, pulsing "Kamu di sini" beacon, and waving summit flag.
 */
export default function MountainProgress({ topic, lang = 'id' }) {
  const pct = Math.max(0, Math.min(100, Number(topic?.percent ?? 0)));
  const topicName = topic?.name || '';
  const baseLabel = topic?.baseLabel || (topicName ? `Dasar ${topicName}` : t(lang, 'baseCampWord'));
  const midLabel = topic?.midLabel || t(lang, 'fundamentalFallback');
  const peakLabel = topic?.peak || (topicName ? `${topicName} Lanjut` : t(lang, 'learningTopics'));

  // Coordinates calibrated precisely to /mountain-clean.png (aspect 1548x588 -> viewBox 840x320)
  const p0 = { x: 108, y: 274 }; // Base Camp on left snow slope
  const p1 = { x: 278, y: 214 }; // Midpoint on ridge
  const p2 = { x: 374, y: 176 }; // ~68% point
  const summit = { x: 462, y: 46 }; // Exact snow peak apex of mountain-clean.png

  function pointAt(percent) {
    const ratio = percent / 100;
    if (ratio <= 0.42) {
      const k = ratio / 0.42;
      return {
        x: p0.x + (p1.x - p0.x) * k,
        y: p0.y + (p1.y - p0.y) * k,
      };
    }
    if (ratio <= 0.68) {
      const k = (ratio - 0.42) / 0.26;
      return {
        x: p1.x + (p2.x - p1.x) * k,
        y: p1.y + (p2.y - p1.y) * k,
      };
    }
    const k = (ratio - 0.68) / 0.32;
    const cx = 424;
    const cy = 122;
    const inv = 1 - k;
    return {
      x: inv * inv * p2.x + 2 * inv * k * cx + k * k * summit.x,
      y: inv * inv * p2.y + 2 * inv * k * cy + k * k * summit.y,
    };
  }

  const cur = pointAt(pct);
  const reachedMid = pct >= 42;
  const reachedSummit = pct >= 100;

  const solidPath =
    pct <= 0
      ? ''
      : reachedMid
        ? `M ${p0.x} ${p0.y} L ${p1.x} ${p1.y} L ${cur.x.toFixed(1)} ${cur.y.toFixed(1)}`
        : `M ${p0.x} ${p0.y} L ${cur.x.toFixed(1)} ${cur.y.toFixed(1)}`;

  const dashedPath = reachedSummit
    ? ''
    : pct < 42
      ? `M ${cur.x.toFixed(1)} ${cur.y.toFixed(1)} L ${p1.x} ${p1.y} L ${p2.x} ${p2.y} C 402 142, 428 118, 434 92 C 440 70, 452 56, ${summit.x} ${summit.y}`
      : `M ${cur.x.toFixed(1)} ${cur.y.toFixed(1)} C ${(cur.x + 26).toFixed(1)} ${(cur.y - 34).toFixed(1)}, ${(summit.x - 36).toFixed(1)} ${(summit.y + 68).toFixed(1)}, ${(summit.x - 28).toFixed(1)} ${(summit.y + 40).toFixed(1)} C ${(summit.x - 20).toFixed(1)} ${(summit.y + 16).toFixed(1)}, ${(summit.x - 8).toFixed(1)} ${(summit.y + 8).toFixed(1)}, ${summit.x} ${summit.y}`;

  const curLabelX = cur.x > 440 ? cur.x - 16 : cur.x + 18;
  const curLabelAnchor = cur.x > 440 ? 'end' : 'start';
  // If at 0%, shift "Kamu di sini" slightly above Base Camp so the two labels NEVER overlap!
  const curLabelY = pct < 10 ? cur.y - 14 : cur.y + 5;

  return (
    <div className="mountain-stage anim-mountain-reveal">
      <img
        src="/mountain-clean.png"
        alt=""
        className="mountain-artwork"
        draggable="false"
      />

      <svg
        viewBox="0 0 840 320"
        className="mountain-overlay-svg"
        role="img"
        aria-label={`${t(lang, 'youAreHere')}: ${pct}%`}
      >
        {/* Solid completed climbing line with draw-in animation */}
        {solidPath && (
          <path
            d={solidPath}
            fill="none"
            stroke="#0f172a"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="mountain-path-draw"
          />
        )}

        {/* Dashed upcoming ridge path with gentle dash flow */}
        {dashedPath && (
          <path
            d={dashedPath}
            fill="none"
            stroke="#334155"
            strokeWidth="2.2"
            strokeDasharray="6 6"
            strokeLinecap="round"
            className="mountain-dash-flow"
          />
        )}

        {/* Summit flag with gentle wind wave */}
        <g transform={`translate(${summit.x}, ${summit.y})`} className="mountain-flag-group">
          <line x1="0" y1="0" x2="0" y2="-30" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
          <polygon points="0,-30 22,-22 0,-14" fill="#1e293b" className="mountain-flag-cloth" />
        </g>

        {/* Base Camp node */}
        <circle cx={p0.x} cy={p0.y} r="6.5" fill="#0f172a" />

        {/* Midpoint node */}
        <circle
          cx={p1.x}
          cy={p1.y}
          r="6.2"
          fill={reachedMid ? '#0f172a' : '#ffffff'}
          stroke="#0f172a"
          strokeWidth="2.4"
        />

        {/* Animated pulsing beacon ring on current user position */}
        <circle cx={cur.x} cy={cur.y} r="13" fill="rgba(15, 23, 42, 0.16)" className="mountain-beacon-pulse" />
        <circle cx={cur.x} cy={cur.y} r="10.2" fill="#ffffff" opacity="0.96" />
        <circle cx={cur.x} cy={cur.y} r="6.6" fill="#0f172a" />

        {/* Non-overlapping labels */}
        <text x={p0.x + 15} y={p0.y + 17} className="m-label" textAnchor="start">
          {`${t(lang, 'baseCampWord')} · ${baseLabel}${pct > 0 ? ' ✓' : ''}`}
        </text>

        <text x={p1.x + 16} y={p1.y + 18} className="m-label" textAnchor="start">
          {`${midLabel}${reachedMid ? ' ✓' : ''}`}
        </text>

        <text x={curLabelX} y={curLabelY} className="m-label m-label-current" textAnchor={curLabelAnchor}>
          {`${t(lang, 'youAreHere')} · ${pct}%`}
        </text>

        <text x={summit.x + 30} y={summit.y - 16} className="m-label m-label-peak" textAnchor="start">
          {`${t(lang, 'peak')}: ${peakLabel}`}
        </text>
      </svg>
    </div>
  );
}
