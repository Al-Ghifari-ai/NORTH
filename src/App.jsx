import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import {
  UserRound, LineChart, Sparkles, SquarePen, Settings as SettingsIcon, Database, Bot,
  ArrowRight, ArrowLeft, ChevronDown, Check, X, Plus, Lock, PenLine, RotateCcw,
  Save, Menu, BookOpen, Send, Trash2, Download, Upload, Compass, Bookmark, CalendarDays,
} from 'lucide-react';
import {
  PROVIDER_TEMPLATES, PROVIDER_DISPLAY_NAMES, providerDisplayName, newProviderFromTemplate,
  testConnection, chatWithRetry, chatCompletionStream, webSearch, extractJSON,
  isCustomProvider, isLocalProvider, pickDefaultModel, stripReasoningText,
} from './providers.js';
import { store, defaultProgress, touchStudy } from './storage.js';
import { CATEGORIES, ONBOARDING, buildSystemPrompt, normalizeQuiz, extractRoadmap, groundQuiz } from './prompts.js';
import Markdown from './markdown.jsx';
import QuizCard from './quiz.jsx';

const APP_VERSION_FALLBACK = '0.6.2.2';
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
const profileDraftFrom = (p = {}) => ({
  interests: [...(p.interests || []), ...(p.interests2 || [])].filter(Boolean),
  style: p.style || 'Bertahap',
  pace: p.pace || 'Seimbang',
  checkUnderstanding: p.checkUnderstanding !== false,
  analogies: p.analogies !== false,
  language: p.language || 'id',
  custom: p.custom || '',
});
function playChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.07, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
    setTimeout(() => ctx.close && ctx.close(), 800);
  } catch { /* audio tidak wajib */ }
}

/* ------------------------------------------------------------------ */
/* Welcome                                                            */
/* ------------------------------------------------------------------ */
function WelcomeScreen({ appVersion, settings, setSettings, onContinue }) {
  const letters = 'NORTH'.split('');
  const noAnim = settings?.animations === false;
  return <div className={'welcomeScreen' + (noAnim ? ' no-anim' : '')}>
    <div className="welcomeSky" aria-hidden="true" />
    <div className="welcomeAurora" aria-hidden="true" />
    <div className="welcomeTopText">
      <p className="welcomeKicker">WELCOME TO THE</p>
    </div>
    <div className="welcomeMegaWrap" aria-label="NORTH">
      <div className="welcomeMega">
        {letters.map((ch, i) => <span key={i} className="welcomeLetter" style={{ '--i': i }}>{ch}</span>)}
      </div>
    </div>
    <img className="welcomeCloudsPhoto" src="/welcome-clouds.png" alt="" aria-hidden="true" draggable="false" />
    <div className="welcomeBottomText">
      <p className="welcomeTag">Belajar lebih tenang, terarah, dan sesuai ritmemu.</p>
      <button type="button" className="welcomeBtn" onClick={onContinue}>Mulai</button>
    </div>
  </div>;
}

/* ------------------------------------------------------------------ */
/* Provider panel                                                     */
/* ------------------------------------------------------------------ */
function ProviderPanel({ providers, setProviders, activeId, setActiveId, setNotice, setErr, onDone }) {
  const [draft, setDraft] = useState(() => providers.length === 0 ? newProviderFromTemplate(PROVIDER_TEMPLATES.find(t => t.id === 'deepseek') || PROVIDER_TEMPLATES[0]) : null);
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

  return <div className="scrim">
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
        {needsKey && <input className="glassInput" type="password" autoComplete="off" placeholder={'Tempel API key ' + providerDisplayName(draft) + '...'} value={draft.apiKey || ''} onChange={e => update({ apiKey: e.target.value })} />}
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
  const customInputRef = useRef(null);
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
    const key = cur.id;
    const existing = Array.isArray(answers[key]) ? answers[key] : [];
    if (!existing.includes(t)) setAnswers(a => ({ ...a, [key]: [...existing, t] }));
    setCustomTopic('');
  }
  function back() { if (idx > 0) setIdx(idx - 1); }
  function next() {
    if (idx < ONBOARDING.length - 1) { setIdx(idx + 1); return; }
    let final = { ...answers, custom: custom.trim() || undefined, completedAt: new Date().toISOString() };
    if (final.style === 'Ringkas & santai') { final.style = 'Ringkas'; final.pace = 'Santai'; }
    else if (final.style === 'Bertahap & seimbang') { final.style = 'Bertahap'; final.pace = 'Seimbang'; }
    else if (final.style === 'Mendalam & intensif') { final.style = 'Mendalam'; final.pace = 'Intensif'; }
    setProfile(final);
    onDone?.(final);
  }
  const canNext = isMulti ? selected.length > 0 : !!val;
  const pct = Math.round(100 * (idx + 1) / ONBOARDING.length);
  const isTopicStep = cur.id === 'interests';

  return <div className="scrim">
    <div className="modalSheet onboardingSheet">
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
        {isTopicStep && <button type="button" className="chip dashed" onClick={() => customInputRef.current?.focus()}><Plus size={14} /> Custom</button>}
      </div>
      {isTopicStep && <div className="row" style={{ marginTop: 12, flexWrap: 'nowrap' }}>
        <input ref={customInputRef} className="glassInput" value={customTopic} onChange={e => setCustomTopic(e.target.value)} placeholder="Tulis topik custom (mis. Akuntansi, Musik)..." onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustomTopic(); } }} />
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
function Sidebar({ view, setView, convs, activeConv, onNewConv, onDeleteConv, onSelectConv, onOpenSetup, onOpenData, onOpenSettings, onCollapse, mini }) {
  return <aside className={'side' + (mini ? ' mini' : '')}>
    <div className="sideTop">
      <div className="brand">
        <img className="logo" src="/logo.png" alt="" width="34" height="34" onError={e => { e.currentTarget.style.display = 'none'; }} />
        <b>NORTH</b>
      </div>
      <button type="button" className="iconPlain" onClick={onCollapse} aria-label={mini ? 'Buka sidebar' : 'Tutup sidebar'}><ChevronDown size={18} style={{ transform: mini ? 'rotate(-90deg)' : 'rotate(90deg)' }} /></button>
    </div>
    <button type="button" className="newChatBtn" onClick={onNewConv}><Plus size={17} /> Chat baru</button>
    <nav className="sideNav">
      <button type="button" className={'sideLink' + (view === 'profile' || view === 'onboarding' ? ' on' : '')} onClick={() => setView('profile')}><UserRound size={17} /> Profil belajar</button>
      <button type="button" className={'sideLink' + (view === 'progress' ? ' on' : '')} onClick={() => setView('progress')}><LineChart size={17} /> Progres</button>
      <button type="button" className={'sideLink' + (view === 'saved' ? ' on' : '')} onClick={() => setView('saved')}><Bookmark size={17} /> Saved Materials</button>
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
function ProfileView({ draft, setDraft, settings, setSettings, setView, setNotice }) {
  const [newTopic, setNewTopic] = useState('');
  const topicInputRef = useRef(null);
  const interests = draft.interests || [];
  const style = draft.style || 'Bertahap';
  const pace = draft.pace || 'Seimbang';
  const analogies = draft.analogies !== false;
  const check = draft.checkUnderstanding !== false;
  const language = draft.language || settings?.language || 'id';
  const note = draft.custom || '';

  function update(patch) { setDraft(d => ({ ...d, ...patch })); }
  function addTopic() {
    const t = newTopic.trim();
    if (!t || interests.includes(t)) { setNewTopic(''); return; }
    update({ interests: [...interests, t] });
    setNewTopic('');
  }
  function focusTopic() { topicInputRef.current?.focus(); }

  return <div className="pageWrap">
    <div className="profileGrid">
      <section className="glassPanel profileCard">
        <div className="cardHead">
          <div className="row"><Compass size={19} /><h2>Profil Belajar</h2></div>
          <span className="pill light"><Lock size={12} /> Tersimpan lokal</span>
        </div>
        <p className="cardSubtitle mut small">Gaya · {style} & {analogies ? 'Analogi' : 'Fakta'}</p>

        <div className="eyebrow" style={{ marginTop: 18 }}>TOPIK FOKUS</div>
        <div className="topicChips compact">
          {interests.map(t => <button key={t} type="button" className="chip selected" onClick={() => update({ interests: interests.filter(x => x !== t) })} title="Klik untuk menghapus">
            <Check size={13} /> {t}
          </button>)}
          <span className="chip dashed" role="button" tabIndex={0} onClick={focusTopic} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); focusTopic(); } }}><Plus size={13} /> Tambah topik</span>
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <input ref={topicInputRef} className="glassInput small" value={newTopic} onChange={e => setNewTopic(e.target.value)} placeholder="Tambah topik baru…" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTopic(); } }} />
          <button type="button" className="softBtn small" onClick={addTopic}>Tambah</button>
        </div>

        <div className="eyebrow" style={{ marginTop: 20 }}>PREFERENSI BELAJAR</div>
        <div className="prefBlock">
          <span className="prefLabel">Gaya Penjelasan</span>
          <div className="segmented">
            {['Ringkas', 'Bertahap', 'Mendalam'].map(opt => <button key={opt} type="button" className={style === opt ? 'on' : ''} onClick={() => update({ style: opt })}>{opt}</button>)}
          </div>
        </div>
        <div className="prefBlock">
          <span className="prefLabel">Ritme Belajar</span>
          <div className="segmented">
            {['Santai', 'Seimbang', 'Intensif'].map(opt => <button key={opt} type="button" className={pace === opt ? 'on' : ''} onClick={() => update({ pace: opt })}>{opt}</button>)}
          </div>
        </div>
      </section>

      <div className="profileSide">
        <section className="glassPanel">
          <div className="cardHead"><div className="row"><SettingsIcon size={18} /><h3>Preferensi Tutor</h3></div></div>
          <label className="toggleRow">
            <span>Cek pemahaman di akhir materi</span>
            <input type="checkbox" checked={check} onChange={e => update({ checkUnderstanding: e.target.checked })} />
          </label>
          <label className="toggleRow">
            <span>Sertakan analogi dunia nyata</span>
            <input type="checkbox" checked={analogies} onChange={e => update({ analogies: e.target.checked })} />
          </label>
          <label className="toggleRow">
            <span>Bahasa respons</span>
            <select value={language} onChange={e => { update({ language: e.target.value }); setSettings(s => ({ ...s, language: e.target.value })); }}>
              <option value="id">Bahasa Indonesia</option>
              <option value="en">English</option>
            </select>
          </label>
        </section>
        <section className="glassPanel">
          <div className="cardHead"><div className="row"><PenLine size={18} /><h3>Catatan untuk Tutor</h3></div></div>
          <textarea className="glassInput" style={{ minHeight: 150 }} value={note} onChange={e => update({ custom: e.target.value })} placeholder="mis. Jelaskan konsep teknis dengan analogi sederhana dulu sebelum masuk ke rumus atau istilah rumit." />
        </section>
      </div>
    </div>
  </div>;
}

/* ------------------------------------------------------------------ */
/* Progress                                                           */
/* ------------------------------------------------------------------ */
function MountainArt({ pct, subject }) {
  const clamped = Math.max(0, Math.min(100, Math.round(pct || 0)));

  // Jalur pendakian melengkung mengikuti punggung gunung Alpine (viewBox 1200x460)
  const trail = [
    [172, 398], // 0% Base Camp
    [298, 356], // 20%
    [422, 314], // 40% Konsep Fundamental
    [526, 272], // 60%
    [594, 214], // 76%
    [648, 152], // 90%
    [690, 92],  // 100% Puncak
  ];

  const sampleAt = (tNorm) => {
    const segs = trail.length - 1;
    const scaled = Math.max(0, Math.min(segs, tNorm * segs));
    const idx = Math.min(segs - 1, Math.floor(scaled));
    const local = scaled - idx;
    const [x1, y1] = trail[idx];
    const [x2, y2] = trail[idx + 1];
    return [x1 + (x2 - x1) * local, y1 + (y2 - y1) * local];
  };

  const buildSubPath = (fromT, toT, steps = 28) => {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = fromT + (toT - fromT) * (i / steps);
      const [x, y] = sampleAt(t);
      pts.push((i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1));
    }
    return pts.join(' ');
  };

  const [curX, curY] = sampleAt(clamped / 100);
  const [midX, midY] = sampleAt(0.4);
  const solidPath = clamped > 0 ? buildSubPath(0, clamped / 100, 24) : '';
  const dashedPath = clamped < 100 ? buildSubPath(clamped / 100, 1, 32) : '';

  // Posisi pil "Kamu di sini" dijamin tidak menabrak garis atau label Base Camp
  const pillW = 202;
  const pillX = clamped <= 12 ? Math.max(24, curX - 24) : Math.min(1200 - pillW - 24, curX + 24);
  const pillY = clamped <= 12 ? curY - 58 : curY - 18;
  const shortSubject = String(subject || 'Target belajar').slice(0, 30);

  return <div className="mountainWrap">
    <svg viewBox="0 0 1200 460" role="img" aria-label={'Progres menuju ' + subject}>
      <defs>
        <linearGradient id="mSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#cce2f6" />
          <stop offset="68%" stopColor="#e4f0fb" />
          <stop offset="100%" stopColor="#f5f9fe" />
        </linearGradient>
        <linearGradient id="mSnowLight" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#e5eff8" />
        </linearGradient>
        <linearGradient id="mShadeMid" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor="#b8cfe5" />
          <stop offset="100%" stopColor="#8caac6" />
        </linearGradient>
        <linearGradient id="mShadeDeep" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8fabc7" />
          <stop offset="100%" stopColor="#6f90b0" />
        </linearGradient>
        <filter id="pillShadow" x="-15%" y="-25%" width="130%" height="165%">
          <feDropShadow dx="0" dy="3" stdDeviation="5" floodColor="#0e1628" floodOpacity="0.11" />
        </filter>
      </defs>

      <rect width="1200" height="460" fill="url(#mSky)" rx="14" />
      <g fill="#ffffff" opacity="0.68">
        <ellipse cx="170" cy="238" rx="145" ry="38" />
        <ellipse cx="255" cy="222" rx="90" ry="30" />
        <ellipse cx="1025" cy="142" rx="170" ry="44" />
        <ellipse cx="955" cy="178" rx="115" ry="34" />
        <ellipse cx="1095" cy="218" rx="140" ry="40" />
      </g>

      {/* Siluet pegunungan belakang */}
      <polygon points="0,372 118,268 220,322 338,228 462,336 462,460 0,460" fill="#d3e4f3" />
      <polygon points="738,348 880,242 972,286 1072,238 1200,320 1200,460 738,460" fill="#cfe1f1" />

      {/* Gunung utama Alpine — sisi terang */}
      <polygon points="150,412 382,294 508,220 610,148 690,92 674,205 586,285 478,384 318,422" fill="url(#mSnowLight)" />
      {/* Gunung utama Alpine — sisi bayangan */}
      <polygon points="690,92 782,192 862,236 1002,358 1098,420 674,420 588,342 674,205" fill="url(#mShadeMid)" />
      {/* Faset bayangan punggung */}
      <polygon points="690,92 726,165 764,235 844,316 920,408 784,408 710,302 650,238 680,165" fill="url(#mShadeDeep)" opacity="0.72" />
      <polygon points="558,306 648,248 730,336 812,416 518,416" fill="#9db7d2" opacity="0.58" />
      <polygon points="382,294 454,258 518,312 434,356" fill="#dbeaf7" />

      {/* Hamparan salju depan */}
      <path d="M0 398 Q245 358 535 398 T1200 378 L1200 460 L0 460 Z" fill="#ffffff" />
      <path d="M0 416 Q325 382 685 416 T1200 396 L1200 460 L0 460 Z" fill="#eaf3fb" opacity="0.88" />

      {/* Jalur putus-putus sisa menuju puncak */}
      {dashedPath && <path d={dashedPath} fill="none" stroke="#2c445e" strokeWidth="4.5" strokeLinecap="round" strokeDasharray="11 10" />}
      {/* Jalur solid yang sudah ditempuh */}
      {solidPath && <path d={solidPath} fill="none" stroke="#10172a" strokeWidth="5.5" strokeLinecap="round" />}

      {/* Base Camp */}
      <circle cx={trail[0][0]} cy={trail[0][1]} r="10.5" fill="#10172a" />
      <text x={trail[0][0] + 18} y={trail[0][1] + 22} fontSize="19" fontWeight="600" fill="#10172a">
        Base Camp · Dasar{clamped > 0 ? ' ✓' : ''}
      </text>

      {/* Milestone tengah */}
      {clamped >= 40 && <>
        <circle cx={midX} cy={midY} r="9" fill="#10172a" />
        <text x={midX + 18} y={midY + 21} fontSize="18" fontWeight="600" fill="#10172a">
          Konsep Fundamental ✓
        </text>
      </>}

      {/* Posisi saat ini */}
      <circle cx={curX} cy={curY} r="13.5" fill="#10172a" stroke="#ffffff" strokeWidth="5.5" />

      {/* Label pil kaca anti-tumpuk */}
      <g transform={'translate(' + pillX + ', ' + pillY + ')'} filter="url(#pillShadow)">
        <rect width={pillW} height="36" rx="18" fill="rgba(255,255,255,0.94)" stroke="rgba(16,23,42,0.12)" strokeWidth="1" />
        <text x="16" y="24" fontSize="16.5" fontWeight="700" fill="#10172a">
          Kamu di sini · {clamped}%
        </text>
      </g>

      {/* Bendera Puncak */}
      <path d="M690 92 V46 L732 61 L690 76" fill="#10172a" stroke="#10172a" strokeWidth="4" strokeLinejoin="round" />
      <text x="744" y="72" fontSize="20" fontWeight="700" fill="#10172a">
        Puncak: {shortSubject}
      </text>
    </svg>
  </div>;
}

function ProgressView({ progress, profile, accuracy, roadmap, setView, onQuiz, range }) {
  const [topicFilter, setTopicFilter] = useState(() => profile?.interests?.[0] || 'all');
  const topicsAll = Object.entries(progress.topics || {}).sort((a, b) => b[1].seen - a[1].seen);
  const cutoffDays = range === 0 ? Infinity : Number(range || 7);
  const topics = topicsAll.filter(([, v]) => {
    if (!v.updatedAt) return true;
    const ts = Date.parse(v.updatedAt);
    if (!ts) return true;
    return (Date.now() - ts) <= cutoffDays * 86400000;
  });
  const subject = roadmap?.subject || profile?.interests?.[0] || 'Target belajar';
  const totalDays = roadmap?.plan?.length || 0;
  const currentDay = Number(roadmap?.currentDay || 1);
  const doneCount = roadmap ? [...new Set((roadmap.completed || []).map(Number))].filter(d => d < currentDay).length : 0;
  const pct = roadmap && totalDays ? Math.round(doneCount / totalDays * 100) : Math.min(100, Math.round((progress.xp || 0) / 500 * 100));

  return <div className="pageWrap">
    <div className="glassPanel progressPanel">
      <div className="progressHead">
        <div>
          <h1>{pct >= 100 ? 'Puncak berhasil tercapai!' : pct >= 50 ? 'Setengah jalan menuju puncak' : pct > 0 ? 'Kamu sudah melewati Base Camp' : 'Siap memulai dari Base Camp'}</h1>
          <p className="mut">Ringkasan pemahamanmu {range === 0 ? 'semua waktu' : range + ' hari terakhir'}</p>
        </div>
        <select className="topicFilter" value={topicFilter} onChange={e => setTopicFilter(e.target.value)} aria-label="Topik">
          {!topicsAll.length && <option value={topicFilter}>{subject}</option>}
          {topicsAll.map(([t]) => <option key={t}>{t}</option>)}
        </select>
      </div>
      <MountainArt pct={pct} subject={roadmap?.plan?.[totalDays - 1]?.title || subject} />

      <div className="statGrid">
        <div className="statCard"><b>{fmtMin(progress.totalStudyMinutes || 0)}</b><span>Waktu belajar</span></div>
        <div className="statCard"><b>{Math.min(progress.streakDays || 0, 7)} dari 7 hari</b><span>Konsistensi jalur</span></div>
        <div className="statCard"><b>{accuracy}%</b><span>Akurasi kuis</span></div>
      </div>

      <div className="cardHead" style={{ marginTop: 24 }}>
        <h3>Topik Belajar</h3>
        {roadmap && <span className="mut small">Hari {currentDay} dari {totalDays}</span>}
      </div>
      {topics.length === 0 && <p className="mut">Belum ada kuis di periode ini. Buka chat, ajak tutor membahas topik, lalu klik <b>Buat kuis</b> untuk mulai mencatat progres.</p>}
      <div className="topicList">
        {topics.map(([t, v]) => {
          const p = v.seen ? Math.round(v.correct / v.seen * 100) : 0;
          const progressPct = Math.round(v.progress ?? p);
          return <div key={t} className={'topicRow' + (t === topicFilter ? ' focus' : '')}>
            <div className="topicInfo"><b>{t}</b><span className="mut small">· {fmtMin(v.minutes || 0)} · Akurasi kuis {p}%</span></div>
            <div className="topicBar"><span style={{ width: progressPct + '%' }} /></div>
            <b className="topicPct">{progressPct}%</b>
            <button type="button" className="linkBtn" onClick={() => onQuiz(t)}>Buka <ArrowRight size={14} /></button>
          </div>;
        })}
      </div>
      {(progress.mistakes || []).length > 0 && <div style={{ marginTop: 18 }}>
        <div className="eyebrow">PERLU DIULANG</div>
        <ul className="mistakeList">{(progress.mistakes || []).slice(-6).reverse().map((m, i) => <li key={i}><b>{m.topic}:</b> {m.question}</li>)}</ul>
      </div>}
    </div>
  </div>;
}

function SavedMaterialsView({ progress, setProgress, setView, onQuiz }) {
  const saved = [...(progress.saved || [])].reverse();
  function remove(id) {
    setProgress(prev => ({ ...prev, saved: (prev.saved || []).filter(s => s.id !== id) }));
  }
  return <div className="pageWrap">
    <div className="glassPanel savedPanel">
      <div className="cardHead">
        <div><div className="eyebrow">Kumpulan</div><h1>Saved Materials</h1></div>
        <span className="pill light"><Bookmark size={14} /> {saved.length} kuis</span>
      </div>
      <p className="mut">Kuis yang sudah selesai tersimpan di perangkat ini. Latih lagi topik yang masih ingin kamu kuatkan.</p>
      {saved.length === 0 ? <div className="emptyState">
        <Bookmark size={24} />
        <b>Belum ada kuis tersimpan</b>
        <p className="mut small">Selesaikan kuis dari chat atau halaman Progres untuk menampilkannya di sini.</p>
        <button type="button" className="primary" onClick={() => setView('chat')}>Ke Chat</button>
      </div> : <div className="savedGrid">{saved.map(s => <div className="savedCard" key={s.id}>
          <div className="savedTop"><span className="pill light">{s.total ? Math.round((s.score / s.total) * 100) : 0}%</span>
            <button type="button" className="iconPlain" onClick={() => remove(s.id)} aria-label="Hapus kuis tersimpan"><X size={15} /></button>
          </div>
          <h3>{s.title || s.topic || 'Kuis'}</h3>
          <p className="mut small">{s.topic} · {s.score}/{s.total} benar</p>
          <div className="row savedFoot">
            <button type="button" className="softBtn small" onClick={() => onQuiz(s.topic)}>Latih lagi</button>
            <span className="mut tiny">{s.createdAt ? new Date(s.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</span>
          </div>
        </div>)}</div>}
    </div>
  </div>;
}

/* ------------------------------------------------------------------ */
/* Settings                                                           */
/* ------------------------------------------------------------------ */
function SettingsView({ settings, setSettings, activeProvider, setView, appVersion, providers, progress, convs, onOpenData }) {
  const [tab, setTab] = useState('umum');
  const [draft, setDraft] = useState(() => ({
    ...settings,
    theme: settings.theme === 'dark' ? 'Gelap' : settings.theme === 'system' ? 'Sistem' : 'Terang',
    background: settings.background === 'Senja' ? 'Senja' : settings.background === 'Samar' ? 'Samar' : 'Langit & Awan',
    sound: settings.sound !== false,
    autoSave: settings.autoSave !== false,
    animations: settings.animations !== false,
  }));
  const [bgOpen, setBgOpen] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  const update = patch => setDraft(d => ({ ...d, ...patch }));
  const bgLabel = draft.background || 'Langit & Awan';
  const bgOptions = [
    { id: 'Langit & Awan', label: 'Langit & Awan' },
    { id: 'Senja', label: 'Senja' },
    { id: 'Samar', label: 'Samar' },
  ];

  function save() {
    setSettings({
      ...settings,
      language: draft.language || 'id',
      theme: draft.theme === 'Gelap' ? 'dark' : draft.theme === 'Sistem' ? 'system' : 'light',
      background: draft.background || 'Langit & Awan',
      autoContinue: draft.autoContinue !== false,
      autoSave: draft.autoSave,
      sound: draft.sound,
      animations: draft.animations,
    });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  }

  const tabs = [
    { id: 'umum', label: 'Umum', icon: SettingsIcon },
    { id: 'provider', label: 'Penyedia AI', icon: Sparkles },
    { id: 'tampilan', label: 'Tampilan', icon: SettingsIcon },
    { id: 'data', label: 'Data Lokal', icon: Database },
    { id: 'pintasan', label: 'Pintasan', icon: Menu },
    { id: 'tentang', label: 'Tentang NORTH', icon: BookOpen },
  ];

  return <div className="settingsOuter">
    <button type="button" className="backPill" onClick={() => setView('chat')}><ArrowLeft size={15} /> Kembali ke Chat</button>
    <div className="settingsPanel">
      <aside className="settingsNav">
        <h2>Pengaturan</h2>
        {tabs.map(t => { const Icon = t.icon; return <button key={t.id} type="button" className={'settingsTab' + (tab === t.id ? ' on' : '')} onClick={() => setTab(t.id)}><Icon size={16} /> {t.label}</button>; })}
      </aside>
      <section className="settingsBody">
        {tab === 'umum' && <>
          <h2>Umum</h2>
          <p className="mut">Atur bahasa, tampilan, dan perilaku aplikasi.</p>
          <div className="settingRow"><span>Bahasa antarmuka</span>
            <select value={draft.language || 'id'} onChange={e => update({ language: e.target.value })}>
              <option value="id">Bahasa Indonesia</option><option value="en">English</option>
            </select>
          </div>
          <div className="settingRow"><span>Tema tampilan</span>
            <div className="segmented segmentedCompact">
              {['Terang', 'Gelap', 'Sistem'].map(t => <button key={t} type="button" className={draft.theme === t ? 'on' : ''} onClick={() => update({ theme: t })}>{t}</button>)}
            </div>
          </div>
          <div className="settingRow"><span>Latar belakang</span>
            <span className="row" style={{ position: 'relative' }}>
              <span className="pill light">{bgLabel}</span>
              <button type="button" className="miniBtn" onClick={() => setBgOpen(o => !o)}>Ubah</button>
              {bgOpen && <div className="pop bgPop">
                {bgOptions.map(o => <button key={o.id} type="button" className={'pick' + (bgLabel === o.id ? ' on' : '')} onClick={() => { update({ background: o.id }); setBgOpen(false); }}>
                  <span className={'dot' + (bgLabel === o.id ? ' live' : '')} /> {o.label}
                </button>)}
              </div>}
            </span>
          </div>
          <label className="settingRow"><span>Lanjutkan percakapan terakhir saat dibuka</span>
            <input type="checkbox" checked={draft.autoContinue !== false} onChange={e => update({ autoContinue: e.target.checked })} />
          </label>
          <label className="settingRow"><span>Simpan otomatis riwayat chat lokal</span>
            <input type="checkbox" checked={draft.autoSave} onChange={e => update({ autoSave: e.target.checked })} />
          </label>
          <label className="settingRow"><span>Efek suara halus saat kuis selesai</span>
            <input type="checkbox" checked={draft.sound} onChange={e => update({ sound: e.target.checked })} />
          </label>
        </>}

        {tab === 'provider' && <>
          <h2>Penyedia AI</h2>
          <p className="mut">BYOK — API key hanya di perangkat ini.</p>
          {activeProvider ? <div className="providerSummary"><span><b>{providerDisplayName(activeProvider)}</b><br /><span className="mut">{activeProvider.model || 'Model belum dipilih'}</span></span><span className="pill light">Aktif</span></div> : <p className="mut">Belum ada penyedia aktif.</p>}
          <button type="button" className="primary" onClick={() => setView('setup')}>Kelola penyedia & API key</button>
        </>}

        {tab === 'tampilan' && <>
          <h2>Tampilan</h2>
          <p className="mut">Atur tampilan aplikasi agar nyaman dipakai.</p>
          <div className="settingRow"><span>Tema tampilan</span>
            <div className="segmented segmentedCompact">
              {['Terang', 'Gelap', 'Sistem'].map(t => <button key={t} type="button" className={draft.theme === t ? 'on' : ''} onClick={() => update({ theme: t })}>{t}</button>)}
            </div>
          </div>
          <div className="settingRow"><span>Latar belakang</span>
            <span className="row" style={{ position: 'relative' }}>
              <span className="pill light">{bgLabel}</span>
              <button type="button" className="miniBtn" onClick={() => setBgOpen(o => !o)}>Ubah</button>
              {bgOpen && <div className="pop bgPop">
                {bgOptions.map(o => <button key={o.id} type="button" className={'pick' + (bgLabel === o.id ? ' on' : '')} onClick={() => { update({ background: o.id }); setBgOpen(false); }}>
                  <span className={'dot' + (bgLabel === o.id ? ' live' : '')} /> {o.label}
                </button>)}
              </div>}
            </span>
          </div>
          <label className="settingRow"><span>Animasi gerakan</span>
            <input type="checkbox" checked={draft.animations} onChange={e => update({ animations: e.target.checked })} />
          </label>
          <p className="mut tiny" style={{ marginTop: 14 }}>Matikan animasi bila kamu lebih nyaman dengan UI statis atau perangkatkuat.</p>
        </>}

        {tab === 'data' && <>
          <h2>Data Lokal</h2>
          <p className="mut">Chat, profil, progres, roadmap, penyedia, dan API key tersimpan di localStorage perangkat ini. Tidak ada server NORTH.</p>
          <div className="dataGrid">
            <section className="glassSoft"><h3><Database size={17} /> Penyedia</h3><p className="mut small">{providers.length} penyedia tersimpan</p></section>
            <section className="glassSoft"><h3><BookOpen size={17} /> Percakapan</h3><p className="mut small">{convs.length} percakapan</p></section>
            <section className="glassSoft"><h3><Compass size={17} /> Progres</h3><p className="mut small">{progress.xp || 0} XP · {progress.quizTotal || 0} soal</p></section>
          </div>
          <div className="row" style={{ marginTop: 16 }}>
            <button type="button" className="primary" onClick={onOpenData}>Buka Data lokal</button>
          </div>
        </>}

        {tab === 'pintasan' && <>
          <h2>Pintasan</h2>
          <p className="mut">Kombinasi keyboard yang bisa dipakai di aplikasi.</p>
          <div className="shortcutList">
            <div className="shortcutRow"><span>Kirim pesan</span><span className="keys"><kbd>Ctrl</kbd><span className="plus">+</span><kbd>Enter</kbd></span></div>
            <div className="shortcutRow"><span>Tutup modal / kembali ke chat</span><span className="keys"><kbd>Esc</kbd></span></div>
            <div className="shortcutRow"><span>Fokus kolom pesan</span><span className="keys"><kbd>Ctrl</kbd><span className="plus">+</span><kbd>K</kbd></span></div>
          </div>
          <p className="mut tiny" style={{ marginTop: 14 }}>Di macOS, gunakan ⌘ sebagai pengganti Ctrl.</p>
        </>}

        {tab === 'tentang' && <>
          <h2>Tentang NORTH</h2>
          <p className="mut">NORTH v{appVersion} — tutor belajar pribadi dengan renderer Markdown + LaTeX, kuis slide interaktif, dan roadmap belajar tersimpan. Dibangun dengan Tauri + React + Vite + Rust.</p>
          <div className="glassSoft" style={{ marginTop: 14 }}>
            <p><b>Lisensi</b> <span className="mut">MIT</span></p>
            <p style={{ marginTop: 6 }}><b>Kode</b> <a href="https://github.com/Al-Ghifari-ai/NORTH" target="_blank" rel="noreferrer">github.com/Al-Ghifari-ai/NORTH</a></p>
          </div>
        </>}

        <div className="settingsFoot">
          <span className="mut tiny"><Lock size={12} /> Data tersimpan lokal di perangkat.</span>
          <button type="button" className="primary" onClick={save}>
            {savedFlash ? <><Check size={15} /> Tersimpan</> : <><Save size={15} /> Simpan</>}
          </button>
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
  const [profileDraft, setProfileDraft] = useState(() => profile ? profileDraftFrom(profile) : null);
  const [range, setRange] = useState(7);
  const [systemDark, setSystemDark] = useState(false);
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

  useEffect(() => { let cancelled = false; getVersion().then(v => { if (!cancelled && v) setAppVersion(String(v).replace(/-(\d+)$/, '.$1')); }).catch(() => {}); return () => { cancelled = true; }; }, []);
  useEffect(() => { function onDocClick(e) { if (!showModels) return; if (!e.target.closest('.providerPopWrap')) setShowModels(false); } document.addEventListener('click', onDocClick); return () => document.removeEventListener('click', onDocClick); }, [showModels]);

  const activeProvider = useMemo(() => providers.find(p => p.id === activeId) || providers[0] || null, [providers, activeId]);
  const activeConv = useMemo(() => convs.find(c => c.id === activeConvId) || convs[0] || null, [convs, activeConvId]);
  const activeRoadmap = activeConv ? roadmaps[activeConv.id] || null : null;

  useEffect(() => { store.setProviders(providers); }, [providers]);
  useEffect(() => { if (activeId) store.setActiveProviderId(activeId); }, [activeId]);
  useEffect(() => { store.setProfile(profile); }, [profile]);
  useEffect(() => { if (settings.autoSave !== false) store.setConversations(convs); }, [convs, settings.autoSave]);
  useEffect(() => { if (activeConvId) store.setActiveConvId(activeConvId); }, [activeConvId]);
  useEffect(() => { store.setRoadmaps(roadmaps); }, [roadmaps]);
  useEffect(() => { store.setProgress(progress); }, [progress]);
  useEffect(() => { store.setSettings(settings); }, [settings]);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => setSystemDark(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    const el = document.querySelector('.app');
    if (!el) return;
    const dark = settings.theme === 'dark' || (settings.theme === 'system' && systemDark);
    el.classList.toggle('dark', dark);
    el.classList.toggle('no-anim', settings.animations === false);
    el.dataset.bg = settings.background === 'Senja' ? 'sunset' : settings.background === 'Samar' ? 'minimal' : 'sky';
  }, [settings.theme, settings.background, settings.animations, systemDark]);
  useEffect(() => { if (!activeConvId && convs[0]) setActiveConvId(convs[0].id); }, [convs, activeConvId]);
  useEffect(() => { if (activeProvider && !activeId) setActiveId(activeProvider.id); }, [activeProvider, activeId]);
  useEffect(() => { const el = scrollRef.current; if (el) el.scrollTop = el.scrollHeight; }, [activeConv?.messages?.length, view, busy, activeConv?.messages?.[activeConv?.messages?.length - 1]?.content]);
  useEffect(() => { if (notice) { const t = setTimeout(() => setNotice(''), 4200); return () => clearTimeout(t); } }, [notice]);
  useEffect(() => {
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (view === 'chat') { e.preventDefault(); inputRef.current?.focus(); }
      }
      if (e.key === 'Escape' && (view === 'settings' || view === 'setup' || view === 'saved')) setView('chat');
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [view]);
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
      if (msgs[i]?.streaming) msgs[i] = { ...msgs[i], content: stripReasoningText(accumulated, true) };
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

      const safeReply = stripReasoningText(reply, false);
      const { roadmap: parsedRoadmap, text: cleanText } = extractRoadmap(safeReply);
      if (parsedRoadmap) setRoadmaps(prev => ({ ...prev, [convId]: parsedRoadmap }));

      const parsed = extractJSON(cleanText);
      const maybeQuiz = parsed && (parsed.quiz || Array.isArray(parsed.questions)) && /^\s*\{/.test(cleanText) ? normalizeQuiz(parsed) : null;

      const finalMsg = maybeQuiz
        ? { role: 'assistant', content: '', quiz: maybeQuiz, at: Date.now(), meta: { ttftMs: ttft, totalMs } }
        : { role: 'assistant', content: cleanText || safeReply, roadmap: parsedRoadmap ? true : undefined, at: Date.now(), meta: { ttftMs: ttft ? ttft : totalMs, totalMs } };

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

  function completeQuiz(convId, msgIndex, quiz, answers, elapsedMs = 0) {
    const key = convId + ':' + msgIndex;
    if (scoringRef.current.has(key)) return;
    scoringRef.current.add(key);
    patchMessage(convId, msgIndex, m => m.quiz ? { ...m, quiz: { ...m.quiz, done: true, scored: true, progress: { index: m.quiz.progress?.index ?? 0, answers } } } : m);
    const minutes = Math.max(0, Math.round((elapsedMs || 0) / 60000));
    const correctCount = quiz.questions.filter((q, i) => answers[i] === q.correctIndex).length;
    setProgress(prev => {
      let p = { ...prev, xp: prev.xp || 0, quizTotal: prev.quizTotal || 0, quizCorrect: prev.quizCorrect || 0, topics: { ...(prev.topics || {}) }, mistakes: [...(prev.mistakes || [])], saved: [...(prev.saved || [])] };
      quiz.questions.forEach((q, i) => {
        const ok = answers[i] === q.correctIndex;
        p.quizTotal += 1;
        if (ok) { p.quizCorrect += 1; p.xp += 10; } else { p.xp += 2; p.mistakes.push({ question: q.question, topic: q.topic || quiz.topic || 'Umum', at: Date.now() }); p.mistakes = p.mistakes.slice(-50); }
        const topic = q.topic || quiz.topic || 'Umum';
        const t = p.topics[topic] || { seen: 0, correct: 0 };
        t.seen += 1;
        if (ok) t.correct += 1;
        t.minutes = (t.minutes || 0) + minutes;
        t.updatedAt = new Date().toISOString();
        const acc = Math.round((t.correct / t.seen) * 100);
        t.progress = Math.round((t.progress ?? acc) * 0.35 + acc * 0.65);
        p.topics[topic] = t;
      });
      p.saved.push({ id: uid(), title: quiz.title, topic: quiz.topic, score: correctCount, total: quiz.questions.length, createdAt: Date.now() });
      if (p.saved.length > 50) p.saved = p.saved.slice(-50);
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
    if (settings.sound !== false) playChime();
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

  function saveProfileDraft() {
    if (!profileDraft) return;
    const next = {
      ...profile,
      ...profileDraft,
      interests: profileDraft.interests || [],
      interests2: [],
      style: profileDraft.style,
      pace: profileDraft.pace,
      checkUnderstanding: profileDraft.checkUnderstanding,
      analogies: profileDraft.analogies,
      language: profileDraft.language,
      custom: profileDraft.custom?.trim() || undefined,
      depth: profileDraft.style === 'Ringkas' ? 'Ringkas & praktis' : profileDraft.style === 'Mendalam' ? 'Mendalam — detail & mekanisme' : 'Seimbang — paham konsep + contoh',
    };
    setProfile(next);
    setProfileDraft(profileDraftFrom(next));
    setSettings(s => ({ ...s, language: next.language || 'id' }));
    setNotice('Profil belajar dan preferensi tersimpan.');
  }

  const accuracy = progress.quizTotal ? Math.round(100 * progress.quizCorrect / progress.quizTotal) : 0;
  const headerTitle = view === 'chat' ? 'NORTH — ' + (activeConv?.title || 'Tutor Belajar Pribadi') : view === 'profile' || view === 'onboarding' ? 'NORTH — Profil Belajar' : view === 'progress' ? 'NORTH — Progres Belajar' : view === 'setup' ? 'NORTH — Penyedia AI' : view === 'settings' ? 'NORTH — Pengaturan' : view === 'data' ? 'NORTH — Data Lokal' : 'NORTH';
  const activeMessages = activeConv?.messages || [];
  const lastMsg = activeMessages[activeMessages.length - 1];
  const showNextOptions = view === 'chat' && activeProvider && lastMsg && lastMsg.role === 'assistant' && !lastMsg.quiz && !lastMsg.streaming && !busy && String(lastMsg.content || '').trim().length > 0;
  const nextRoadmapDay = activeRoadmap ? Number(activeRoadmap.currentDay || 1) : null;



  useEffect(() => { if (view !== 'chat' && scrollRef.current) scrollRef.current.scrollTop = 0; }, [view]);

  if (view === 'welcome') {
    return <WelcomeScreen appVersion={appVersion} settings={settings} setSettings={setSettings} onContinue={() => {
      if (providers.length === 0) setView('setup');
      else if (!profile) setView('onboarding');
      else { setShowSidebar(true); setView('chat'); }
    }} />;
  }

  const bare = !profile && (view === 'onboarding' || view === 'setup');

  return <div className="app" data-view={view}>
    {!bare && <Sidebar mini={!showSidebar}
      view={view} setView={setView} convs={convs} activeConv={activeConv}
      onNewConv={newConv} onDeleteConv={deleteConv} onSelectConv={selectConv}
      onOpenSetup={() => setView('setup')} onOpenData={() => setView('data')} onOpenSettings={() => setView('settings')}
      onCollapse={() => setShowSidebar(v => !v)}
    />}

    <div className="main">
      {!bare && <header className="top">
        <strong className="topTitle">{headerTitle}</strong>
        <span className="grow" />
        {view === 'profile' ? (
          <div className="headerActions">
            <button type="button" className="softBtn" onClick={() => setView('onboarding')}><RotateCcw size={15} /> Ulangi Onboarding</button>
            <button type="button" className="primary" onClick={saveProfileDraft}><Check size={15} /> Simpan</button>
          </div>
        ) : (<>
          {view === 'progress' && <button type="button" className="providerPill rangePill" onClick={() => setRange(r => r === 7 ? 30 : r === 30 ? 0 : 7)}>
            <CalendarDays size={15} /> {range === 0 ? 'Semua waktu' : range + ' Hari Terakhir'} <ChevronDown size={14} />
          </button>}
          {activeProvider && <div className="providerPopWrap" style={{ position: 'relative' }}>
            <button type="button" className="providerPill" onClick={() => setShowModels(s => !s)}>
              <Sparkles size={15} /> <b>{providerDisplayName(activeProvider)}</b>
              <span className="mut">· {activeProvider.model ? shortModel(activeProvider.model) : 'Bebas'}</span>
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
        </>)}
      </header>}

      {err && <div className="banner err" role="alert"><span>{err}</span><button type="button" className="linkBtn" onClick={() => setErr('')}>Tutup</button></div>}
      {notice && <div className="banner ok">{notice}</div>}

      <div className="scroll" ref={scrollRef}>
        {view === 'setup' && <ProviderPanel providers={providers} setProviders={setProviders} activeId={activeId} setActiveId={setActiveId} setNotice={setNotice} setErr={setErr} onDone={(savedProvider) => {
          const hasModel = Boolean((savedProvider?.model || activeProvider?.model || '').trim());
          if (!profile) setView('onboarding');
          else if (hasModel) { setShowSidebar(true); setView('chat'); }
          else setView('setup');
        }} />}

        {view === 'onboarding' && <Onboarding profile={profile} setProfile={(p) => { setProfile(p); setProfileDraft(profileDraftFrom(p)); setNotice('Profil belajar tersimpan.'); }} onDone={(final) => { setProfile(final); setProfileDraft(profileDraftFrom(final)); setShowSidebar(true); setView('chat'); }} />}

        {view === 'profile' && <ProfileView draft={profileDraft} setDraft={setProfileDraft} settings={settings} setSettings={setSettings} setView={setView} setNotice={setNotice} />}

        {view === 'settings' && <SettingsView settings={settings} setSettings={setSettings} activeProvider={activeProvider} setView={setView} appVersion={appVersion} providers={providers} progress={progress} convs={convs} onOpenData={() => setView('data')} />}

        {view === 'progress' && <ProgressView progress={progress} profile={profile} accuracy={accuracy} roadmap={activeRoadmap} setView={setView} onQuiz={(topic) => { setView('chat'); startQuiz(topic); }} range={range} />}

        {view === 'saved' && <SavedMaterialsView progress={progress} setProgress={setProgress} setView={setView} onQuiz={(topic) => { setView('chat'); startQuiz(topic); }} />}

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
                        onComplete={(quiz, answers, elapsedMs) => completeQuiz(activeConv.id, i, quiz, answers, elapsedMs)} />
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

      {view === 'chat' && activeProvider && profile && <form className="comp" onSubmit={e => { e.preventDefault(); sendChat(); }} onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); sendChat(); } }}>
        <input ref={inputRef} value={input} onChange={e => setInput(e.target.value)} placeholder="Tanya NORTH apa saja..." aria-label="Pesan untuk NORTH" />
        <button type="submit" className="sendBtn" disabled={busy || quizBusy || !input.trim()} aria-label="Kirim"><ArrowRight size={18} /></button>
      </form>}
    </div>
  </div>;
}
