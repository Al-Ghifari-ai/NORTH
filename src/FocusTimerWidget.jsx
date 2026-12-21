import React, { useState, useEffect, useRef } from 'react';
import { Timer, Play, Pause, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';

const PRESETS = [
  { id: 'focus25', label: 'Fokus 25m', mins: 25 },
  { id: 'deep45', label: 'Mendalam 45m', mins: 45 },
  { id: 'break5', label: 'Istirahat 5m', mins: 5 },
];

const SOUNDS = [
  { id: 'none', label: 'Senyap' },
  { id: 'rain', label: 'Hujan Lembut' },
  { id: 'wind', label: 'Angin Gunung' },
  { id: 'brown', label: 'Fokus Hangat' },
];

export default function FocusTimerWidget({ onLogMinutes, showToast, collapsed = false }) {
  const [open, setOpen] = useState(false);
  const [presetId, setPresetId] = useState('focus25');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [soundId, setSoundId] = useState('none');
  const [volume, setVolume] = useState(0.22);

  const audioCtxRef = useRef(null);
  const gainNodeRef = useRef(null);
  const sourceNodeRef = useRef(null);
  const loggedSecRef = useRef(0);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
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
          showToast?.(
            presetId === 'break5'
              ? 'Waktu istirahat selesai — siap lanjut belajar!'
              : 'Sesi fokus selesai! Menit belajarmu sudah tercatat di Progres.'
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, presetId, onLogMinutes, showToast]);

  // Pure offline Web Audio API synthesized ambient soundscape (zero MP3 bloat)
  useEffect(() => {
    function stopAudio() {
      try {
        sourceNodeRef.current?.stop();
      } catch {
        // ignore
      }
      sourceNodeRef.current = null;
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      gainNodeRef.current = null;
    }

    if (soundId === 'none' || !running) {
      stopAudio();
      return stopAudio;
    }

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return stopAudio;
      const ctx = new AudioCtx();
      const bufferSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);

      let lastOut = 0;
      for (let i = 0; i < bufferSize; i += 1) {
        const white = Math.random() * 2 - 1;
        if (soundId === 'brown') {
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 2.8;
        } else if (soundId === 'wind') {
          data[i] = (lastOut + 0.04 * white) / 1.04;
          lastOut = data[i];
          data[i] *= 1.8 * (0.65 + 0.35 * Math.sin((i / bufferSize) * Math.PI * 2));
        } else {
          // Soft rain (pink-ish filtered noise)
          data[i] = (lastOut + 0.14 * white) / 1.14;
          lastOut = data[i];
          data[i] *= 1.2;
        }
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = soundId === 'wind' ? 'bandpass' : 'lowpass';
      filter.frequency.value = soundId === 'rain' ? 1400 : soundId === 'wind' ? 420 : 620;

      const gain = ctx.createGain();
      gain.gain.value = volume;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();

      audioCtxRef.current = ctx;
      gainNodeRef.current = gain;
      sourceNodeRef.current = source;
    } catch {
      // Ignore audio errors if blocked
    }

    return stopAudio;
  }, [soundId, running]);

  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = volume;
    }
  }, [volume]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  function selectPreset(p) {
    setPresetId(p.id);
    setSecondsLeft(p.mins * 60);
    setRunning(false);
    loggedSecRef.current = 0;
  }

  return (
    <div ref={wrapRef} className="focus-timer-wrap">
      <button
        type="button"
        className={`sidebar-nav-item focus-sidebar-btn ${running ? 'active' : ''}`}
        onClick={() => setOpen((o) => !o)}
        title="Timer Fokus Belajar & Suara Latar"
      >
        <Timer size={17} />
        {!collapsed && <span>{running ? `Fokus · ${mins}:${secs}` : 'Timer Fokus'}</span>}
      </button>

      {open && (
        <div className="focus-popover">
          <div className="focus-pop-head">
            <span className="focus-pop-title">Timer Fokus Belajar</span>
            <button type="button" className="icon-btn-ghost" onClick={() => setOpen(false)}>
              <X size={14} />
            </button>
          </div>

          <div className="focus-clock">{mins}:{secs}</div>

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
              onClick={() => {
                if (secondsLeft === 0) {
                  const p = PRESETS.find((x) => x.id === presetId) || PRESETS[0];
                  setSecondsLeft(p.mins * 60);
                }
                setRunning((r) => !r);
              }}
            >
              {running ? <Pause size={14} /> : <Play size={14} />}
              <span>{running ? 'Jeda' : 'Mulai Fokus'}</span>
            </button>
            <button
              type="button"
              className="focus-reset-btn"
              onClick={() => {
                const p = PRESETS.find((x) => x.id === presetId) || PRESETS[0];
                setRunning(false);
                setSecondsLeft(p.mins * 60);
              }}
              title="Reset timer"
            >
              <RotateCcw size={14} />
            </button>
          </div>

          <div className="focus-sound-block">
            <div className="focus-sound-label">
              {soundId === 'none' ? <VolumeX size={13} /> : <Volume2 size={13} />}
              <span>Suara Latar (aktif saat fokus)</span>
            </div>
            <div className="focus-sound-grid">
              {SOUNDS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`focus-sound-chip ${soundId === s.id ? 'active' : ''}`}
                  onClick={() => setSoundId(s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>
            {soundId !== 'none' && (
              <input
                type="range"
                min="0.05"
                max="0.55"
                step="0.02"
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="focus-vol-slider"
                aria-label="Volume suara latar"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
