import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import {
  UserRound, LineChart, Sparkles, SquarePen, Settings as SettingsIcon, Database, Bot,
  ArrowRight, ArrowLeft, ChevronDown, Check, X, Plus, Lock, PenLine, RotateCcw,
  Save, Menu, BookOpen, Send, Trash2, Download, Upload, Compass,
} from 'lucide-react';
import {
  PROVIDER_TEMPLATES, PROVIDER_DISPLAY_NAMES, providerDisplayName, newProviderFromTemplate,
  testConnection, chatWithRetry, chatCompletionStream, webSearch, extractJSON,
  isCustomProvider, isLocalProvider, pickDefaultModel,
} from './providers.js';
import { store, defaultProgress, touchStudy } from './storage.js';
import { CATEGORIES, ONBOARDING, buildSystemPrompt, normalizeQuiz, extractRoadmap, groundQuiz } from './prompts.js';
import Markdown from './markdown.jsx';
import QuizCard from './quiz.jsx';

const APP_VERSION_FALLBACK = '0.6.0';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => new Date().toISOString().slice(0, 10);

function conversationTitle(messages, fallback) {
  const first = (messages || []).find(m => m.role === 'user')?.content;
  const text = String(first || '').replace(/\s+/g, ' ').trim();
  if (text) return text.length <= 48 ? text : (text.slice(0, 48).replace(/\s+\S*$/, '').trim() || text.slice(0, 48));
  const old = String(fallback || '').replace(/\s+/g, ' ').trim();
  return old && old.length > 2 ? old : 'Percakapan baru';
}
const fmtMin = m => { m = Math.round(m || 0); return m >= 60 ? Math.floor(m / 60) + ' jam ' + String(m % 60).padStart(2, '0') + ' mnt' : m + ' menit'; };
const shortModel = m => { const s = String(m || ''); return s.length > 22 ? s.slice(0, 21) + '…' : s; };

/* ------------------------------------------------------------------ */
/* Welcome                                                            */
/* ------------------------------------------------------------------ */
function WelcomeScreen({ appVersion, settings, setSettings, onContinue }) {
  return <div className="welcomeScreen">
    <div className="welcomeInner">
      <div className="welcomeKicker">WELCOME TO THE</div>
      <div className="welcomeMega" aria-label="NORTH">NORTH</div>
      <p className="welcomeTag">Belajar lebih tenang, terarah, dan sesuai ritmemu.</p>
      <button className="welcomeBtn" onClick={onContinue}>Mulai</button>
      <div className="welcomeFoot">
        <select aria-label="Bahasa" value={settings?.language || 'id'} onChange={e => setSettings(s => ({ ...s, language: e.target.value }))}>
          <option value="id">Bahasa Indonesia</option>
          <option value="en">English</option>
        </select>
        <span>Versi {appVersion}</span>
      </div>
    </div>
  </div>;
}

/* ------------------------------------------------------------------ */
/* Provider panel                                                     */
/* ------------------------------------------------------------------ */
function ProviderPanel({ providers, setProviders, activeId, setActiveId, setNotice, setErr, onDone }) {
  const [draft, setDraft] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [testMsg, setTestMsg] = useState('');

  function addFrom(tpl) { setDraft(newProviderFromTemplate(tpl)); setTestMsg(''); }
  function update(patch) { setDraft(d => d ? { ...d, ...patch } : d); setTestMsg(''); }
  function persistProvider(provider) {
    setProviders(prev => prev.some(p => p.id === provider.id) ? prev.map(p => p.id === provider.id ? provider : p) : [...prev, provider]);
    setActiveId(provider.id);
    setNotice('Penyedia "' + providerDisplayName(provider) + '" tersimpan & aktif. Model: ' + (provider.model || '-'));
    setDraft(null);
    onDone?.(provider);
  }
  async function connect() {
    if (!draft || connecting) return;
    const custom = isCustomProvider(draft);
    const local = isLocalProvider(draft);
    if (custom && !draft.baseUrl?.trim()) { setErr('Base URL wajib diisi untuk Custom.'); return; }
    if (draft.type === 'gemini' && !draft.apiKey?.trim()) { setErr('Tempel API key Gemini dulu, baru klik Lanjut.'); return; }
    if (!custom && !local && !draft.apiKey?.trim()) { setErr('Tempel API key dulu, baru klik Lanjut.'); return; }
    setConnecting(true); setTestMsg(''); setErr('');
    try {
      const r = await testConnection(draft);
      const locked = { ...draft, models: r.models || draft.models || [], model: pickDefaultModel(r.models, draft.model) || draft.model || '' };
      setTestMsg('Terhubung. Model otomatis: ' + (locked.model || 'dari provider') + '.');
      persistProvider(locked);
    } catch (e) {
      if (!custom && !local && draft.apiKey?.trim()) {
        setTestMsg('');
        persistProvider({ ...draft, models: draft.models || [], model: draft.model || (PROVIDER_TEMPLATES.find(t => t.id === draft.templateId)?.models?.[0] || '') });
        setErr('Peringatan: tes otomatis gagal (' + (e?.message || e) + '). Penyedia tetap disimpan; periksa API key bila chat gagal.');
      } else if (local) {
        persistProvider({ ...draft, models: draft.models || [], model: draft.model || (PROVIDER_TEMPLATES.find(t => t.id === draft.templateId)?.models?.[0] || '') });
        setErr('Server lokal belum bisa dihubungi (' + (e?.message || e) + '). Penyedia disimpan; nyalakan server lalu tes lagi.');
      } else {
        setErr('Gagal menghubungkan: ' + (e?.message || e));
      }
    } finally { setConnecting(false); }
  }
  function saveOnly() {
    if (!draft) return;
    if (isCustomProvider(draft) && !draft.baseUrl?.trim()) { setErr('Base URL wajib diisi untuk Custom.'); return; }
    persistProvider({ ...draft, model: draft.model?.trim() || pickDefaultModel(draft.models, draft.model) || draft.model || '' });
  }

  const tpl = draft ? PROVIDER_TEMPLATES.find(t => t.id === draft.templateId) : null;
  const custom = draft && isCustomProvider(draft);
  const local = draft && isLocalProvider(draft);
  const needsKey = draft && !local;

  return <div className="setupWrap">
    <div className="glassPanel providerCard">
      <h1>Penyedia AI</h1>
      <p className="mut center">Pilih penyedia dan tempel API key — tersimpan lokal di perangkatmu.</p>
      <div className="providerChips">
        {PROVIDER_TEMPLATES.map(t => <button key={t.id} type="button" className={'chip' + (draft?.templateId === t.id ? ' selected' : '')} onClick={() => addFrom(t)}>
          {draft?.templateId === t.id && <Check size={14} />} {PROVIDER_DISPLAY_NAMES[t.id] || t.name}
        </button>)}
      </div>

      {draft && <div className="providerForm">
        {tpl?.hint && <p className="mut small">{tpl.hint}</p>}
        {needsKey && <input className="glassInput" type="password" autoComplete="off" placeholder={'Tempel API key ' + providerDisplayName(draft) + '…'} value={draft.apiKey || ''} onChange={e => update({ apiKey: e.target.value })} />}
        {local && <input className="glassInput" type="password" autoComplete="off" placeholder="API key (opsional — kosongkan bila tanpa key)" value={draft.apiKey || ''} onChange={e => update({ apiKey: e.target.value })} />}
        {custom && <>
          <input className="glassInput" placeholder="Nama tampilan" value={draft.name || ''} onChange={e => update({ name: e.target.value })} />
          <input className="glassInput" placeholder="Base URL, mis. http://localhost:20128/v1" value={draft.baseUrl || ''} onChange={e => update({ baseUrl: e.target.value })} />
          <input className="glassInput" type="password" autoComplete="off" placeholder="API key (kosongkan bila endpoint tanpa key)" value={draft.apiKey || ''} onChange={e => update({ apiKey: e.target.value })} />
          <input className="glassInput" placeholder="Nama model, mis. llama-3.1-8b" value={draft.model || ''} onChange={e => update({ model: e.target.value })} />
          <textarea className="glassInput" style={{ minHeight: 54 }} defaultValue={JSON.stringify(draft.customHeaders || {}, null, 2)} placeholder="Header kustom (JSON, opsional)" onBlur={e => { try { update({ customHeaders: JSON.parse(e.target.value || '{}') }); } catch { setErr('Header kustom harus JSON valid.'); } }} />
        </>}
        {testMsg && <p className="okline">{testMsg}</p>}
        <button type="button" className="primary wide" onClick={connect} disabled={connecting}>{connecting ? 'Menghubungkan…' : 'Lanjut'}</button>
        <div className="row center">
          {tpl?.keyUrl && <a className="linkSmall" href={tpl.keyUrl} target="_blank" rel="noreferrer">Ambil API key ↗</a>}
          {custom && <button type="button" className="linkBtn" onClick={saveOnly}>Simpan tanpa tes</button>}
          <button type="button" className="linkBtn" onClick={() => { setDraft(null); setTestMsg(''); }}>Batal</button>
        </div>
      </div>}

      {providers.length > 0 && <div className="providerSaved">
        <div className="eyebrow">Tersimpan</div>
        {providers.map(p => <div key={p.id} className="savedRow">
          <span><b>{providerDisplayName(p)}</b> <span className="mut">{shortModel(p.model || '(model belum dipilih)')}</span></span>
          <span className="row">
            {p.id === activeId && <span className="pill">Aktif</span>}
            {p.id !== activeId && <button type="button" className="miniBtn" onClick={() => { setActiveId(p.id); setNotice('Aktif: ' + providerDisplayName(p)); }}>Pakai</button>}
            <button type="button" className="miniBtn" onClick={() => { setDraft({ ...p }); setTestMsg(''); }}>Ubah</button>
            <button type="button" className="miniBtn danger" onClick={() => { setProviders(prev => prev.filter(x => x.id !== p.id)); if (activeId === p.id) setActiveId(null); }}>Hapus</button>
          </span>
        </div>)}
      </div>}

      <div className="row center" style={{ marginTop: 10 }}>
        <button type="button" className="linkBtn" onClick={onDone}>Lewati</button>
      </div>
      <p className="mut tiny center" style={{ marginTop: 8 }}>API key hanya disimpan di localStorage perangkat ini dan dikirim langsung ke endpoint penyedia. NORTH tidak punya server.</p>
    </div>
  </div>;
}

/* ------------------------------------------------------------------ */
/* Onboarding                                                         */
/* ------------------------------------------------------------------ */
function Onboarding({ profile, setProfile, onDone }) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState(() => profile || {});
  const [custom, setCustom] = useState(profile?.custom || '');
  const [customTopic, setCustomTopic] = useState('');
  const cur = ONBOARDING[idx];
  const isMulti = cur.multi;
  const val = answers[cur.id];
  const selected = isMulti ? (Array.isArray(val) ? val : []) : (val ? [val] : []);
  function toggle(opt) {
    if (isMulti) setAnswers(a => ({ ...a, [cur.id]: selected.includes(opt) ? selected.filter(x => x !== opt) : [...selected, opt] }));
    else setAnswers(a => ({ ...a, [cur.id]: opt }));
  }
  function addCustomTopic() {
    const t = customTopic.trim();
    if (!t) return;
    const key = cur.id === 'interests2' ? 'interests' : cur.id;
    const existing = Array.isArray(answers[key]) ? answers[key] : [];
    if (!existing.includes(t)) setAnswers(a => ({ ...a, [key]: [...existing, t] }));
    setCustomTopic('');
  }
  function back() { if (idx > 0) setIdx(idx - 1); }
  function next() {
    if (idx < ONBOARDING.length - 1) { setIdx(idx + 1); return; }
    const final = { ...answers, custom: custom.trim() || undefined, completedAt: new Date().toISOString() };
    setProfile(final);
    onDone?.(final);
  }
  const canNext = isMulti ? selected.length > 0 : !!val;
  const pct = Math.round(100 * (idx + 1) / ONBOARDING.length);
  const isTopicStep = cur.id === 'interests';

  return <div className="setupWrap">
    <div className="glassPanel onboardingCard">
      <div className="onboardTop">
        <span>Onboarding · {idx + 1} dari {ONBOARDING.length}</span>
        <span>{pct}%</span>
      </div>
      <div className="progressLine"><span style={{ width: pct + '%' }} /></div>
      <h2 className="onboardQ">{cur.q}</h2>
      <p className="mut" style={{ marginTop: 4 }}>{isMulti ? 'Boleh pilih beberapa — atau tambahkan topikmu sendiri.' : 'Pilih satu yang paling sesuai.'}</p>
      <div className="topicChips">
        {cur.options.map(o => <button key={o} type="button" className={'chip' + (selected.includes(o) ? ' selected' : '')} onClick={() => toggle(o)}>
          {selected.includes(o) && <Check size={14} />} {o}
        </button>)}
        {isTopicStep && selected.filter(o => !CATEGORIES.includes(o)).map(o => <button key={o} type="button" className="chip selected" onClick={() => toggle(o)}><Check size={14} /> {o}</button>)}
      </div>
      {isTopicStep && <div className="row" style={{ marginTop: 12, flexWrap: 'nowrap' }}>
        <input className="glassInput" value={customTopic} onChange={e => setCustomTopic(e.target.value)} placeholder="Tulis topik custom (mis. Akuntansi, Musik)…" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustomTopic(); } }} />
        <button type="button" className="softBtn" onClick={addCustomTopic}>Tambah</button>
      </div>}
      {idx === ONBOARDING.length - 1 && <div style={{ marginTop: 14 }}>
        <label className="fieldLabel">Catatan untuk tutor (opsional)
          <textarea className="glassInput" value={custom} onChange={e => setCustom(e.target.value)} placeholder="mis. saya ikut olimpiade biologi bulan depan" />
        </label>
      </div>}
      <div className="onboardActions">
        <button type="button" className="softBtn" onClick={back} disabled={idx === 0}>Kembali</button>
        <button type="button" className="primary" onClick={next} disabled={!canNext}>{idx === ONBOARDING.length - 1 ? 'Simpan & mulai belajar' : 'Lanjut'}</button>
      </div>
    </div>
  </div>;
}

/* ------------------------------------------------------------------ */
/* Sidebar                                                            */
/* ------------------------------------------------------------------ */
function Sidebar({ view, setView, convs, activeConv, onNewConv, onDeleteConv, onSelectConv, onOpenSetup, onOpenData, onOpenSettings, onCollapse }) {
  return <aside className="side">
    <div className="sideTop">
      <div className="brand">
        <img className="logo" src="/logo.png" alt="" width="34" height="34" onError={e => { e.currentTarget.style.display = 'none'; }} />
        <b>NORTH</b>
      </div>
      <button type="button" className="iconPlain" onClick={onCollapse} aria-label="Tutup sidebar"><ChevronDown size={18} style={{ transform: 'rotate(90deg)' }} /></button>
    </div>
    <button type="button" className="newChatBtn" onClick={onNewConv}><Plus size={17} /> Chat baru</button>
    <nav className="sideNav">
      <button type="button" className={'sideLink' + (view === 'chat' ? ' on' : '')} onClick={() => setView('chat')}><Bot size={17} /> Tutor chat</button>
      <button type="button" className={'sideLink' + (view === 'profile' || view === 'onboarding' ? ' on' : '')} onClick={() => setView('profile')}><UserRound size={17} /> Profil belajar</button>
      <button type="button" className={'sideLink' + (view === 'progress' ? ' on' : '')} onClick={() => setView('progress')}><LineChart size={17} /> Progres</button>
    </nav>
    <div className="convHead"><span>PERCAKAPAN</span><span className="convCount">{convs.length}</span></div>
    <div className="convList">
      {convs.map(c => <div key={c.id} className={'convItem' + (c.id === activeConv?.id && view === 'chat' ? ' on' : '')}>
        <button type="button" className="convTitle" title={c.title || 'Percakapan baru'} onClick={() => onSelectConv(c.id)}>{c.title || 'Percakapan baru'}</button>
        <button type="button" className="convDelete" title="Hapus percakapan" aria-label="Hapus percakapan" onClick={() => onDeleteConv(c.id)}><X size={13} /></button>
      </div>)}
    </div>
    <div className="sideLower">
      <button type="button" className={'sideLink' + (view === 'setup' ? ' on' : '')} onClick={onOpenSetup}><Sparkles size={17} /> Penyedia AI</button>
      <button type="button" className={'sideLink' + (view === 'data' ? ' on' : '')} onClick={onOpenData}><Database size={17} /> Data lokal</button>
    </div>
    <div className="sideUser">
      <div className="avatar"><UserRound size={17} /></div>
      <div style={{ flex: 1, minWidth: 0 }}><b>Akun Saya</b><br /><span className="mut tiny">Mode Lokal</span></div>
      <button type="button" className="iconPlain" onClick={onOpenSettings} aria-label="Pengaturan"><SettingsIcon size={18} /></button>
    </div>
  </aside>;
}

/* ------------------------------------------------------------------ */
/* Roadmap panel                                                      */
/* ------------------------------------------------------------------ */
function RoadmapPanel({ roadmap, onStartDay, onModify, open, onToggle }) {
  if (!roadmap) return null;
  const total = roadmap.plan.length;
  const current = Number(roadmap.currentDay || 1);
  const done = new Set((roadmap.completed || []).map(Number));
  const accomplished = [...done].filter(d => d < current).length;
  const pct = total ? Math.round(accomplished / total * 100) : 0;
  const curObj = roadmap.plan.find(d => Number(d.day) === current);
  return <div className="roadmapPanel glassPanel">
    <div className="roadmapHead">
      <div>
        <div className="eyebrow">Rencana belajar</div>
        <b>{roadmap.subject}</b>
        <span className="mut"> · Hari {current} dari {total}{curObj ? ' — ' + curObj.title : ''}</span>
      </div>
      <div className="row">
        <button type="button" className="softBtn small" onClick={onToggle}>{open ? 'Sembunyikan' : 'Lihat rencana'}</button>
        <button type="button" className="primary small" onClick={() => onStartDay(current)}>Mulai Hari {current} <ArrowRight size={14} /></button>
      </div>
    </div>
    <div className="progressLine slim"><span style={{ width: pct + '%' }} /></div>
    {open && <div className="roadmapBody">
      {roadmap.goal && <p className="mut small">Tujuan: {roadmap.goal}{roadmap.dailyMinutes ? ' · ' + roadmap.dailyMinutes + ' menit/hari' : ''}</p>}
      <div className="tableWrap"><table className="roadmapTable">
        <thead><tr><th>Hari</th><th>Topik</th><th>Kegiatan</th><th></th></tr></thead>
        <tbody>{roadmap.plan.map(d => {
          const isDone = done.has(Number(d.day));
          const isCur = Number(d.day) === current;
          return <tr key={d.day} className={(isCur ? 'cur ' : '') + (isDone ? 'done' : '')}>
            <td>{isDone ? <Check size={13} /> : null} {d.day}</td>
            <td><b>{d.title}</b>{d.topics?.length ? <div className="mut tiny">{d.topics.join(' · ')}</div> : null}</td>
            <td className="mut tiny">{(d.activities || []).join(', ')}{d.assessment ? ' · ' + d.assessment : ''}</td>
            <td>{!isDone && !isCur && <button type="button" className="miniBtn" onClick={() => onStartDay(Number(d.day))}>Mulai</button>}</td>
          </tr>;
        })}</tbody>
      </table></div>
      <div className="row" style={{ marginTop: 10 }}>
        <button type="button" className="softBtn small" onClick={onModify}><PenLine size={14} /> Ubah rencana</button>
      </div>
    </div>}
  </div>;
}

/* ------------------------------------------------------------------ */
/* Profile                                                            */
/* ------------------------------------------------------------------ */
function ProfileView({ profile, setProfile, settings, setSettings, setView, setNotice }) {
  const p = profile || {};
  const initialInterests = [...(p.interests || []), ...(p.interests2 || [])].filter(Boolean);
  const [interests, setInterests] = useState(initialInterests);
  const [newTopic, setNewTopic] = useState('');
  const [depth, setDepth] = useState(p.depth || 'Seimbang — paham konsep + contoh');
  const [daily, setDaily] = useState(p.dailyMinutes || '60 menit');
  const [note, setNote] = useState(p.custom || '');
  const [language, setLanguage] = useState(settings?.language || 'id');
  const [searchEnabled, setSearchEnabled] = useState(settings?.searchEnabled !== false);
  const [streamEnabled, setStreamEnabled] = useState(settings?.streamEnabled !== false);

  function addTopic() {
    const t = newTopic.trim();
    if (!t || interests.includes(t)) { setNewTopic(''); return; }
    setInterests(prev => [...prev, t]); setNewTopic('');
  }
  function save() {
    const next = { ...p, interests, interests2: [], depth, dailyMinutes: daily, custom: note.trim() || undefined };
    setProfile(next);
    setSettings(s => ({ ...s, language, searchEnabled, streamEnabled }));
    setNotice('Profil belajar dan preferensi tersimpan.');
  }
  return <div className="pageWrap">
    <div className="profileGrid">
      <section className="glassPanel profileCard">
        <div className="cardHead">
          <div className="row"><UserRound size={19} /><h2>Profil Belajar</h2></div>
          <span className="pill light"><Lock size={12} /> Tersimpan lokal</span>
        </div>
        <p className="mut small">{p.method || 'Gaya belajar fleksibel'} · {p.level || 'Level belum diisi'}</p>
        <div className="eyebrow" style={{ marginTop: 18 }}>TOPIK FOKUS</div>
        <div className="topicChips compact">
          {interests.map(t => <button key={t} type="button" className="chip selected" onClick={() => setInterests(prev => prev.filter(x => x !== t))} title="Klik untuk menghapus">
            <Check size={13} /> {t}
          </button>)}
          <span className="chip dashed"><Plus size={13} /> Tambah topik</span>
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <input className="glassInput small" value={newTopic} onChange={e => setNewTopic(e.target.value)} placeholder="Tambah topik baru…" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTopic(); } }} />
          <button type="button" className="softBtn small" onClick={addTopic}>Tambah</button>
        </div>
        <div className="eyebrow" style={{ marginTop: 20 }}>GAYA PENJELASAN</div>
        <div className="segmented">
          {['Ringkas & praktis', 'Seimbang — paham konsep + contoh', 'Mendalam — detail & mekanisme'].map(opt => <button key={opt} type="button" className={depth === opt ? 'on' : ''} onClick={() => setDepth(opt)}>{opt.split(/[—&]/)[0].trim()}</button>)}
        </div>
        <div className="eyebrow" style={{ marginTop: 16 }}>RITME BELAJAR HARIAN</div>
        <div className="segmented">
          {['15 menit', '30 menit', '60 menit', '2 jam', '3 jam atau lebih'].map(opt => <button key={opt} type="button" className={daily === opt ? 'on' : ''} onClick={() => setDaily(opt)}>{opt}</button>)}
        </div>
      </section>

      <div className="profileSide">
        <section className="glassPanel">
          <div className="cardHead"><div className="row"><SettingsIcon size={18} /><h3>Preferensi Tutor</h3></div></div>
          <label className="toggleRow">
            <span>Riset Wikipedia untuk fakta terbaru</span>
            <input type="checkbox" checked={searchEnabled} onChange={e => setSearchEnabled(e.target.checked)} />
          </label>
          <label className="toggleRow">
            <span>Streaming jawaban (tampil bertahap)</span>
            <input type="checkbox" checked={streamEnabled} onChange={e => setStreamEnabled(e.target.checked)} />
          </label>
          <label className="toggleRow">
            <span>Bahasa respons</span>
            <select value={language} onChange={e => setLanguage(e.target.value)}>
              <option value="id">Bahasa Indonesia</option>
              <option value="en">English</option>
            </select>
          </label>
        </section>
        <section className="glassPanel">
          <div className="cardHead"><div className="row"><PenLine size={18} /><h3>Catatan untuk Tutor</h3></div></div>
          <textarea className="glassInput" style={{ minHeight: 110 }} value={note} onChange={e => setNote(e.target.value)} placeholder="mis. Jelaskan konsep teknis dengan analogi sederhana dulu sebelum masuk ke rumus atau istilah rumit." />
        </section>
        <div className="row">
          <button type="button" className="primary" onClick={save}><Save size={15} /> Simpan</button>
          <button type="button" className="softBtn" onClick={() => setView('onboarding')}><RotateCcw size={15} /> Ulangi onboarding</button>
        </div>
      </div>
    </div>
  </div>;
}

/* ------------------------------------------------------------------ */
/* Progress                                                           */
/* ------------------------------------------------------------------ */
function MountainArt({ pct, subject }) {
  const clamped = Math.max(0, Math.min(100, pct));
  const markerX = 120 + (clamped / 100) * 440;
  const markerY = 182 - (clamped / 100) * 96;
  return <div className="mountainWrap">
    <svg viewBox="0 0 760 230" role="img" aria-label={'Progres menuju ' + subject}>
      <defs>
        <linearGradient id="mtA" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f4f8fb" /><stop offset="100%" stopColor="#c9dceb" /></linearGradient>
        <linearGradient id="mtB" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#dbe9f4" /><stop offset="100%" stopColor="#9ab8d1" /></linearGradient>
        <linearGradient id="mtC" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#b9d0e3" /><stop offset="100%" stopColor="#6d94b4" /></linearGradient>
      </defs>
      <polygon points="0,230 120,150 190,185 270,120 340,170 420,105 500,160 575,92 650,165 760,120 760,230" fill="url(#mtA)" />
      <polygon points="300,230 430,120 500,165 575,70 665,150 760,95 760,230" fill="url(#mtB)" />
      <polygon points="455,230 575,70 640,130 700,105 760,160 760,230" fill="url(#mtC)" opacity=".85" />
      <polygon points="575,70 552,112 576,102 598,118" fill="#ffffff" opacity=".9" />
      <path d="M120 182 C 190 168, 225 160, 270 138 C 330 110, 380 112, 430 96 C 480 82, 520 80, 560 86" fill="none" stroke="#10263c" strokeWidth="2.4" strokeDasharray="7 6" strokeLinecap="round" />
      <circle cx="120" cy="182" r="5" fill="#10263c" />
      <circle cx="270" cy="138" r="5" fill="#10263c" />
      <circle cx="430" cy="96" r="5" fill="#10263c" />
      <circle cx={markerX} cy={markerY} r="7" fill="#ffffff" stroke="#10263c" strokeWidth="3" />
      <text x="120" y="205" fontSize="12" fill="#17324a" fontWeight="600">Base Camp</text>
      <text x="270" y="163" fontSize="12" fill="#17324a">Konsep Fundamental</text>
      <text x="470" y="72" fontSize="12" fill="#17324a" fontWeight="600">Kamu di sini · {clamped}%</text>
      <text x="635" y="62" fontSize="12" fill="#17324a" fontWeight="600">Puncak: {subject}</text>
      <text x="635" y="78" fontSize="10" fill="#45657f">target</text>
    </svg>
  </div>;
}

function ProgressView({ progress, profile, accuracy, roadmap, setView, onQuiz }) {
  const topics = Object.entries(progress.topics || {}).sort((a, b) => b[1].seen - a[1].seen);
  const subject = roadmap?.subject || profile?.interests?.[0] || 'Target belajar';
  const totalDays = roadmap?.plan?.length || 0;
  const currentDay = Number(roadmap?.currentDay || 1);
  const doneCount = roadmap ? [...new Set((roadmap.completed || []).map(Number))].filter(d => d < currentDay).length : 0;
  const pct = roadmap && totalDays ? Math.round(doneCount / totalDays * 100) : Math.min(100, Math.round((progress.xp || 0) / 500 * 100));
  const levelName = progress.xp >= 500 ? 'Penjelajah lanjut' : progress.xp >= 150 ? 'Makin lancar' : progress.xp >= 40 ? 'Sudah jalan' : 'Baru mulai';

  return <div className="pageWrap">
    <div className="glassPanel progressPanel">
      <div className="progressHead">
        <div>
          <h1>{roadmap ? 'Kamu sudah melewati ' + doneCount + ' hari dari ' + totalDays : 'Kamu sudah melewati ' + levelName}</h1>
          <p className="mut">Ringkasan pemahaman dan perjalanan belajarmu.</p>
        </div>
        <span className="pill light"><Compass size={14} /> {subject}</span>
      </div>
      <MountainArt pct={pct} subject={roadmap?.plan?.[totalDays - 1]?.title || subject} />

      <div className="statGrid">
        <div className="statCard"><b>{fmtMin(progress.totalStudyMinutes || 0)}</b><span>Waktu belajar</span></div>
        <div className="statCard"><b>{progress.streakDays || 0} hari</b><span>Konsistensi</span></div>
        <div className="statCard"><b>{accuracy}%</b><span>Akurasi kuis</span></div>
      </div>

      <div className="cardHead" style={{ marginTop: 24 }}>
        <h3>Topik Belajar</h3>
        {roadmap && <span className="mut small">Hari {currentDay} dari {totalDays}</span>}
      </div>
      {topics.length === 0 && <p className="mut">Belum ada kuis. Buka chat, ajak tutor membahas topik, lalu klik <b>Buat kuis</b> untuk mulai mencatat progres.</p>}
      <div className="topicList">
        {topics.map(([t, v]) => {
          const p = v.seen ? Math.round(v.correct / v.seen * 100) : 0;
          return <div key={t} className="topicRow">
            <div className="topicInfo"><b>{t}</b><span className="mut small">soal {v.seen} · benar {v.correct} · akurasi {p}%</span></div>
            <div className="topicBar"><span style={{ width: p + '%' }} /></div>
            <b className="topicPct">{p}%</b>
            <button type="button" className="linkBtn" onClick={() => onQuiz(t)}>Uji <ArrowRight size={14} /></button>
          </div>;
        })}
      </div>
      {(progress.mistakes || []).length > 0 && <div style={{ marginTop: 18 }}>
        <div className="eyebrow">PERLU DIULANG</div>
        <ul className="mistakeList">{(progress.mistakes || []).slice(-6).reverse().map((m, i) => <li key={i}><b>{m.topic}:</b> {m.question}</li>)}</ul>
      </div>}
      <div className="row" style={{ marginTop: 18 }}>
        <button type="button" className="primary" onClick={() => setView('chat')}>Lanjut belajar <ArrowRight size={15} /></button>
        <span className="mut small">{progress.xp || 0} XP · {(progress.badges || []).length} badge</span>
      </div>
    </div>
  </div>;
}

/* ------------------------------------------------------------------ */
/* Settings                                                           */
/* ------------------------------------------------------------------ */
function SettingsView({ settings, setSettings, activeProvider, setView, appVersion }) {
  const [tab, setTab] = useState('umum');
  const tabs = [
    { id: 'umum', label: 'Umum', icon: SettingsIcon },
    { id: 'provider', label: 'Penyedia AI', icon: Sparkles },
    { id: 'data', label: 'Data Lokal', icon: Database },
    { id: 'tentang', label: 'Tentang NORTH', icon: BookOpen },
  ];
  return <div className="settingsOuter">
    <button type="button" className="backPill" onClick={() => setView('chat')}><ArrowLeft size={15} /> Kembali ke Chat</button>
    <div className="glassPanel settingsPanel">
      <aside className="settingsNav">
        <h2>Pengaturan</h2>
        {tabs.map(t => { const Icon = t.icon; return <button key={t.id} type="button" className={'settingsTab' + (tab === t.id ? ' on' : '')} onClick={() => setTab(t.id)}><Icon size={16} /> {t.label}</button>; })}
      </aside>
      <section className="settingsBody">
        {tab === 'umum' && <>
          <h2>Umum</h2>
          <p className="mut">Atur bahasa, tampilan data, dan perilaku aplikasi.</p>
          <div className="settingRow"><span>Bahasa antarmuka</span>
            <select value={settings.language || 'id'} onChange={e => setSettings(s => ({ ...s, language: e.target.value }))}>
              <option value="id">Bahasa Indonesia</option><option value="en">English</option>
            </select>
          </div>
          <div className="settingRow"><span>Latar belakang</span><span className="row"><span className="pill light">Langit & Awan</span></span></div>
          <label className="settingRow"><span>Riset Wikipedia untuk pertanyaan faktual terbaru</span>
            <input type="checkbox" checked={settings.searchEnabled !== false} onChange={e => setSettings(s => ({ ...s, searchEnabled: e.target.checked }))} />
          </label>
          <label className="settingRow"><span>Streaming jawaban saat provider mendukung</span>
            <input type="checkbox" checked={settings.streamEnabled !== false} onChange={e => setSettings(s => ({ ...s, streamEnabled: e.target.checked }))} />
          </label>
          <label className="settingRow"><span>Lanjutkan percakapan terakhir saat aplikasi dibuka</span>
            <input type="checkbox" checked={settings.autoContinue !== false} onChange={e => setSettings(s => ({ ...s, autoContinue: e.target.checked }))} />
          </label>
          <p className="mut tiny"><Lock size={12} /> Data tersimpan lokal di perangkat.</p>
        </>}
        {tab === 'provider' && <>
          <h2>Penyedia AI</h2>
          <p className="mut">BYOK — API key hanya di perangkat ini.</p>
          {activeProvider ? <div className="providerSummary"><span><b>{providerDisplayName(activeProvider)}</b><br /><span className="mut">{activeProvider.model || 'Model belum dipilih'}</span></span><span className="pill light">Aktif</span></div> : <p className="mut">Belum ada penyedia aktif.</p>}
          <button type="button" className="primary" onClick={() => setView('setup')}>Kelola penyedia & API key</button>
        </>}
        {tab === 'data' && <>
          <h2>Data Lokal</h2>
          <p className="mut">Chat, profil, progres, roadmap, penyedia, dan API key tersimpan di localStorage perangkat ini. Tidak ada server NORTH.</p>
          <button type="button" className="primary" onClick={() => setView('data')}>Buka Data lokal</button>
        </>}
        {tab === 'tentang' && <>
          <h2>Tentang NORTH</h2>
          <p className="mut">NORTH v{appVersion} — tutor belajar pribadi dengan renderer Markdown + LaTeX, kuis slide interaktif, dan roadmap belajar tersimpan. Dibangun dengan Tauri + React + Vite + Rust.</p>
          <p className="mut small">Lisensi MIT · <a href="https://github.com/Al-Ghifari-ai/NORTH" target="_blank" rel="noreferrer">github.com/Al-Ghifari-ai/NORTH</a></p>
        </>}
        <div className="row" style={{ marginTop: 18 }}>
          <button type="button" className="primary" onClick={() => setView('chat')}><Check size={15} /> Selesai</button>
        </div>
      </section>
    </div>
  </div>;
}

/* ------------------------------------------------------------------ */
/* Data                                                               */
/* ------------------------------------------------------------------ */
function DataView({ progress, setProgress, providers, setProviders, setNotice, setErr, setView }) {
  const fileRef = useRef(null);
  function dl() {
    const blob = new Blob([JSON.stringify(store.exportAll(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'north-backup-' + today() + '.json'; a.click(); URL.revokeObjectURL(a.href);
  }
  async function imp(ev) {
    const f = ev.target.files?.[0]; if (!f) return;
    try { const obj = JSON.parse(await f.text()); store.importAll(obj); setErr(''); setNotice('Backup dipulihkan. Muat ulang aplikasi untuk memakai data baru.'); setTimeout(() => location.reload(), 600); }
    catch (e) { setErr('Import gagal: ' + (e?.message || e)); }
  }
  function wipe() {
    if (!confirm('Hapus SEMUA data lokal NORTH (chat, progres, profil, provider/API key)? Tindakan ini tidak bisa dibatalkan.')) return;
    store.wipeAll(); setProgress(defaultProgress()); setProviders([]); location.reload();
  }
  return <div className="pageWrap">
    <div className="glassPanel">
      <div className="cardHead"><div><div className="eyebrow">Data lokal</div><h1>Datamu, di perangkatmu saja</h1></div><span className="pill light"><Lock size={12} /> Lokal</span></div>
      <p className="mut">Chat, progres, roadmap, dan API key disimpan di perangkat ini. Cloud hanya menerima isi percakapan saat kamu mengirim pesan ke provider pilihanmu.</p>
      <div className="dataGrid">
        <section className="glassSoft">
          <h3><Download size={17} /> Backup</h3>
          <p className="mut small">Unduh semua data sebagai JSON. Simpan di tempat aman — file ini berisi API key.</p>
          <button type="button" className="softBtn" onClick={dl}>Unduh backup (.json)</button>
        </section>
        <section className="glassSoft">
          <h3><Upload size={17} /> Pulihkan</h3>
          <p className="mut small">Pilih file backup NORTH. Data sekarang akan ditimpa oleh isi file.</p>
          <input ref={fileRef} type="file" accept="application/json" style={{ display: 'none' }} onChange={imp} />
          <button type="button" className="softBtn" onClick={() => fileRef.current?.click()}>Pilih file backup…</button>
        </section>
        <section className="glassSoft dangerZone">
          <h3><Trash2 size={17} /> Hapus semua data</h3>
          <p className="mut small">Chat, profil, progres, dan key terhapus permanen dari aplikasi ini.</p>
          <button type="button" className="softBtn danger" onClick={wipe}>Hapus semua data lokal</button>
        </section>
      </div>
      <div className="row" style={{ marginTop: 16 }}>
        <button type="button" className="primary" onClick={() => setView('chat')}>Kembali ke Chat</button>
        <span className="mut small">{providers.length} penyedia · {progress.xp || 0} XP</span>
      </div>
    </div>
  </div>;
}

/* ------------------------------------------------------------------ */
/* Main App                                                           */
/* ------------------------------------------------------------------ */
export default function App() {
  const [providers, setProviders] = useState(() => store.getProviders());
  const [activeId, setActiveId] = useState(() => store.getActiveProviderId());
  const [profile, setProfile] = useState(() => store.getProfile());
  const [convs, setConvs] = useState(() => {
    const c = store.getConversations().map(x => ({ ...x, title: conversationTitle(x.messages, x.title) }));
    return c.length ? c : [{ id: uid(), title: 'Percakapan baru', messages: [], createdAt: Date.now() }];
  });
  const [activeConvId, setActiveConvId] = useState(() => store.getActiveConvId());
  const [roadmaps, setRoadmaps] = useState(() => store.getRoadmaps());
  const [progress, setProgress] = useState(() => ({ ...defaultProgress(), ...store.getProgress() }));
  const [settings, setSettings] = useState(() => store.getSettings());
  const [view, setView] = useState(() => (store.getProfile() && store.getProviders().length > 0) ? 'chat' : 'welcome');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyStartedAt, setBusyStartedAt] = useState(0);
  const [busyElapsed, setBusyElapsed] = useState(0);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');
  const [showModels, setShowModels] = useState(false);
  const [quizBusy, setQuizBusy] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [roadmapOpen, setRoadmapOpen] = useState(false);
  const [appVersion, setAppVersion] = useState(APP_VERSION_FALLBACK);
  const scoringRef = useRef(new Set());
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => { let cancelled = false; getVersion().then(v => { if (!cancelled && v) setAppVersion(String(v)); }).catch(() => {}); return () => { cancelled = true; }; }, []);
  useEffect(() => { function onDocClick(e) { if (!showModels) return; if (!e.target.closest('.providerPopWrap')) setShowModels(false); } document.addEventListener('click', onDocClick); return () => document.removeEventListener('click', onDocClick); }, [showModels]);

  const activeProvider = useMemo(() => providers.find(p => p.id === activeId) || providers[0] || null, [providers, activeId]);
  const activeConv = useMemo(() => convs.find(c => c.id === activeConvId) || convs[0] || null, [convs, activeConvId]);
  const activeRoadmap = activeConv ? roadmaps[activeConv.id] || null : null;

  useEffect(() => { store.setProviders(providers); }, [providers]);
  useEffect(() => { if (activeId) store.setActiveProviderId(activeId); }, [activeId]);
  useEffect(() => { store.setProfile(profile); }, [profile]);
  useEffect(() => { store.setConversations(convs); }, [convs]);
  useEffect(() => { if (activeConvId) store.setActiveConvId(activeConvId); }, [activeConvId]);
  useEffect(() => { store.setRoadmaps(roadmaps); }, [roadmaps]);
  useEffect(() => { store.setProgress(progress); }, [progress]);
  useEffect(() => { store.setSettings(settings); }, [settings]);
  useEffect(() => { if (!activeConvId && convs[0]) setActiveConvId(convs[0].id); }, [convs, activeConvId]);
  useEffect(() => { if (activeProvider && !activeId) setActiveId(activeProvider.id); }, [activeProvider, activeId]);
  useEffect(() => { const el = scrollRef.current; if (el) el.scrollTop = el.scrollHeight; }, [activeConv?.messages?.length, view, busy, activeConv?.messages?.[activeConv?.messages?.length - 1]?.content]);
  useEffect(() => { if (notice) { const t = setTimeout(() => setNotice(''), 4200); return () => clearTimeout(t); } }, [notice]);
  useEffect(() => {
    if (!busy) { setBusyElapsed(0); return undefined; }
    if (!busyStartedAt) setBusyStartedAt(Date.now());
    const t = setInterval(() => setBusyElapsed(Math.max(0, Math.floor((Date.now() - (busyStartedAt || Date.now())) / 1000))), 500);
    return () => clearInterval(t);
  }, [busy, busyStartedAt]);
  useEffect(() => { if (activeProvider && profile && view === 'chat') setShowSidebar(true); }, [activeProvider, profile, view]);

  // Auto-sync model list for Custom providers only (same behaviour as before).
  useEffect(() => {
    if (!activeProvider || !isCustomProvider(activeProvider)) return;
    const baseUrl = activeProvider.baseUrl;
    if (!baseUrl) return;
    const providerId = activeProvider.id;
    const currentModel = activeProvider.model;
    const knownModels = Array.isArray(activeProvider.models) ? activeProvider.models : [];
    const needsSync = !knownModels.length || (currentModel && !knownModels.includes(currentModel));
    if (!needsSync) return;
    let cancelled = false;
    (async () => {
      try {
        const refreshedProvider = providers.find(p => p.id === providerId) || activeProvider;
        const r = await testConnection(refreshedProvider);
        if (cancelled || !r.models?.length) return;
        setProviders(prev => prev.map(p => {
          if (p.id !== providerId) return p;
          const selected = pickDefaultModel(r.models, p.model);
          if (JSON.stringify(p.models || []) === JSON.stringify(r.models) && p.model === selected) return p;
          return { ...p, models: r.models, model: selected };
        }));
        setNotice('Daftar model Custom diperbarui.');
      } catch (e) { /* editable in Penyedia AI */ }
    })();
    return () => { cancelled = true; };
  }, [activeProvider?.id, activeProvider?.baseUrl, activeProvider?.model, providers]);

  function patchConv(convId, updater) {
    setConvs(prev => prev.map(c => c.id === convId ? updater({ ...c }) : c));
  }
  function patchMessage(convId, msgIndex, updater) {
    patchConv(convId, c => {
      const msgs = [...(c.messages || [])];
      if (!msgs[msgIndex]) return c;
      msgs[msgIndex] = updater(msgs[msgIndex]);
      return { ...c, messages: msgs };
    });
  }

  async function maybeSearch(userText) {
    if (!settings.searchEnabled) return [];
    const need = /\b(terbaru|hari ini|kemarin|minggu ini|bulan ini|harga|berita|news|latest|current|202[4-9]|2026)\b/i.test(userText)
      || /riset|teliti|cari(?:kan)? (?:di )?web|verifikasi|fakta terbaru/i.test(userText);
    if (!need) return [];
    try { return await webSearch(userText, 5); } catch (e) { return []; }
  }

  function contextHistory(messages) {
    const compact = (messages || [])
      .filter(m => typeof m.content === 'string' && m.content.trim() && !m.quiz && !m.streaming)
      .slice(-10)
      .map(m => ({ role: m.role, content: m.content.length > 7000 ? m.content.slice(0, 7000) + '…' : m.content }));
    let total = 0; const out = [];
    for (let i = compact.length - 1; i >= 0; i--) {
      const len = compact[i].content.length;
      if (out.length >= 2 && total + len > 24000) break;
      out.unshift(compact[i]); total += len;
    }
    return out;
  }

  function lessonMaterial(messages) {
    const parts = (messages || [])
      .filter(m => !m.quiz && !m.streaming && typeof m.content === 'string' && m.content.trim() && m.content !== '(kosong)')
      .slice(-8)
      .map(m => (m.role === 'user' ? 'User: ' : 'NORTH: ') + m.content.trim());
    let mat = parts.join('\n\n');
    if (mat.length > 5600) mat = mat.slice(-5600);
    return mat;
  }

  function friendlyError(e, provider) {
    const msg = String(e?.message || e || 'Gagal menghubungi AI');
    if (!provider?.model) return providerDisplayName(provider) + ' belum punya model terpilih. Buka Penyedia AI, klik Ubah, lalu pilih model.';
    if (/fetch|network|Failed to fetch/i.test(msg)) return 'Tidak bisa menjangkau ' + providerDisplayName(provider) + '. Untuk model ' + (provider.model || '-') + ', periksa internet, alamat endpoint, dan apakah server provider sedang berjalan.';
    if (/401|403|unauthorized|invalid.*key|authentication/i.test(msg)) return 'API key salah/expired — periksa key di menu Penyedia AI, lalu Tes koneksi.';
    if (/429|rate.limit|quota/i.test(msg)) return 'Kuota habis / rate limit — tunggu atau upgrade plan penyedia.';
    if (/model|not found|404/i.test(msg)) return 'Model tidak ditemukan — di menu Penyedia AI, klik Ubah lalu pilih model yang tersedia.';
    if (/CORS|cross.origin/i.test(msg)) return 'Koneksi browser ditolak provider. Coba matikan streaming di Pengaturan agar request lewat backend aplikasi.';
    return msg + ' — cek API key, model, kuota, dan internet.';
  }

  async function sendChat(textOverride, roadmapOverride) {
    const text = String(textOverride ?? input).trim();
    if (!text || busy || quizBusy) return;
    if (!activeProvider) { setErr('Belum ada provider AI. Tambah provider dulu di menu Penyedia AI.'); setView('setup'); return; }

    // Quiz requests are routed to the dedicated, grounded quiz generator.
    const quizIntent = /^\s*(?:buat(?:kan)?|bikin(?:kan)?|minta|beri(?:kan)?)?\s*(?:kuis|quiz)\b|\bkuis\s+(?:tentang|soal|dari)\b|^uji pemahaman|\blatihan soal\b/i.test(text);
    if (quizIntent) { await startQuiz(text, { asUserMessage: true }); return; }

    setErr(''); setNotice('');
    const convId = activeConvId || convs[0]?.id;
    if (!convId) return;
    const rm = roadmapOverride || activeRoadmap;
    const userMsg = { role: 'user', content: text, at: Date.now() };
    const baseMessages = [...(activeConv?.messages || []), userMsg];
    patchConv(convId, c => ({ ...c, messages: baseMessages, title: conversationTitle(baseMessages) }));
    setInput(''); setBusy(true); setBusyStartedAt(Date.now()); setBusyElapsed(0);

    const t0 = performance.now();
    let accumulated = '';
    let ttft = 0;
    let lastFlush = 0;
    const flush = () => patchConv(convId, c => {
      const msgs = [...c.messages];
      const i = msgs.length - 1;
      if (msgs[i]?.streaming) msgs[i] = { ...msgs[i], content: accumulated };
      return { ...c, messages: msgs };
    });

    try {
      const sources = await maybeSearch(text).catch(() => []);
      const sys = buildSystemPrompt(profile, progress, rm) + (sources.length ? '\n\nSumber web (Wikipedia ID+EN via API, pakai hanya bila relevan, sebut URL apa adanya, jangan karang sumber lain):\n' + sources.map((s, i) => (i + 1) + '. ' + s.title + ' — ' + s.url + '\n' + (s.snippet || '')).join('\n') : '');
      const history = contextHistory(baseMessages);

      if (settings.streamEnabled !== false) {
        patchConv(convId, c => ({ ...c, messages: [...c.messages, { role: 'assistant', content: '', streaming: true, at: Date.now() }] }));
      }

      let reply = '';
      let usedStream = false;
      if (settings.streamEnabled !== false) {
        try {
          reply = await chatCompletionStream(activeProvider, history, { system: sys, maxTokens: 2800 }, (delta) => {
            if (!ttft) ttft = performance.now() - t0;
            accumulated += delta;
            const now = performance.now();
            if (now - lastFlush > 55) { lastFlush = now; flush(); }
          });
          usedStream = true;
        } catch (streamErr) {
          const retryableFallback = /STREAM_FETCH_FAILED/i.test(String(streamErr?.message || '')) && !accumulated;
          if (!retryableFallback) throw streamErr;
          patchConv(convId, c => ({ ...c, messages: baseMessages }));
        }
      }
      if (!usedStream) {
        reply = await chatWithRetry(activeProvider, history, { system: sys, maxTokens: 2800 });
      }
      const totalMs = performance.now() - t0;

      const { roadmap: parsedRoadmap, text: cleanText } = extractRoadmap(reply);
      if (parsedRoadmap) setRoadmaps(prev => ({ ...prev, [convId]: parsedRoadmap }));

      const parsed = extractJSON(cleanText);
      const maybeQuiz = parsed && (parsed.quiz || Array.isArray(parsed.questions)) && /^\s*\{/.test(cleanText) ? normalizeQuiz(parsed) : null;

      const finalMsg = maybeQuiz
        ? { role: 'assistant', content: '', quiz: maybeQuiz, at: Date.now(), meta: { ttftMs: ttft, totalMs } }
        : { role: 'assistant', content: cleanText || reply, roadmap: parsedRoadmap ? true : undefined, at: Date.now(), meta: { ttftMs: ttft ? ttft : totalMs, totalMs } };

      patchConv(convId, c => {
        const msgs = [...c.messages];
        const last = msgs[msgs.length - 1];
        if (last?.streaming) msgs[msgs.length - 1] = finalMsg;
        else msgs.push(finalMsg);
        return { ...c, messages: msgs };
      });
      setProgress(prev => touchStudy(prev, today()));
      if (parsedRoadmap) setNotice('Rencana belajar ' + parsedRoadmap.subject + ' tersimpan (' + parsedRoadmap.plan.length + ' hari).');
      if (maybeQuiz) setNotice('Kuis siap. Jawab slide demi slide — jawaban terkunci setelah dipilih.');
    } catch (e) {
      const friendly = friendlyError(e, activeProvider);
      setErr(friendly);
      patchConv(convId, c => ({ ...c, messages: baseMessages }));
    } finally {
      setBusy(false); setBusyStartedAt(0); setBusyElapsed(0);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }

  async function startQuiz(rawTopic, opts = {}) {
    if (quizBusy || busy) return;
    if (!activeProvider) { setErr('Pilih provider dulu di menu Penyedia AI.'); setView('setup'); return; }
    if (!activeProvider.model) { setErr(providerDisplayName(activeProvider) + ' belum punya model terpilih. Buka Penyedia AI untuk memilih model.'); setView('setup'); return; }
    const convId = activeConvId || convs[0]?.id;
    if (!convId) return;

    const raw = String(rawTopic || '').trim();
    const cleaned = raw.replace(/^\s*(?:buat(?:kan)?|bikin(?:kan)?|minta|beri(?:kan)?|saya\s+(?:mau|ingin))?\s*(?:kuis|quiz|latihan\s+soal)?\s*(?:tentang|soal|mengenai|dari)?\s*/i, '').trim();
    const dayTopic = activeRoadmap?.plan?.find(d => Number(d.day) === Number(activeRoadmap.currentDay))?.title;
    const topic = cleaned && cleaned.length <= 90 ? cleaned : (activeRoadmap?.subject ? activeRoadmap.subject + (dayTopic ? ' — ' + dayTopic : '') : (profile?.interests?.[0] || 'materi terakhir'));
    const priorMessages = activeConv?.messages || [];
    const material = lessonMaterial(priorMessages);

    setQuizBusy(true); setErr(''); setNotice('NORTH sedang menyiapkan kuis tentang ' + topic + '…');
    setView('chat'); setShowSidebar(true);

    if (opts.asUserMessage && raw) {
      patchConv(convId, c => {
        const msgs = [...(c.messages || []), { role: 'user', content: raw, at: Date.now() }];
        return { ...c, messages: msgs, title: conversationTitle(msgs) };
      });
    }

    try {
      const sys = buildSystemPrompt(profile, progress, activeRoadmap);
      const schema = 'Balas HANYA satu objek JSON valid (tanpa markdown fence) dengan format: {"title":"...","questions":[{"question":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"...","difficulty":"mudah|sedang|sulit","topic":"..."}]}. Tepat 5 soal, 4 pilihan, tepat 1 jawaban benar, posisi jawaban benar acak, explanation 1–3 kalimat yang menjelaskan mengapa jawaban benar dan (bila perlu) mengapa pengecoh salah. Jangan menampilkan kunci jawaban di teks pertanyaan. Bahasa Indonesia.';
      const prompt = material
        ? 'Topik kuis: ' + topic + '.\n\nMATERI PELAJARAN (satu-satunya sumber kebenaran; kuis wajib berdasarkan materi ini):\n"""\n' + material + '\n"""\n\nBuat kuis pilihan ganda HANYA dari materi di atas. Setiap soal harus bisa dijawab langsung dari materi; jangan memakai fakta di luar materi; jangan mengarang. ' + schema
        : 'Buatkan kuis pilihan ganda tentang "' + topic + '" sesuai level user (' + (profile?.level || 'umum') + '). Hanya gunakan pengetahuan yang mapan dan dapat diverifikasi; jangan mengarang fakta. ' + schema;

      const rawReply = await chatWithRetry(activeProvider, [{ role: 'user', content: prompt }], { system: sys, maxTokens: 2400, jsonMode: true });
      let quiz = normalizeQuiz(extractJSON(rawReply));
      if (!quiz) throw new Error('Model ' + providerDisplayName(activeProvider) + ' tidak mengembalikan JSON kuis yang valid. Coba model lain atau klik Buat kuis lagi.');
      let dropped = 0;
      if (material) {
        const grounded = groundQuiz(quiz, material);
        quiz = grounded.quiz; dropped = grounded.dropped;
        if (!quiz) throw new Error('Kuis dari model tidak didukung materi yang sedang dipelajari, jadi tidak ditampilkan. Coba lagi atau pilih model yang lebih patuh pada materi.');
      }
      quiz.id = uid();
      quiz.topic = topic;
      quiz.createdAt = Date.now();
      quiz.progress = { index: 0, answers: {} };
      quiz.done = false;
      quiz.scored = false;
      patchConv(convId, c => {
        const msgs = [...(c.messages || []), { role: 'assistant', content: '', quiz, at: Date.now() }];
        return { ...c, messages: msgs, title: conversationTitle(msgs, c.title) };
      });
      setNotice((/^kuis\b/i.test(quiz.title) ? quiz.title : 'Kuis ' + quiz.title) + ' siap — ' + quiz.questions.length + ' soal.' + (dropped ? ' ' + dropped + ' soal di luar materi dibuang.' : ''));
    } catch (e) {
      const detail = String(e?.message || e || 'Gagal membuat kuis');
      setErr(detail.includes('JSON kuis') || detail.includes('tidak didukung materi') ? detail : 'Gagal membuat kuis: ' + detail + '. Periksa model/kuota di Penyedia AI, lalu coba lagi.');
      setNotice('');
    } finally { setQuizBusy(false); }
  }

  function updateQuizProgress(convId, msgIndex, quiz, answers, index) {
    patchMessage(convId, msgIndex, m => m.quiz ? { ...m, quiz: { ...m.quiz, progress: { index, answers } } } : m);
  }

  function completeQuiz(convId, msgIndex, quiz, answers) {
    const key = convId + ':' + msgIndex;
    if (scoringRef.current.has(key)) return;
    scoringRef.current.add(key);
    patchMessage(convId, msgIndex, m => m.quiz ? { ...m, quiz: { ...m.quiz, done: true, scored: true, progress: { index: m.quiz.progress?.index ?? 0, answers } } } : m);
    setProgress(prev => {
      let p = { ...prev, xp: prev.xp || 0, quizTotal: prev.quizTotal || 0, quizCorrect: prev.quizCorrect || 0, topics: { ...(prev.topics || {}) }, mistakes: [...(prev.mistakes || [])] };
      quiz.questions.forEach((q, i) => {
        const ok = answers[i] === q.correctIndex;
        p.quizTotal += 1;
        if (ok) { p.quizCorrect += 1; p.xp += 10; } else { p.xp += 2; p.mistakes.push({ question: q.question, topic: q.topic || quiz.topic || 'Umum', at: Date.now() }); p.mistakes = p.mistakes.slice(-50); }
        const t = p.topics[q.topic || quiz.topic || 'Umum'] || { seen: 0, correct: 0 };
        t.seen += 1; if (ok) t.correct += 1; p.topics[q.topic || quiz.topic || 'Umum'] = t;
      });
      p = touchStudy(p, today());
      const acc = p.quizTotal ? p.quizCorrect / p.quizTotal : 0;
      const badges = new Set(p.badges || []);
      if (p.quizTotal >= 1) badges.add('quiz-pertama');
      if (acc >= 0.8 && p.quizTotal >= 10) badges.add('akurasi-80');
      if ((p.xp || 0) >= 500) badges.add('xp-500');
      if ((p.streakDays || 0) >= 7) badges.add('streak-7');
      p.badges = [...badges];
      return p;
    });
    setNotice('Hasil kuis tersimpan. +XP masuk ke progres.');
  }

  function startDay(day) {
    const rm = activeRoadmap;
    if (!rm) return;
    const d = rm.plan.find(x => Number(x.day) === Number(day));
    const completed = new Set((rm.completed || []).map(Number));
    if (Number(day) > 1) completed.add(Number(day) - 1);
    const nextRoadmap = { ...rm, currentDay: Number(day), completed: [...completed] };
    setRoadmaps(prev => ({ ...prev, [activeConvId]: nextRoadmap }));
    sendChat('Mulai Hari ' + day + (d?.title ? ': ' + d.title : '') + '. Ajarkan materinya sesuai rencana belajar, lalu beri pilihan langkah berikutnya.', nextRoadmap);
  }

  function newConv() {
    const c = { id: uid(), title: 'Percakapan baru', messages: [], createdAt: Date.now() };
    setConvs(prev => [c, ...prev]); setActiveConvId(c.id); setView('chat'); setInput(''); setErr('');
  }
  function deleteConv(id) {
    setConvs(prev => { const next = prev.filter(c => c.id !== id); if (!next.length) return [{ id: uid(), title: 'Percakapan baru', messages: [], createdAt: Date.now() }]; if (activeConvId === id) setTimeout(() => setActiveConvId(next[0].id), 0); return next; });
    setRoadmaps(prev => { const next = { ...prev }; delete next[id]; return next; });
  }
  function selectConv(id) { setActiveConvId(id); setView('chat'); }

  const accuracy = progress.quizTotal ? Math.round(100 * progress.quizCorrect / progress.quizTotal) : 0;
  const headerTitle = view === 'chat' ? 'NORTH — Tutor Belajar Pribadi' : view === 'profile' || view === 'onboarding' ? 'NORTH — Profil Belajar' : view === 'progress' ? 'NORTH — Progres Belajar' : view === 'setup' ? 'NORTH — Penyedia AI' : view === 'settings' ? 'NORTH — Pengaturan' : view === 'data' ? 'NORTH — Data Lokal' : 'NORTH';
  const activeMessages = activeConv?.messages || [];
  const lastMsg = activeMessages[activeMessages.length - 1];
  const showNextOptions = view === 'chat' && activeProvider && lastMsg && lastMsg.role === 'assistant' && !lastMsg.quiz && !lastMsg.streaming && !busy && String(lastMsg.content || '').trim().length > 0;
  const nextRoadmapDay = activeRoadmap ? Number(activeRoadmap.currentDay || 1) : null;

  if (view === 'welcome') {
    return <WelcomeScreen appVersion={appVersion} settings={settings} setSettings={setSettings} onContinue={() => {
      if (providers.length === 0) setView('setup');
      else if (!profile) setView('onboarding');
      else { setShowSidebar(true); setView('chat'); }
    }} />;
  }

  return <div className="app">
    {showSidebar && <Sidebar
      view={view} setView={setView} convs={convs} activeConv={activeConv}
      onNewConv={newConv} onDeleteConv={deleteConv} onSelectConv={selectConv}
      onOpenSetup={() => setView('setup')} onOpenData={() => setView('data')} onOpenSettings={() => setView('settings')}
      onCollapse={() => setShowSidebar(false)}
    />}

    <div className="main">
      <header className="top">
        {!showSidebar && <button type="button" className="iconBtn glassBtn" onClick={() => setShowSidebar(true)} aria-label="Buka menu"><Menu size={18} /></button>}
        <strong className="topTitle">{headerTitle}</strong>
        <span className="grow" />
        {activeProvider && <div className="providerPopWrap" style={{ position: 'relative' }}>
          <button type="button" className="providerPill" onClick={() => setShowModels(s => !s)}>
            <Sparkles size={15} /> <b>{providerDisplayName(activeProvider)}</b>
            <span className="mut">· {activeProvider.model ? shortModel(activeProvider.model) : 'pilih model'}</span>
            <ChevronDown size={14} />
          </button>
          {showModels && <div className="pop providerPop">
            {providers.map(p => <div key={p.id}>
              <button type="button" className={'pick' + (p.id === activeProvider.id ? ' on' : '')} onClick={() => { setActiveId(p.id); setShowModels(false); }}>
                <span className={'dot' + (p.id === activeProvider.id ? ' live' : '')} />
                <div><b>{providerDisplayName(p)}</b><div className="mut tiny">{p.model || (isCustomProvider(p) ? 'Pilih model di Penyedia AI' : 'Model otomatis dari provider')}</div></div>
              </button>
              {isCustomProvider(p) && p.models?.length > 0 && p.id === activeProvider.id && <div style={{ padding: '0 12px 8px' }}>
                <select className="glassInput small" style={{ width: '100%' }} value={p.model || ''} onChange={e => setProviders(prev => prev.map(x => x.id === p.id ? { ...x, model: e.target.value } : x))} onClick={e => e.stopPropagation()}>
                  <option value="">— Pilih model —</option>
                  {p.models.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>}
            </div>)}
            <button type="button" className="pick" onClick={() => { setShowModels(false); setView('setup'); }}><Plus size={15} /> Kelola penyedia…</button>
          </div>}
        </div>}
        {activeProvider && <button type="button" className="quizTopBtn" onClick={() => startQuiz('')} disabled={quizBusy || busy}><SquarePen size={15} /> {quizBusy ? 'Menyiapkan…' : 'Buat Kuis'}</button>}
      </header>

      {err && <div className="banner err" role="alert"><span>{err}</span><button type="button" className="linkBtn" onClick={() => setErr('')}>Tutup</button></div>}
      {notice && <div className="banner ok">{notice}</div>}

      <div className="scroll" ref={scrollRef}>
        {view === 'setup' && <ProviderPanel providers={providers} setProviders={setProviders} activeId={activeId} setActiveId={setActiveId} setNotice={setNotice} setErr={setErr} onDone={(savedProvider) => {
          const hasModel = Boolean((savedProvider?.model || activeProvider?.model || '').trim());
          if (!profile) setView('onboarding');
          else if (hasModel) { setShowSidebar(true); setView('chat'); }
          else setView('setup');
        }} />}

        {view === 'onboarding' && <Onboarding profile={profile} setProfile={(p) => { setProfile(p); setNotice('Profil belajar tersimpan.'); }} onDone={() => { setShowSidebar(true); setView('chat'); }} />}

        {view === 'profile' && <ProfileView profile={profile} setProfile={setProfile} settings={settings} setSettings={setSettings} setView={setView} setNotice={setNotice} />}

        {view === 'settings' && <SettingsView settings={settings} setSettings={setSettings} activeProvider={activeProvider} setView={setView} appVersion={appVersion} />}

        {view === 'progress' && <ProgressView progress={progress} profile={profile} accuracy={accuracy} roadmap={activeRoadmap} setView={setView} onQuiz={(topic) => { setView('chat'); startQuiz(topic); }} />}

        {view === 'data' && <DataView progress={progress} setProgress={setProgress} providers={providers} setProviders={setProviders} setNotice={setNotice} setErr={setErr} setView={setView} />}

        {view === 'chat' && <>
          {!activeProvider && <div className="setupWrap"><div className="glassPanel" style={{ maxWidth: 520, textAlign: 'center' }}>
            <h2>Hubungkan AI dulu</h2>
            <p className="mut">NORTH tidak punya AI bawaan. Tambahkan OpenAI / Gemini / DeepSeek / OpenRouter / Ollama lokal / endpoint kompatibel lain. API key disimpan hanya di perangkat ini.</p>
            <p style={{ marginTop: 14 }}><button type="button" className="primary" onClick={() => setView('setup')}>Tambah penyedia AI</button></p>
          </div></div>}

          {activeProvider && !profile && <div className="setupWrap"><div className="glassPanel" style={{ maxWidth: 520, textAlign: 'center' }}>
            <h3>Satu langkah lagi: profil belajar</h3>
            <p className="mut">Jawab ±11 pertanyaan singkat supaya tutor menyesuaikan penjelasan, durasi, dan kuis.</p>
            <p style={{ marginTop: 12 }}><button type="button" className="primary" onClick={() => setView('onboarding')}>Mulai onboarding</button></p>
          </div></div>}

          {activeProvider && profile && <div className="col">
            {activeRoadmap && <RoadmapPanel roadmap={activeRoadmap} open={roadmapOpen} onToggle={() => setRoadmapOpen(o => !o)} onStartDay={startDay} onModify={() => sendChat('Saya ingin mengubah rencana belajar saya. Tanyakan bagian mana yang mau diubah, lalu buat ulang roadmap-nya.')} />}

            {activeMessages.length === 0 && <div className="glassPanel heroCard">
              <h1>Mau belajar apa hari ini?</h1>
              <p className="mut" style={{ marginTop: 8 }}>Ceritakan topik yang ingin kamu kuasai. Contoh: “Saya mau belajar Biologi 30 hari, 2 jam per hari.” Tutor akan menanyakan tujuan dan levelmu dulu, lalu menyusun roadmap.</p>
              <div className="topicChips" style={{ marginTop: 16 }}>{CATEGORIES.slice(0, 8).map(c => <button key={c} type="button" className="chip" onClick={() => sendChat('Saya ingin belajar ' + c + ' dari ' + (profile?.level || 'dasar') + '.')}>{c}</button>)}</div>
            </div>}

            {activeMessages.map((m, i) => m.role === 'user'
              ? <div key={i} className="me msg">{m.content}</div>
              : <div key={i} className="ai msg">
                <div className={'aiCard' + (m.quiz ? ' quizMsgCard' : '')}>
                  {m.quiz
                    ? <QuizCard quiz={m.quiz}
                        onProgress={(quiz, answers, index) => updateQuizProgress(activeConv.id, i, quiz, answers, index)}
                        onComplete={(quiz, answers) => completeQuiz(activeConv.id, i, quiz, answers)} />
                    : m.streaming
                      ? <><Markdown text={m.content || ''} />{!m.content && <span className="typingDots"><i /><i /><i /></span>}</>
                      : <><div className="aiLabel"><img src="/logo.png" alt="" width="18" height="18" onError={e => { e.currentTarget.style.display = 'none'; }} /> <b>NORTH · Tutor AI</b></div><Markdown text={m.content || '(kosong)'} /></>}
                  {m.roadmap && activeRoadmap && <div className="roadmapSaved"><Check size={14} /> Rencana belajar <b>{activeRoadmap.subject}</b> tersimpan — {activeRoadmap.plan.length} hari. Lihat panel di atas untuk mulai.</div>}
                  {!m.quiz && !m.streaming && m.meta?.totalMs > 0 && <div className="msgMeta">{activeProvider.model} · {m.meta.ttftMs ? (m.meta.ttftMs < 50 ? '<0,1' : (m.meta.ttftMs / 1000).toFixed(1)) + ' dtk' : ''}{m.meta.totalMs ? ' · total ' + (m.meta.totalMs < 50 ? '<0,1' : (m.meta.totalMs / 1000).toFixed(1)) + ' dtk' : ''}</div>}
                </div>
              </div>
            )}

            {busy && <div className="ai msg"><div className="aiCard thinking" role="status">
              <span className="pulseDot" aria-hidden="true" /> NORTH sedang berpikir… {busyElapsed} detik
              {busyElapsed >= 20 ? ' — model besar/routing lambat; tetap tunggu, atau matikan streaming di Pengaturan bila provider lambat.' : ''}
            </div></div>}

            {showNextOptions && <div className="nextOptions">
              <span className="mut small">Lanjutkan:</span>
              <button type="button" className="chip" onClick={() => sendChat('Perdalam topik ini. Jelaskan mekanisme dan detail yang belum dibahas, dengan contoh tambahan yang relevan.')}>Perdalam topik</button>
              <button type="button" className="chip" onClick={() => sendChat('Beri lebih banyak contoh nyata yang relevan untuk topik ini.')}>Contoh lain</button>
              <button type="button" className="chip" onClick={() => startQuiz('')}>Uji pemahaman</button>
              <button type="button" className="chip" onClick={() => sendChat('Ringkas poin-poin penting pelajaran ini dalam daftar singkat.')}>Ringkas</button>
              {activeRoadmap && <button type="button" className="chip dark" onClick={() => startDay(Math.min(nextRoadmapDay + 1, activeRoadmap.plan.length))}>Lanjut hari berikutnya <ArrowRight size={13} /></button>}
            </div>}
          </div>}
        </>}
      </div>

      {view === 'chat' && activeProvider && profile && <form className="comp" onSubmit={e => { e.preventDefault(); sendChat(); }}>
        <input ref={inputRef} value={input} onChange={e => setInput(e.target.value)} placeholder="Tanya NORTH apa saja..." aria-label="Pesan untuk NORTH" />
        <button type="submit" className="sendBtn" disabled={busy || quizBusy || !input.trim()} aria-label="Kirim"><Send size={18} /></button>
      </form>}
    </div>
  </div>;
}
