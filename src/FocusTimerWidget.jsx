import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Timer, Play, Pause, RotateCcw, Bell, BellOff, X } from 'lucide-react';

const PRESETS = [
  { id: 'focus25', label: '25 mnt', full: 'Fokus 25m', mins: 25 },
  { id: 'deep45', label: '45 mnt', full: 'Mendalam 45m', mins: 45 },
  { id: 'break5', label: '5 mnt', full: 'Istirahat 5m', mins: 5 },
];

/**
 * Clean, warm 2-note soft marimba/bell chime (C5 -> G5) using Web Audio API.
 * Reliable across Windows WebView2 and macOS WKWebView with zero harsh buzz or external MP3s.
 */
function playGentleChime(sharedCtxRef) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    let ctx = sharedCtxRef?.current;
    if (!ctx || ctx.state === 'closed') {
      ctx = new AudioCtx();
      if (sharedCtxRef) sharedCtxRef.current = ctx;
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime + 0.02;
    const notes = [
      { freq: 523.25, start: 0, dur: 0.75, vol: 0.16 }, // C5
      { freq: 783.99, start: 0.22, dur: 1.05, vol: 0.14 }, // G5
    ];

    notes.forEach(({ freq, start, dur, vol }) => {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const overtoneGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);

      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, now + start);

      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(vol, now + start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);

      overtoneGain.gain.setValueAtTime(0.0001, now + start);
      overtoneGain.gain.exponentialRampToValueAtTime(vol * 0.22, now + start + 0.02);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur * 0.6);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + start);
      overtone.start(now + start);
      osc.stop(now + start + dur + 0.05);
      overtone.stop(now + start + dur + 0.05);
    });
  } catch {
    // Ignore audio errors if device audio is muted/unavailable
  }
}

export default function FocusTimerWidget({ onLogMinutes, showToast, collapsed = false }) {
  const [open, setOpen] = useState(false);
  const [presetId, setPresetId] = useState('focus25');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [chimeEnabled, setChimeEnabled] = useState(true);
  const [popPos, setPopPos] = useState({ left: 82, top: 180 });

  const audioCtxRef = useRef(null);
  const loggedSecRef = useRef(0);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const chimeRef = useRef(chimeEnabled);
  chimeRef.current = chimeEnabled;

  // Position portal safely inside viewport so it is NEVER clipped at the top or bottom
  function updatePopoverPosition() {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popH = 264;
    const popW = 264;
    const left = Math.min(window.innerWidth - popW - 14, rect.right + 12);
    const idealTop = rect.top - 40;
    const clampedTop = Math.max(16, Math.min(window.innerHeight - popH - 16, idealTop));
    setPopPos({ left: Math.max(12, left), top: clampedTop });
  }

  useEffect(() => {
    if (!open) return;
    updatePopoverPosition();
    const onResize = () => updatePopoverPosition();
    const onDocClick = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        popoverRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Countdown & real study-minute logging
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (presetId !== 'break5') {
          loggedSecRef.current += 1;
          if (loggedSecRef.current >= 60) {
            loggedSecRef.current = 0;
            onLogMinutes?.(1);
          }
        }
        if (prev <= 1) {
          setRunning(false);
          if (chimeRef.current) {
            playGentleChime(audioCtxRef);
          }
          showToast?.(
            presetId === 'break5'
              ? 'Waktu istirahat selesai — siap lanjut belajar!'
              : 'Sesi fokus selesai! Menit belajarmu tercatat di Progres.'
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, presetId, onLogMinutes, showToast]);

  // Clean up audio context on unmount
  useEffect(() => {
    return () => {
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const activePreset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
  const totalSecs = activePreset.mins * 60;
  const progressRatio = totalSecs > 0 ? Math.max(0, Math.min(1, 1 - secondsLeft / totalSecs)) : 0;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  function unlockAudio() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    } catch {
      // ignore
    }
  }

  function selectPreset(p) {
    setPresetId(p.id);
    setSecondsLeft(p.mins * 60);
    setRunning(false);
    loggedSecRef.current = 0;
  }

  function handleToggleRun() {
    unlockAudio();
    if (secondsLeft === 0) {
      setSecondsLeft(activePreset.mins * 60);
    }
    setRunning((r) => !r);
  }

  const popoverNode = open && typeof document !== 'undefined'
    ? createPortal(
        <div
          ref={popoverRef}
          className="focus-glass-popover anim-panel-playful"
          style={{ left: `${popPos.left}px`, top: `${popPos.top}px` }}
          role="dialog"
          aria-label="Timer Fokus Belajar"
        >
          <div className="focus-pop-head">
            <span className="focus-pop-title">Timer Fokus</span>
            <button
              type="button"
              className="focus-close-btn"
              onClick={() => setOpen(false)}
              aria-label="Tutup timer"
            >
              <X size={14} />
            </button>
          </div>

          <div className="focus-clock-wrap">
            <div className="focus-clock">{mins}:{secs}</div>
            <div className="focus-progress-track">
              <div
                className="focus-progress-fill"
                style={{ width: `${Math.round(progressRatio * 100)}%` }}
              />
            </div>
          </div>

          <div className="focus-preset-row">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`focus-preset-btn ${presetId === p.id ? 'active' : ''}`}
                onClick={() => selectPreset(p)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="focus-controls">
            <button
              type="button"
              className="focus-main-btn"
              onClick={handleToggleRun}
            >
              {running ? <Pause size={14} /> : <Play size={14} />}
              <span>{running ? 'Jeda' : 'Mulai Fokus'}</span>
            </button>
            <button
              type="button"
              className="focus-reset-btn"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(activePreset.mins * 60);
                loggedSecRef.current = 0;
              }}
              title="Reset timer"
            >
              <RotateCcw size={14} />
            </button>
          </div>

          <div className="focus-chime-row">
            <button
              type="button"
              className={`focus-chime-toggle ${chimeEnabled ? 'active' : ''}`}
              onClick={() => {
                const next = !chimeEnabled;
                setChimeEnabled(next);
                if (next) playGentleChime(audioCtxRef);
              }}
            >
              {chimeEnabled ? <Bell size={13} /> : <BellOff size={13} />}
              <span>{chimeEnabled ? 'Bel selesai aktif' : 'Bel selesai senyap'}</span>
            </button>
            {chimeEnabled && (
              <button
                type="button"
                className="focus-chime-test"
                onClick={() => playGentleChime(audioCtxRef)}
                title="Dengarkan bunyi bel selesai"
              >
                Tes
              </button>
            )}
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <div className="focus-timer-wrap">
      <button
        ref={triggerRef}
        type="button"
        className={`sidebar-nav-item focus-sidebar-btn ${running ? 'active' : ''}`}
        onClick={() => setOpen((o) => !o)}
        title="Timer Fokus Belajar"
      >
        <Timer size={17} />
        {!collapsed && <span>{running ? `Fokus · ${mins}:${secs}` : 'Timer Fokus'}</span>}
      </button>
      {popoverNode}
    </div>
  );
}
