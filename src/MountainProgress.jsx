import React, { useMemo } from 'react';
import { t } from './i18n.js';

/**
 * Dynamic Alpine Mountain Progress for NORTH v0.7.0:
 * - Adapts sky & atmosphere to local time of day (Pagi, Siang, Senja, Malam Berbintang)
 * - Syncs 100% cleanly with Dark Mode (zero light-mode remnants)
 * - Renders camp tents & streak flags along the climbing path
 */
export default function MountainProgress({ topic, lang = 'id', isDark = false, streakDays = 0 }) {
  const pct = Math.max(0, Math.min(100, Number(topic?.percent ?? 0)));
  const topicName = topic?.name || '';
  const baseLabel = topic?.baseLabel || (topicName ? `Dasar ${topicName}` : t(lang, 'baseCampWord'));
  const midLabel = topic?.midLabel || t(lang, 'fundamentalFallback');
  const peakLabel = topic?.peak || (topicName ? `${topicName} Lanjut` : t(lang, 'learningTopics'));

  const timeTheme = useMemo(() => {
    const hour = new Date().getHours();
    if (isDark || hour >= 19 || hour < 5) {
      return {
        key: 'night',
        label: 'Malam Berbintang',
        skyTop: '#070d1f',
        skyMid: '#0f1c3a',
        skyBot: '#1b2f52',
        backPeak: '#162442',
        mainPeak: '#1f3358',
        snowCap: '#dbeafe',
        ridgeShadow: '#0f1a33',
        pathSolid: '#93c5fd',
        pathDash: 'rgba(186, 214, 255, 0.45)',
        flagColor: '#38bdf8',
        poleColor: '#e2e8f0',
        nodeFill: '#38bdf8',
        nodeRing: '#0f172a',
        showStars: true,
        celestial: 'moon',
      };
    }
    if (hour >= 5 && hour < 10) {
      return {
        key: 'morning',
        label: 'Pagi Cerah',
        skyTop: '#7dd3fc',
        skyMid: '#bae6fd',
        skyBot: '#fef3c7',
        backPeak: '#94a3b8',
        mainPeak: '#475569',
        snowCap: '#ffffff',
        ridgeShadow: '#334155',
        pathSolid: '#0f172a',
        pathDash: 'rgba(15, 23, 42, 0.42)',
        flagColor: '#0284c7',
        poleColor: '#0f172a',
        nodeFill: '#0f172a',
        nodeRing: '#ffffff',
        showStars: false,
        celestial: 'sun',
      };
    }
    if (hour >= 16 && hour < 19) {
      return {
        key: 'sunset',
        label: 'Senja Hangat',
        skyTop: '#3b4a8c',
        skyMid: '#c08497',
        skyBot: '#fed7aa',
        backPeak: '#5b5276',
        mainPeak: '#3b3556',
        snowCap: '#fff7ed',
        ridgeShadow: '#26203d',
        pathSolid: '#ffffff',
        pathDash: 'rgba(255, 247, 237, 0.55)',
        flagColor: '#fb923c',
        poleColor: '#fff7ed',
        nodeFill: '#fb923c',
        nodeRing: '#26203d',
        showStars: false,
        celestial: 'sunset',
      };
    }
    return {
      key: 'day',
      label: 'Siang Cerah',
      skyTop: '#60a5fa',
      skyMid: '#bae6fd',
      skyBot: '#f0f9ff',
      backPeak: '#94a3b8',
      mainPeak: '#475569',
      snowCap: '#ffffff',
      ridgeShadow: '#334155',
      pathSolid: '#0f172a',
      pathDash: 'rgba(15, 23, 42, 0.42)',
      flagColor: '#1e293b',
      poleColor: '#0f172a',
      nodeFill: '#0f172a',
      nodeRing: '#ffffff',
      showStars: false,
      celestial: 'sun',
    };
  }, [isDark]);

  const p0 = { x: 112, y: 268 };
  const p1 = { x: 282, y: 206 };
  const p2 = { x: 378, y: 168 };
  const summit = { x: 468, y: 54 };

  function pointAt(percent) {
    const ratio = percent / 100;
    if (ratio <= 0.42) {
      const k = ratio / 0.42;
      return { x: p0.x + (p1.x - p0.x) * k, y: p0.y + (p1.y - p0.y) * k };
    }
    if (ratio <= 0.68) {
      const k = (ratio - 0.42) / 0.26;
      return { x: p1.x + (p2.x - p1.x) * k, y: p1.y + (p2.y - p1.y) * k };
    }
    const k = (ratio - 0.68) / 0.32;
    const cx = 428;
    const cy = 118;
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
      ? `M ${cur.x.toFixed(1)} ${cur.y.toFixed(1)} L ${p1.x} ${p1.y} L ${p2.x} ${p2.y} Q 428 118, ${summit.x} ${summit.y}`
      : `M ${cur.x.toFixed(1)} ${cur.y.toFixed(1)} Q 428 118, ${summit.x} ${summit.y}`;

  const curLabelX = cur.x > 440 ? cur.x - 16 : cur.x + 18;
  const curLabelAnchor = cur.x > 440 ? 'end' : 'start';
  const curLabelY = pct < 10 ? cur.y - 16 : cur.y + 5;
  const labelClass = timeTheme.key === 'night' || timeTheme.key === 'sunset' ? 'm-label m-label-dark' : 'm-label';

  const stars = [
    [90, 42, 1.4], [164, 28, 1.1], [238, 56, 1.5], [312, 34, 1.2], [588, 38, 1.5],
    [662, 62, 1.1], [742, 44, 1.6], [790, 86, 1.2], [130, 88, 1.0], [620, 92, 1.3],
  ];

  return (
    <div className={`mountain-stage mountain-theme-${timeTheme.key} anim-mountain-reveal`}>
      <div className="mountain-atmo-badge">{timeTheme.label}</div>
      <svg
        viewBox="0 0 840 320"
        className="mountain-overlay-svg"
        role="img"
        aria-label={`${t(lang, 'youAreHere')}: ${pct}%`}
      >
        <defs>
          <linearGradient id="northSkyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={timeTheme.skyTop} />
            <stop offset="56%" stopColor={timeTheme.skyMid} />
            <stop offset="100%" stopColor={timeTheme.skyBot} />
          </linearGradient>
        </defs>

        {/* Atmospheric Sky */}
        <rect x="0" y="0" width="840" height="320" fill="url(#northSkyGrad)" />

        {/* Stars or Sun/Moon */}
        {timeTheme.showStars &&
          stars.map(([sx, sy, sr], idx) => (
            <circle key={idx} cx={sx} cy={sy} r={sr} fill="#f8fafc" opacity="0.82" className="mountain-star" style={{ animationDelay: `${idx * 0.35}s` }} />
          ))}

        {timeTheme.celestial === 'moon' && (
          <g transform="translate(730, 58)">
            <circle cx="0" cy="0" r="16" fill="#fef9c3" opacity="0.92" />
            <circle cx="6" cy="-4" r="13" fill={timeTheme.skyTop} />
          </g>
        )}

        {timeTheme.celestial === 'sun' && (
          <circle cx="726" cy="64" r="22" fill="#fef08a" opacity="0.85" />
        )}

        {timeTheme.celestial === 'sunset' && (
          <circle cx="716" cy="120" r="28" fill="#fde68a" opacity="0.72" />
        )}

        {/* Distant mountain range */}
        <polygon points="0,320 0,224 148,154 294,218 442,138 618,176 742,126 840,192 840,320" fill={timeTheme.backPeak} opacity="0.58" />

        {/* Main sculpted alpine mountain */}
        <polygon points="0,320 108,268 282,206 378,168 468,54 584,186 718,246 840,286 840,320" fill={timeTheme.mainPeak} />
        <polygon points="468,54 522,196 426,320 840,320 840,286 718,246 584,186" fill={timeTheme.ridgeShadow} opacity="0.55" />

        {/* Snow cap */}
        <polygon points="468,54 426,112 452,102 470,120 492,100 518,116" fill={timeTheme.snowCap} opacity="0.95" />

        {/* Camp tent at Base Camp */}
        <g transform={`translate(${p0.x - 24}, ${p0.y - 2})`}>
          <polygon points="0,0 10,-14 20,0" fill={timeTheme.flagColor} opacity="0.92" />
          <polygon points="8,0 10,-8 13,0" fill={timeTheme.nodeRing} opacity="0.85" />
        </g>

        {/* Streak mini-flags along early trail when user has active streak */}
        {streakDays >= 2 && (
          <g transform={`translate(${p0.x + 56}, ${p0.y - 22})`}>
            <line x1="0" y1="0" x2="0" y2="-14" stroke={timeTheme.poleColor} strokeWidth="1.6" />
            <polygon points="0,-14 10,-10 0,-6" fill="#22c55e" />
          </g>
        )}

        {/* Solid completed climbing line */}
        {solidPath && (
          <path
            d={solidPath}
            fill="none"
            stroke={timeTheme.pathSolid}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="mountain-path-draw"
          />
        )}

        {/* Dashed upcoming ridge path */}
        {dashedPath && (
          <path
            d={dashedPath}
            fill="none"
            stroke={timeTheme.pathDash}
            strokeWidth="2.2"
            strokeDasharray="6 6"
            strokeLinecap="round"
            className="mountain-dash-flow"
          />
        )}

        {/* Summit flag */}
        <g transform={`translate(${summit.x}, ${summit.y})`} className="mountain-flag-group">
          <line x1="0" y1="0" x2="0" y2="-30" stroke={timeTheme.poleColor} strokeWidth="2.5" strokeLinecap="round" />
          <polygon points="0,-30 22,-22 0,-14" fill={timeTheme.flagColor} className="mountain-flag-cloth" />
        </g>

        {/* Base & Midpoint nodes */}
        <circle cx={p0.x} cy={p0.y} r="6.2" fill={timeTheme.nodeFill} />
        <circle
          cx={p1.x}
          cy={p1.y}
          r="6"
          fill={reachedMid ? timeTheme.nodeFill : timeTheme.nodeRing}
          stroke={timeTheme.nodeFill}
          strokeWidth="2.4"
        />

        {/* Animated pulsing beacon ring on current user position */}
        <circle cx={cur.x} cy={cur.y} r="13" fill={timeTheme.flagColor} opacity="0.24" className="mountain-beacon-pulse" />
        <circle cx={cur.x} cy={cur.y} r="9.8" fill={timeTheme.nodeRing} opacity="0.96" />
        <circle cx={cur.x} cy={cur.y} r="6.2" fill={timeTheme.nodeFill} />

        {/* Non-overlapping labels */}
        <text x={p0.x + 15} y={p0.y + 18} className={labelClass} textAnchor="start">
          {`${t(lang, 'baseCampWord')} · ${baseLabel}${pct > 0 ? ' ✓' : ''}`}
        </text>
        <text x={p1.x + 16} y={p1.y + 18} className={labelClass} textAnchor="start">
          {`${midLabel}${reachedMid ? ' ✓' : ''}`}
        </text>
        <text x={curLabelX} y={curLabelY} className={`${labelClass} m-label-current`} textAnchor={curLabelAnchor}>
          {`${t(lang, 'youAreHere')} · ${pct}%`}
        </text>
        <text x={summit.x + 30} y={summit.y - 14} className={`${labelClass} m-label-peak`} textAnchor="start">
          {`${t(lang, 'peak')}: ${peakLabel}`}
        </text>
      </svg>
    </div>
  );
}
