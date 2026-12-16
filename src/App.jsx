import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getVersion } from '@tauri-apps/api/app';
const APP_VERSION_FALLBACK = '0.5.7';
import { PROVIDER_TEMPLATES, PROVIDER_DISPLAY_NAMES, providerDisplayName, newProviderFromTemplate, testConnection, chatCompletion, chatWithRetry, webSearch, extractJSON, isCustomProvider, isLocalProvider, pickDefaultModel } from './providers.js';
import { store, defaultProgress, touchStudy } from './storage.js';
import { CATEGORIES, ONBOARDING, buildSystemPrompt, normalizeQuiz } from './prompts.js';

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const today = () => new Date().toISOString().slice(0,10);
function conversationTitle(messages, fallback){
  const first = (messages||[]).find(m=>m.role==='user')?.content;
  const text = String(first||'').replace(/\s+/g,' ').trim();
  if(text) return text.length<=72 ? text : text.slice(0,72).replace(/\s+\S*$/,'').trim() || text.slice(0,72);
  const old = String(fallback||'').replace(/\s+/g,' ').trim();
  return old && old.length>2 ? old : 'Percakapan baru';
}
const fmtMin = m => { m=Math.round(m||0); return m>=60 ? Math.floor(m/60)+' jam '+String(m%60).padStart(2,'0')+' mnt' : m+' menit' };
// Light markdown: **bold**, `code`, - bullets, paragraphs. No heading soup. Escapes HTML first.
// Light markdown renderer. Input is HTML-escaped before any tags are added,
// so model output cannot inject markup (strong/em/code/lists only).
function renderMD(text){
  if(!text) return null;
  const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const inline = s => esc(s)
    .replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')
    .replace(/`([^`]+)`/g,'<code>$1</code>')
    .replace(/\*([^*]+)\*/g,'<em>$1</em>');
  const lines = String(text).split(/\n+/).map(x=>x.trimEnd());
  const blocks=[]; let ul=[];
  const flush=()=>{ if(ul.length){ blocks.push('<ul>'+ul.map(i=>'<li>'+inline(i)+'</li>').join('')+'</ul>'); ul=[]; } };
  for(const ln of lines){
    const t=ln.trim();
    if(!t){ flush(); continue; }
    if(/^[-•]\s+/.test(t)){ ul.push(t.replace(/^[-•]\s+/,'')); continue; }
    const num=t.match(/^\d+[.)]\s+(.*)$/);
    flush();
    if(num) blocks.push('<p>'+inline(num[0])+'</p>');
    else blocks.push('<p>'+inline(t)+'</p>');
  }
  flush();
  return <div dangerouslySetInnerHTML={{__html:blocks.join('')}} />;
}

function QuizCard({quiz, onAnswer}){
  const [picked,setPicked]=useState({});
  const [done,setDone]=useState(false);
  const letters=['A','B','C','D'];
  const total=quiz.questions.length;
  const correctCount=quiz.questions.filter((q,i)=>picked[i]===q.correctIndex).length;
  const choose=(qi,oi)=>{
    if(done) return;
    const next={...picked,[qi]:oi}; setPicked(next);
    if(Object.keys(next).length===total){ setDone(true); onAnswer && onAnswer(quiz,next); }
  };
  return <div className="quiz">
    <div className="mut" style={{marginBottom:6}}>{quiz.title||'Kuis'} — {total} soal, klik A/B/C/D.</div>
    {quiz.questions.map((q,qi)=>(
      <div key={qi} className="q">
        <p><strong>{qi+1}. {q.question}</strong> <span className="mut">({q.difficulty} · {q.topic})</span></p>
        <div className="qopts">{q.options.map((o,oi)=>{
          const isPicked=picked[qi]===oi; const isCorrect=oi===q.correctIndex;
          let cls='qbtn'; if(done&&isCorrect) cls+=' good'; else if(done&&isPicked&&!isCorrect) cls+=' bad'; else if(isPicked) cls+=' sel';
          return <button key={oi} className={cls} disabled={done} onClick={()=>choose(qi,oi)}><b>{letters[oi]}.</b> {o}</button>;
        })}</div>
        {done && <p className="mut" style={{marginTop:6}}>{picked[qi]===q.correctIndex?'Benar. ':'Kurang tepat. Jawaban benar: '+letters[q.correctIndex]+'. '}{q.explanation||''}</p>}
      </div>
    ))}
    {done && <p><strong>Skor {correctCount}/{total}</strong> — progres tersimpan. Minta kuis berikutnya langsung di chat.</p>}
  </div>
}

export default function App(){
  const [providers,setProviders]=useState(()=>store.getProviders());
  const [activeId,setActiveId]=useState(()=>store.getActiveProviderId());
  const [profile,setProfile]=useState(()=>store.getProfile());
  const [convs,setConvs]=useState(()=>{ const c=store.getConversations().map(x=>({...x,title:conversationTitle(x.messages,x.title)})); return c.length?c:[{id:uid(),title:'Percakapan baru',messages:[],createdAt:Date.now()}]; });
  const [activeConvId,setActiveConvId]=useState(()=>store.getActiveConvId());
  const [progress,setProgress]=useState(()=>{ const p=store.getProgress(); return {...defaultProgress(),...p}; });
  const [settings,setSettings]=useState(()=>store.getSettings());
  const [view,setView]=useState(()=>(store.getProfile() && store.getProviders().length>0) ? 'chat' : 'welcome');
  const [input,setInput]=useState('');
  const [busy,setBusy]=useState(false);
  const [busyStartedAt,setBusyStartedAt]=useState(0);
  const [busyElapsed,setBusyElapsed]=useState(0);
  const [err,setErr]=useState('');
  const [notice,setNotice]=useState('');
  const [showModels,setShowModels]=useState(false);
  const [quizBusy,setQuizBusy]=useState(false);
  const [showSidebar,setShowSidebar]=useState(false); // false sampai provider aktif
  const [showSettingsMenu,setShowSettingsMenu]=useState(false);
  const [appVersion,setAppVersion]=useState(APP_VERSION_FALLBACK);
  useEffect(()=>{ let cancelled=false; getVersion().then(v=>{ if(!cancelled && v) setAppVersion(String(v)); }).catch(()=>{}); return ()=>{cancelled=true}; },[]);
  // click outside to close settings menu
  useEffect(()=>{
    function onDocClick(e){
      if(!showSettingsMenu) return;
      const target = e.target;
      if(!target.closest('.settingsMenuWrapper')) setShowSettingsMenu(false);
    }
    document.addEventListener('click',onDocClick);
    return ()=>document.removeEventListener('click',onDocClick);
  },[showSettingsMenu]);
  const scrollRef=useRef(null);
  const inputRef=useRef(null);

  const activeProvider = useMemo(()=> providers.find(p=>p.id===activeId) || providers[0] || null, [providers,activeId]);
  const activeConv = useMemo(()=> convs.find(c=>c.id===activeConvId) || convs[0] || null, [convs,activeConvId]);

  useEffect(()=>{ store.setProviders(providers) },[providers]);
  useEffect(()=>{ if(activeId) store.setActiveProviderId(activeId) },[activeId]);
  useEffect(()=>{ store.setProfile(profile) },[profile]);
  useEffect(()=>{ store.setConversations(convs) },[convs]);
  useEffect(()=>{ if(activeConvId) store.setActiveConvId(activeConvId) },[activeConvId]);
  useEffect(()=>{ store.setProgress(progress) },[progress]);
  useEffect(()=>{ store.setSettings(settings) },[settings]);
  useEffect(()=>{ if(!activeConvId && convs[0]) setActiveConvId(convs[0].id) },[convs,activeConvId]);
  useEffect(()=>{ if(activeProvider && !activeId) setActiveId(activeProvider.id) },[activeProvider,activeId]);
  useEffect(()=>{ const el=scrollRef.current; if(el) el.scrollTop=el.scrollHeight },[activeConv?.messages?.length, view, busy]);
  useEffect(()=>{ if(notice){ const t=setTimeout(()=>setNotice(''),4000); return ()=>clearTimeout(t) } },[notice]);
  useEffect(()=>{
    if(!busy){ setBusyElapsed(0); return undefined; }
    if(!busyStartedAt) setBusyStartedAt(Date.now());
    setBusyElapsed(Math.max(0, Math.floor((Date.now()-(busyStartedAt||Date.now()))/1000)));
    const t=setInterval(()=>setBusyElapsed(Math.max(0, Math.floor((Date.now()-(busyStartedAt||Date.now()))/1000))),500);
    return ()=>clearInterval(t);
  },[busy,busyStartedAt]);

  // Auto-sync HANYA untuk Custom (endpoint bebas seperti localhost:20128).
  // Provider bawaan menentukan modelnya sendiri dari /models saat dihubungkan;
  // tidak ada pilihan model manual di UI.
  useEffect(()=>{
    if(!activeProvider || !isCustomProvider(activeProvider)) return;
    const baseUrl = activeProvider.baseUrl;
    if(!baseUrl) return;
    const providerId = activeProvider.id;
    const currentModel = activeProvider.model;
    const knownModels = Array.isArray(activeProvider.models) ? activeProvider.models : [];
    const needsSync = !knownModels.length || (currentModel && !knownModels.includes(currentModel));
    if(!needsSync) return;
    let cancelled = false;
    (async ()=>{
      try{
        const refreshedProvider = providers.find(p=>p.id===providerId) || activeProvider;
        const r = await testConnection(refreshedProvider);
        if(cancelled || !r.models?.length) return;
        setProviders(prev=>prev.map(p=>{
          if(p.id!==providerId) return p;
          const selected = pickDefaultModel(r.models, p.model);
          if(JSON.stringify(p.models||[])===JSON.stringify(r.models) && p.model===selected) return p;
          return {...p, models:r.models, model:selected};
        }));
        setNotice('Daftar model Custom diperbarui.');
      }catch(e){ /* tetap bisa diedit di Penyedia AI bila refresh gagal */ }
    })();
    return ()=>{ cancelled = true; };
  },[activeProvider?.id, activeProvider?.baseUrl, activeProvider?.model, providers]);

  // Welcome selalu tampil saat aplikasi dibuka. Routing lanjutannya ditangani onContinue di WelcomeScreen.

  // Show sidebar after provider + profile ready
  useEffect(()=>{
    if(activeProvider && profile && view==='chat') setShowSidebar(true);
  },[activeProvider, profile, view]);

  function saveConvs(nextConvs, convId, nextMessages){
    const list = nextConvs.map(c=> c.id===convId? {...c, messages: nextMessages, title: conversationTitle(nextMessages)} : c);
    setConvs(list);
  }
  function patchConv(convId, updater){
    setConvs(prev=>prev.map(c=> c.id===convId? updater({...c}) : c));
  }

  const systemPrompt = useMemo(()=>buildSystemPrompt(profile, progress),[profile,progress]);

  async function maybeSearch(userText){
    if(!settings.searchEnabled) return [];
    const need = /\b(terbaru|hari ini|kemarin|minggu ini|bulan ini|harga|berita|news|latest|current|202[4-9]|2026)\b/i.test(userText)
      || /riset|teliti|cari(?:kan)? (?:di )?web|verifikasi|fakta terbaru/i.test(userText);
    if(!need) return [];
    const r = await webSearch(userText, 5);
    return r;
  }

  async function sendChat(textOverride){
    const text=(textOverride??input).trim();
    if(!text || busy) return;
    if(!activeProvider){ setErr('Belum ada provider AI. Tambah provider dulu di menu Penyedia.'); setView('setup'); return; }
    setErr(''); setNotice('');
    const convId = activeConvId || convs[0]?.id;
    if(!convId) return;
    const userMsg={role:'user',content:text,at:Date.now()};
    const baseMessages=[...(activeConv?.messages||[]), userMsg];
    patchConv(convId, c=>({...c, messages:baseMessages, title: conversationTitle(baseMessages)}));
    setInput(''); setBusy(true); setBusyStartedAt(Date.now()); setBusyElapsed(0);
    try{
      const sources = await maybeSearch(text).catch(()=>[]);
      const sys = buildSystemPrompt(profile, progress) + (sources.length? '\n\nSumber web (Wikipedia ID+EN via API, pakai hanya bila relevan, sebut URL apa adanya, jangan karang sumber lain):\n'+sources.map((s,i)=>(i+1)+'. '+s.title+' — '+s.url+'\n'+(s.snippet||'')).join('\n') : '');
      const history = baseMessages.slice(-12).map(m=>({role:m.role, content: typeof m.content==='string'?m.content:JSON.stringify(m.content)}));
      const wantsQuiz = /kuis|quiz|latihan soal|uji (?:saya|pemahaman)/i.test(text);
      const reply = await chatWithRetry(activeProvider, history, {system:sys, maxTokens:1800});
      const parsed = extractJSON(reply);
      const quiz = (parsed && (parsed.quiz||parsed.questions)) ? normalizeQuiz(parsed) : null;
      const assistantMsg = quiz
        ? {role:'assistant', content:'', quiz, at:Date.now()}
        : {role:'assistant', content:reply, at:Date.now()};
      patchConv(convId, c=>({...c, messages:[...baseMessages, assistantMsg]}));
      setProgress(prev=>touchStudy(prev, today()));
    }catch(e){
      const msg = String(e?.message||e||'Gagal menghubungi AI');
      let friendly = msg;
      if(!activeProvider.model){
        friendly = providerDisplayName(activeProvider)+' belum punya model terpilih. Buka Penyedia AI, klik Ubah, lalu Ambil model atau isi nama model.';
      }
      else if(/fetch|network|Failed to fetch/i.test(msg)) {
        friendly = 'Tidak bisa menjangkau '+providerDisplayName(activeProvider)+'. Untuk model '+(activeProvider.model||'-')+', periksa internet, alamat endpoint, dan apakah server provider sedang berjalan. Tombol Tes di Penyedia AI memakai endpoint yang sama untuk diagnosis.';
      }
      else if(/401|403|unauthorized|invalid.*key|authentication/i.test(msg)) friendly = 'API key salah/expired — periksa key di menu Penyedia, lalu Tes koneksi.';
      else if(/429|rate.limit|quota/i.test(msg)) friendly = 'Kuota habis / rate limit — tunggu atau upgrade plan penyedia.';
      else if(/model|not found|404/i.test(msg)) friendly = 'Model tidak ditemukan — di menu Penyedia, klik Ambil model lalu pilih yang tersedia untuk '+providerDisplayName(activeProvider)+'.';
      else if(/CORS|cross.origin/i.test(msg)) friendly = 'Koneksi browser ditolak provider. Di v0.4 request provider lewat backend aplikasi; bila masih gagal, periksa alamat endpoint dan status server provider.';
      else friendly = msg + ' — cek API key, model, kuota, dan internet. Di menu Penyedia ada tombol Tes untuk diagnosis.';
      setErr(friendly);
      patchConv(convId, c=>({...c, messages:baseMessages}));
    }finally{ setBusy(false); setBusyStartedAt(0); setBusyElapsed(0); setTimeout(()=>inputRef.current?.focus(),60); }
  }

  async function requestQuiz(topicText){
    const rawTopic = String(topicText||'').trim();
    if(!activeProvider){ setErr('Pilih provider dulu di menu Penyedia AI.'); setView('setup'); return; }
    if(!activeProvider.model){ setErr(providerDisplayName(activeProvider)+' belum punya model terpilih. Buka Penyedia AI untuk memilih model.'); setView('setup'); return; }
    const chatHasUserText = (activeConv?.messages||[]).some(m=>m.role==='user' && String(m.content||'').trim());
    const topic = rawTopic || (profile?.interests?.[0]||'materi terakhir');
    setQuizBusy(true); setErr(''); setNotice(chatHasUserText ? 'NORTH sedang membuat kuis tentang '+topic+'…' : 'NORTH sedang membuat kuis tentang '+topic+'…');
    setView('chat'); setShowSidebar(true);
    try{
      const sys=buildSystemPrompt(profile,progress);
      const prompt='Buatkan kuis 5 soal multiple-choice tentang "'+topic+'" sesuai level user. Balas HANYA JSON: {"title":"...","questions":[{"question":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"...","difficulty":"mudah","topic":"..."}]} . Tepat 4 pilihan, tepat 1 benar, acak posisi jawaban benar, cocok dengan materi.';
      const raw=await chatWithRetry(activeProvider,[{role:'user',content:prompt}],{system:sys,maxTokens:2200,jsonMode:true});
      const quiz=normalizeQuiz(extractJSON(raw));
      if(!quiz) throw new Error('Model '+providerDisplayName(activeProvider)+' tidak mengembalikan JSON kuis yang valid. Coba model lain atau klik Buat kuis lagi. Balasan model: '+String(raw||'').slice(0,260));
      const convId=activeConvId||convs[0]?.id;
      if(!convId) throw new Error('Percakapan aktif tidak ditemukan. Buat Chat baru lalu coba lagi.');
      patchConv(convId, c=>({...c, messages:[...(c.messages||[]), {role:'assistant',content:'Kuis '+quiz.title+' siap. Kerjakan di bawah ini ya.',quiz,at:Date.now()}]}));
      setNotice('Kuis '+quiz.title+' dibuat. Lihat di chat.');
    }catch(e){
      const detail = String(e?.message||e||'Gagal membuat kuis');
      const friendly = detail.includes('JSON kuis') ? detail : 'Gagal membuat kuis: '+detail+'. Periksa model/kuota di Penyedia AI, lalu coba lagi.';
      setErr(friendly);
      setNotice('');
    }
    finally{ setQuizBusy(false) }
  }

  function handleQuizAnswer(quiz, picked){
    setProgress(prev=>{
      let p={...prev, xp:(prev.xp||0), quizTotal:(prev.quizTotal||0), quizCorrect:(prev.quizCorrect||0), topics:{...(prev.topics||{})}, mistakes:[...(prev.mistakes||[])]};
      quiz.questions.forEach((q,i)=>{
        const ok=picked[i]===q.correctIndex;
        p.quizTotal+=1; if(ok){ p.quizCorrect+=1; p.xp+=10; } else { p.xp+=2; p.mistakes.push({question:q.question, topic:q.topic, at:Date.now()}); p.mistakes=p.mistakes.slice(-50); }
        const t=p.topics[q.topic]||{seen:0,correct:0}; t.seen+=1; if(ok)t.correct+=1; p.topics[q.topic]=t;
      });
      p=touchStudy(p,today());
      const acc=p.quizTotal? (p.quizCorrect/p.quizTotal):0;
      const badges=new Set(p.badges||[]);
      if(p.quizTotal>=1) badges.add('quiz-pertama');
      if(acc>=0.8&&p.quizTotal>=10) badges.add('akurasi-80');
      if((p.xp||0)>=500) badges.add('xp-500');
      if((p.streakDays||0)>=7) badges.add('streak-7');
      p.badges=[...badges];
      return p;
    });
    setNotice('Jawaban tersimpan. +XP masuk ke progres.');
  }

  function newConv(){
    const c={id:uid(),title:'Percakapan baru',messages:[],createdAt:Date.now()};
    setConvs(prev=>[c,...prev]); setActiveConvId(c.id); setView('chat'); setInput('');
  }
  function deleteConv(id){
    setConvs(prev=>{ const next=prev.filter(c=>c.id!==id); if(!next.length) return [{id:uid(),title:'Percakapan baru',messages:[],createdAt:Date.now()}]; if(activeConvId===id) setTimeout(()=>setActiveConvId(next[0].id),0); return next; });
  }

  const profileDone = !!profile;
  const accuracy = progress.quizTotal? Math.round(100*progress.quizCorrect/progress.quizTotal):0;

  if(view==='welcome'){
    return <WelcomeScreen appVersion={appVersion} settings={settings} setSettings={setSettings} onContinue={()=>{
      if(providers.length===0) setView('setup');
      else if(!profile) setView('onboarding');
      else { setShowSidebar(true); setView('chat'); }
    }} />;
  }

  return <div className="app">
    {showSidebar && <>
      <div className="side">
        <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
          <img className="logo" src="/logo.png" alt="" width="34" height="34" onError={e=>{e.currentTarget.style.display='none'}} />
          <h3 style={{margin:0}}>NORTH</h3>
        </div>
        <button className="pri" onClick={newConv}>+ Chat baru</button>
        <div className="settingsMenuWrapper" style={{position:'relative'}}>
          <button className="txt settingsMenuBtn" onClick={()=>setShowSettingsMenu(s=>!s)} aria-label="Menu pengaturan" style={{width:'100%',justifyContent:'space-between'}}>
            <span>⚙</span>
            <span className="mut" style={{fontSize:12}}>Pengaturan</span>
          </button>
          {showSettingsMenu && <div className="settingsMenu" style={{position:'absolute',left:0,top:'calc(100% + 4px)',right:0,zIndex:10,background:'#fff',border:'1px solid #E3EAF0',borderRadius:12,boxShadow:'0 8px 24px rgba(14,58,97,.12)',overflow:'hidden'}}>
            <button className={'pick'+(view==='chat'?' on':'')} onClick={()=>{setView('chat');setShowSettingsMenu(false)}} style={{width:'100%',textAlign:'left',padding:'10px 12px',background:'transparent',border:0,cursor:'pointer',fontSize:14,color:'#17395A'}}>Tutor chat</button>
            <button className={'pick'+(view==='setup'?' on':'')} onClick={()=>{setView('setup');setShowSettingsMenu(false)}} style={{width:'100%',textAlign:'left',padding:'10px 12px',background:'transparent',border:0,cursor:'pointer',fontSize:14,color:'#17395A'}}>Penyedia AI</button>
            <button className={'pick'+(view==='profile'||view==='onboarding'?' on':'')} onClick={()=>{setView('profile');setShowSettingsMenu(false)}} style={{width:'100%',textAlign:'left',padding:'10px 12px',background:'transparent',border:0,cursor:'pointer',fontSize:14,color:'#17395A'}}>Profil belajar</button>
            <button className={'pick'+(view==='progress'?' on':'')} onClick={()=>{setView('progress');setShowSettingsMenu(false)}} style={{width:'100%',textAlign:'left',padding:'10px 12px',background:'transparent',border:0,cursor:'pointer',fontSize:14,color:'#17395A'}}>Progres</button>
            <button className={'pick'+(view==='settings'?' on':'')} onClick={()=>{setView('settings');setShowSettingsMenu(false)}} style={{width:'100%',textAlign:'left',padding:'10px 12px',background:'transparent',border:0,cursor:'pointer',fontSize:14,color:'#17395A'}}>Pengaturan</button>
            <button className={'pick'+(view==='data'?' on':'')} onClick={()=>{setView('data');setShowSettingsMenu(false)}} style={{width:'100%',textAlign:'left',padding:'10px 12px',background:'transparent',border:0,cursor:'pointer',fontSize:14,color:'#17395A'}}>Data lokal</button>
          </div>}
        </div>
        <div className="convSection">
          <div className="convSectionHead"><span>Percakapan</span><span className="convCount">{convs.length}</span></div>
          <div className="trail convList">
            {convs.slice(0,14).map(c=>(
              <div key={c.id} className={'convItem'+(c.id===activeConv?.id?' on':'')}>
                <button className="convTitle" title={c.title||'Percakapan baru'} onClick={()=>{setActiveConvId(c.id);setView('chat')}}>{c.title||'Percakapan baru'}</button>
                <button className="convDelete" title="Hapus percakapan" aria-label="Hapus percakapan" onClick={()=>deleteConv(c.id)}>×</button>
              </div>
            ))}
          </div>
        </div>
        <div className="mut" style={{marginTop:'auto',fontSize:12}}>Data di perangkat ini. API key hanya lokal, jangan dibagikan.</div>
      </div>
    </>}

    <div className="main">
      <div className="top">
        <button className="burger" onClick={()=>setShowSidebar(s=>!s)} aria-label="Menu">☰</button>
        <strong>NORTH — tutor belajar pribadi</strong>
        <span className="grow" />
        {activeProvider && <div style={{position:'relative'}}>
          <button className="switch" onClick={()=>setShowModels(s=>!s)}>
            <span><b>{providerDisplayName(activeProvider)}</b><br/><span className="mut" style={{fontSize:12}}>
              {activeProvider.model ? activeProvider.model : 'Model tidak dipilih — klik untuk pilih'}
            </span></span><span>▾</span>
          </button>
          {showModels && <div className="pop" style={{right:0,top:'calc(100% + 8px)',width:320}}>
            {providers.map(p=>(
              <div key={p.id}>
                <button className={"pick"+(p.id===activeProvider.id?' on':'')} onClick={()=>{setActiveId(p.id);setShowModels(false)}} style={{width:'100%',textAlign:'left',display:'flex',alignItems:'center',gap:10,padding:'10px 12px'}}>
                  <span className="dot" style={{background:'#397EAD'}}></span>
                  <div>
                    <div><b>{providerDisplayName(p)}</b></div>
                    <div className="mut" style={{fontSize:12}}>{p.model || (isCustomProvider(p) ? 'Pilih model di Kelola penyedia' : 'Model otomatis dari provider')}</div>
                  </div>
                </button>
                {isCustomProvider(p) && p.models && p.models.length > 0 && p.id===activeProvider.id && (
                  <div style={{padding:'0 12px 8px'}}>
                    <select className="field" style={{width:'100%',fontSize:12}} value={p.model||''} onChange={e=>setProviders(prev=>prev.map(x=>x.id===p.id?{...x,model:e.target.value}:x))} onClick={e=>e.stopPropagation()}>
                      <option value="">— Pilih model —</option>
                      {p.models.map(m=><option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                )}
              </div>
            ))}
            <button className="pick" onClick={()=>{setShowModels(false);setView('setup')}}>+ Kelola penyedia…</button>
          </div>}
        </div>}
        <button onClick={()=>requestQuiz('')} disabled={quizBusy}>{quizBusy?'Membuat kuis…':'Buat kuis'}</button>
      </div>

      {err && <div className="banner err" role="alert">{err} <button className="txt" onClick={()=>setErr('')}>Tutup</button></div>}
      {notice && <div className="banner ok">{notice}</div>}

      <div className="scroll" ref={scrollRef}>
        {view==='setup' && <ProviderPanel providers={providers} setProviders={setProviders} activeId={activeId} setActiveId={setActiveId} setNotice={setNotice} setErr={setErr} onDone={(savedProvider)=>{
          const hasModel = Boolean((savedProvider?.model || activeProvider?.model || '').trim());
          if(!profile){ setView('onboarding'); }
          else if(hasModel){ setShowSidebar(true); setView('chat'); }
          else { setView('setup'); }
        }} />}
        {view==='onboarding' && <Onboarding profile={profile} setProfile={(p)=>{setProfile(p); setNotice('Profil belajar tersimpan.')}} onDone={()=>setView('chat')} />}
        {view==='profile' && <ProfileView profile={profile} setView={setView} />}
        {view==='settings' && <SettingsView settings={settings} setSettings={setSettings} activeProvider={activeProvider} setView={setView} />}
        {view==='progress' && <ProgressView progress={progress} profile={profile} accuracy={accuracy} setView={setView} />}
        {view==='data' && <DataView progress={progress} setProgress={setProgress} providers={providers} setProviders={setProviders} setNotice={setNotice} setErr={setErr} />}
        {view==='chat' && <>
          {!activeProvider && <div className="sheet">
            <h2>Hubungkan AI dulu</h2>
            <p className="mut">NORTH tidak punya AI bawaan. Tambahkan salah satu: OpenAI / Gemini / DeepSeek / OpenRouter / Ollama lokal / endpoint kompatibel lain. API key disimpan hanya di perangkat ini.</p>
            <p style={{marginTop:12}}><button className="pri" onClick={()=>setView('setup')}>Tambah penyedia AI</button></p>
          </div>}
          {activeProvider && !profileDone && <div className="sheet" style={{marginBottom:16}}>
            <h3>Satu langkah lagi: profil belajar</h3><p className="mut">Jawab ±10 pertanyaan singkat supaya tutor menyesuaikan penjelasan, durasi, dan kuis.</p>
            <p style={{marginTop:10}}><button className="pri" onClick={()=>setView('onboarding')}>Mulai onboarding</button></p>
          </div>}
          {activeProvider && <div className="col">
            {(activeConv?.messages||[]).length===0 && <div className="sheet">
              <h1>Mau belajar apa hari ini?</h1>
              <p className="mut" style={{marginTop:8}}>Tanya langsung. Contoh: “Jelaskan fotosintesis seolah saya kelas 9, lalu beri contoh.” Atau “Buat kuis 5 soal tentang pecahan.”</p>
              <div className="camps" style={{marginTop:14}}>{CATEGORIES.slice(0,8).map(c=>(
                <button key={c} className="camp" onClick={()=>sendChat('Ajari saya '+c+' dari dasar, bertahap dengan contoh.')}>{c}</button>
              ))}</div>
            </div>}
            {(activeConv?.messages||[]).map((m,i)=> m.role==='user'
              ? <div key={i} className="me msg">{m.content}</div>
              : <div key={i} className="ai msg">
                  {m.quiz ? <><p>{m.content}</p><QuizCard quiz={m.quiz} onAnswer={handleQuizAnswer} /></> : renderMD(m.content||'(kosong)')}
                  {m.content && m.content.length>400 && <div className="mut" style={{fontSize:12}}>Model: {activeProvider.model}</div>}
                </div>
            )}
            {busy && <div className="ai thinking" role="status"><span className="pulseDot" aria-hidden="true" />NORTH sedang berpikir… {busyElapsed} detik{busyElapsed>=20 ? ' — model besar/routing lambat, tetap tunggu atau berhenti lalu coba model lebih cepat' : ''}</div>}
          </div>}
        </>}
      </div>

      {view==='chat' && activeProvider && <form className="comp" onSubmit={e=>{e.preventDefault();sendChat()}}>
        <input ref={inputRef} value={input} onChange={e=>setInput(e.target.value)} placeholder={'Message NORTH… pakai '+(activeProvider.model||'model terpilih')} aria-label="Pesan untuk NORTH" />
        <div className="row" style={{padding:'0 6px 6px'}}>
          <span className="mut" style={{fontSize:12}}>{providerDisplayName(activeProvider)} · {activeProvider.model}</span>
          <span className="grow" />
          <button type="button" onClick={()=>requestQuiz(input.trim()||undefined)} disabled={quizBusy||busy}>{quizBusy?'Membuat kuis…':'Kuis dari pesan ini'}</button>
          <button className="pri" type="submit" disabled={busy||!input.trim()}>{busy?'Mengirim…':'Kirim'}</button>
        </div>
      </form>}
    </div>
  </div>;
}

function ProviderPanel({providers,setProviders,activeId,setActiveId,setNotice,setErr,onDone}){
  const [draft,setDraft]=useState(null);
  const [connecting,setConnecting]=useState(false);
  const [testMsg,setTestMsg]=useState('');

  function addFrom(tpl){ const p=newProviderFromTemplate(tpl); setDraft(p); setTestMsg(''); }
  function update(patch){ setDraft(d=>d?{...d,...patch}:d); setTestMsg(''); }
  function persistProvider(provider){
    setProviders(prev=>{
      const exists = prev.some(p=>p.id===provider.id);
      return exists ? prev.map(p=>p.id===provider.id ? provider : p) : [...prev, provider];
    });
    setActiveId(provider.id);
    setNotice('Penyedia "'+providerDisplayName(provider)+'" tersimpan & aktif. Model: '+(provider.model||'-'));
    setDraft(null);
    onDone?.(provider);
  }
  // Alur utama: tempel API key → Hubungkan → tes + ambil model + simpan otomatis.
  // Provider bawaan tidak menampilkan base URL / pilihan model; hanya Custom yang bebas.
  async function connect(){
    if(!draft || connecting) return;
    const custom = isCustomProvider(draft);
    const local = isLocalProvider(draft);
    if(custom && !draft.baseUrl?.trim()){ setErr('Base URL wajib diisi untuk Custom.'); return; }
    if(!local && !draft.apiKey?.trim() && draft.type!=='gemini'){ setErr('Tempel API key dulu, baru klik Hubungkan.'); return; }
    if(draft.type==='gemini' && !draft.apiKey?.trim()){ setErr('Tempel API key Gemini dulu, baru klik Hubungkan.'); return; }
    setConnecting(true); setTestMsg(''); setErr('');
    try{
      const r = await testConnection(draft);
      const locked = {...draft, models:r.models||draft.models||[], model: pickDefaultModel(r.models, draft.model) || draft.model || ''};
      setTestMsg('Terhubung. Model otomatis: '+(locked.model||'dari provider')+'.');
      persistProvider(locked);
    }catch(e){
      // Bawaan tetap bisa disimpan bila pengguna sudah yakin key-nya; Custom wajib model terbukti.
      if(!custom && draft.apiKey?.trim()){
        setTestMsg('');
        persistProvider({...draft, models:draft.models||[], model: draft.model || (PROVIDER_TEMPLATES.find(t=>t.id===draft.templateId)?.models?.[0] || '')});
        setErr('Peringatan: tes otomatis gagal ('+(e?.message||e)+'). Penyedia tetap disimpan; periksa API key di Ubah bila chat gagal.');
      }else{
        setErr('Gagal menghubungkan: '+(e?.message||e));
      }
    }finally{ setConnecting(false) }
  }
  function saveOnly(){
    if(!draft) return;
    if(isCustomProvider(draft) && !draft.baseUrl?.trim()){ setErr('Base URL wajib diisi untuk Custom.'); return; }
    persistProvider({...draft, model: draft.model?.trim() || pickDefaultModel(draft.models, draft.model) || draft.model || ''});
  }

  return <div className="col">
    <div className="sheet">
      <h1>Penyedia AI</h1>
      <p>BYOK — bawa API key sendiri. NORTH tidak menyimpan key di server. Pilih satu penyedia aktif; ganti kapan saja tanpa menghapus chat/progres.</p>
      <p className="mut" style={{marginTop:8}}>Pilih penyedia → tempel API key → klik <b>Hubungkan</b>. Model diambil otomatis dari provider; tidak perlu pilih manual. Untuk Ollama/LM Studio jalankan server lokalnya dulu. Hanya <b>Custom</b> yang perlu base URL + pilihan model.</p>
      <div style={{marginTop:16}}>
        {providers.length===0 && <p className="mut">Belum ada penyedia. Pilih di bawah ini.</p>}
        {providers.map(p=>(
          <div key={p.id} className="line">
            <span><b>{providerDisplayName(p)}</b> <span className="mut">{p.model||'(model belum dipilih)'}</span></span>
            <span className="row">
              {p.id===activeId && <span className="pill">Aktif</span>}
              <button onClick={()=>{setActiveId(p.id);setNotice('Aktif: '+providerDisplayName(p))}}>Aktifkan</button>
              <button onClick={()=>{setDraft({...p});setTestMsg('')}}>Ubah</button>
              <button onClick={()=>{setProviders(prev=>prev.filter(x=>x.id!==p.id)); if(activeId===p.id) setActiveId(null)}}>Hapus</button>
            </span>
          </div>
        ))}
      </div>
      <h3 style={{marginTop:20}}>Tambah penyedia</h3>
      <div className="opt" style={{marginTop:8}}>{PROVIDER_TEMPLATES.map(t=>(
        <button key={t.id} onClick={()=>addFrom(t)}><b>{PROVIDER_DISPLAY_NAMES[t.id]||t.name}</b></button>
      ))}</div>
    </div>

    {draft && <div className="sheet" style={{marginTop:16}}>
      <h2>{providerDisplayName(draft)}</h2>
      <p className="mut">{(PROVIDER_TEMPLATES.find(t=>t.id===draft.templateId)?.hint)||''}</p>
      <div style={{display:'grid',gap:10,marginTop:12}}>
        {!isCustomProvider(draft) && !isLocalProvider(draft) && <>
          <label>API key<br/>
            <input className="field" style={{width:'100%'}} type="password" autoComplete="off" placeholder="Tempel API key di sini" value={draft.apiKey||''} onChange={e=>update({apiKey:e.target.value})} />
          </label>
          <p className="mut" style={{fontSize:13}}>Endpoint ditentukan {providerDisplayName(draft)}. Model diambil otomatis saat kamu klik Hubungkan. <a href={(PROVIDER_TEMPLATES.find(t=>t.id===draft.templateId)?.keyUrl)||'#'} target="_blank" rel="noreferrer">Ambil API key ↗</a></p>
        </>}
        {isLocalProvider(draft) && <>
          <label>API key <span className="mut">(opsional — kosongkan bila server lokalmu tanpa key)</span><br/>
            <input className="field" style={{width:'100%'}} type="password" autoComplete="off" placeholder="Kosongkan bila tanpa key" value={draft.apiKey||''} onChange={e=>update({apiKey:e.target.value})} />
          </label>
          <p className="mut" style={{fontSize:13}}>Server lokal harus sudah berjalan sebelum Hubungkan. Model diambil otomatis dari servermu.</p>
        </>}
        {isCustomProvider(draft) && <>
          <label>Nama tampilan<br/><input className="field" style={{width:'100%'}} value={draft.name} onChange={e=>update({name:e.target.value})} /></label>
          <label>Base URL<br/><input className="field" style={{width:'100%'}} value={draft.baseUrl} onChange={e=>update({baseUrl:e.target.value})} placeholder="mis. http://localhost:20128/v1" /></label>
          <label>API key <span className="mut">(kosongkan bila endpoint-mu tanpa key)</span><br/>
            <input className="field" style={{width:'100%'}} type="password" autoComplete="off" placeholder="Tempel API key di sini" value={draft.apiKey||''} onChange={e=>update({apiKey:e.target.value})} />
          </label>
          <label>Header kustom (JSON, opsional)<br/><textarea className="field" style={{width:'100%',minHeight:56}} defaultValue={JSON.stringify(draft.customHeaders||{},null,2)} onBlur={e=>{ try{ update({customHeaders:JSON.parse(e.target.value||'{}')}) }catch{ setErr('Header kustom harus JSON valid.') } }} /></label>
          <label>Model<br/>
            <input className="field" style={{width:'100%'}} value={draft.model||''} onChange={e=>update({model:e.target.value})} placeholder="mis. nama-model dari endpoint-mu" />
          </label>
          {(draft.models||[]).length>0 && <label>Pilih dari daftar ({draft.models.length})<br/>
            <select className="field" style={{width:'100%'}} value={draft.model||''} onChange={e=>update({model:e.target.value})}>{draft.models.map(m=><option key={m} value={m}>{m}</option>)}</select>
          </label>}
        </>}
        {testMsg && <p className="okline">{testMsg}</p>}
        <div className="row">
          <button className="pri" type="button" onClick={connect} disabled={connecting}>{connecting?'Menghubungkan…':'Hubungkan'}</button>
          <a className="mut" href={(PROVIDER_TEMPLATES.find(t=>t.id===draft.templateId)?.keyUrl)||'#'} target="_blank" rel="noreferrer">Ambil API key ↗</a>
          <span className="grow" />
          <button type="button" onClick={()=>setDraft(null)}>Batal</button>
          {isCustomProvider(draft) && <button type="button" onClick={saveOnly}>Simpan tanpa tes</button>}
        </div>
        <p className="mut" style={{fontSize:12}}>Key hanya disimpan di localStorage perangkat ini dan dikirim langsung ke endpoint penyedia. Jangan tempel key di chat publik.</p>
      </div>
    </div>}
    <p style={{marginTop:12}}><button onClick={onDone}>Lanjut ke chat</button></p>
  </div>;
}

function Onboarding({profile,setProfile,onDone}){
  const [idx,setIdx]=useState(0);
  const [answers,setAnswers]=useState(()=>profile||{});
  const [custom,setCustom]=useState(profile?.custom||'');
  const cur=ONBOARDING[idx];
  const isMulti=cur.multi;
  const val=answers[cur.id];
  const selected=isMulti?(Array.isArray(val)?val:[]):(val?[val]:[]);
  function toggle(opt){
    if(isMulti){ const next=selected.includes(opt)?selected.filter(x=>x!==opt):[...selected,opt]; setAnswers(a=>({...a,[cur.id]:next})); }
    else setAnswers(a=>({...a,[cur.id]:opt}));
  }
  function back(){ if(idx>0) setIdx(idx-1) }
  function next(){
    if(idx<ONBOARDING.length-1){ setIdx(idx+1); return; }
    const final={...answers, custom:custom.trim()||undefined, completedAt:new Date().toISOString()};
    setProfile(final);
    onDone?.(final);
  }
  const canNext = isMulti ? selected.length>0 : !!val;
  return <div className="col"><div className="sheet">
    <div className="mut">Onboarding {idx+1} dari {ONBOARDING.length} — bukan ujian, cuma biar tutor pas.</div>
    <h2 style={{marginTop:8}}>{cur.q}</h2>
    {isMulti && <p className="mut">Boleh pilih beberapa.</p>}
    <div className="opt" style={{marginTop:12}}>{cur.options.map(o=>(
      <button key={o} className={selected.includes(o)?'on':''} onClick={()=>toggle(o)}>{selected.includes(o)?'✓ ':''}{o}</button>
    ))}</div>
    {idx===ONBOARDING.length-1 && <div style={{marginTop:14}}>
      <label>Jawaban sendiri / catatan (opsional)<br/><input className="field" style={{width:'100%'}} value={custom} onChange={e=>setCustom(e.target.value)} placeholder="mis. saya ikut olimpiade biologi bulan depan" /></label>
    </div>}
    <div className="row" style={{marginTop:16}}>
      <button onClick={back} disabled={idx===0}>Kembali</button>
      <span className="grow" /><span className="mut">{Math.round(100*(idx+1)/ONBOARDING.length)}%</span>
      <button className="pri" onClick={next} disabled={!canNext}>{idx===ONBOARDING.length-1?'Simpan profil & mulai belajar':'Lanjut'}</button>
    </div>
    {profile && <p className="mut" style={{marginTop:10}}>Profil tersimpan bisa diubah kapan saja di sini.</p>}
  </div></div>;
}

function ProfileView({profile,setView}){
  const p = profile || {};
  const interests = [...(p.interests||[]), ...(p.interests2||[])].filter(Boolean);
  const chunks = [
    { icon:'◈', title:'Yang mau dikejar', tone:'blue', rows:[['Tujuan', p.objective || '-'],['Target 3–6 bulan', p.longterm || '-']] },
    { icon:'⬢', title:'Posisi sekarang', tone:'peach', rows:[['Level saat ini', p.level || '-'],['Durasi harian', p.dailyMinutes || '-']] },
    { icon:'✦', title:'Gaya belajarmu', tone:'mint', rows:[['Metode belajar', p.method || '-'],['Kedalaman penjelasan', p.depth || '-'],['Kuis', p.assessment || '-']] },
    { icon:'◎', title:'Biar tutor pas', tone:'lav', rows:[['Preferensi visual', (p.visual||[]).join(', ') || '-'],['Jadwal belajar', (p.schedule||[]).join(', ') || '-'],['Catatan pribadi', p.custom || '-']] },
  ];
  return <div className="col pageWrap"><div className="sheet playfulSheet">
    <div className="pageHero">
      <div>
        <div className="eyebrow">Profil belajar</div>
        <h1>{profile?'Profil belajarmu, ringkas dan jelas':'Profil belajar belum lengkap'}</h1>
        <p className="mut">Ini ringkasan profil tersimpan. Kalau mau ganti jawaban, jalankan onboarding lagi — isinya tidak berubah sampai kamu simpan ulang.</p>
      </div>
      <div className="heroBadge" aria-hidden="true">N</div>
    </div>

    <div className="interestRow">
      <span className="interestLabel">Minat utama</span>
      {interests.length ? interests.map(x=><span key={x} className="interestChip">{x}</span>) : <span className="mut">Belum dipilih</span>}
    </div>

    <div className="tileGrid">
      {chunks.map(chunk=>(
        <section key={chunk.title} className={'tileCard tone-'+chunk.tone}>
          <div className="tileHead"><span className="tileIcon">{chunk.icon}</span><h3>{chunk.title}</h3></div>
          {chunk.rows.map(([label,value])=>(
            <div key={label} className="tileRow"><span>{label}</span><b>{value}</b></div>
          ))}
        </section>
      ))}
    </div>

    <div className="row pageActions">
      <button className="pri" onClick={()=>setView('onboarding')}>{profile?'Ubah lewat onboarding':'Mulai onboarding'}</button>
      <button onClick={()=>setView('chat')}>Tutor chat</button>
      <button onClick={()=>setView('progress')}>Lihat progres</button>
    </div>
    {profile?.completedAt && <p className="mut pageNote">Terakhir disimpan: {new Date(profile.completedAt).toLocaleString('id-ID')}</p>}
  </div></div>;
}

function SettingsView({settings,setSettings,activeProvider,setView}){
  const language = settings.language || 'id';
  return <div className="col pageWrap"><div className="sheet playfulSheet">
    <div className="pageHero"><div>
      <div className="eyebrow">Pengaturan aplikasi</div>
      <h1>Atur NORTH sesuai caramu</h1>
      <p className="mut">Bahasa antarmuka dan perilaku aplikasi. API key tetap dikelola aman di menu Penyedia AI.</p>
    </div><div className="heroBadge" aria-hidden="true">⚙</div></div>

    <div className="settingsGrid">
      <section className="tileCard tone-blue">
        <div className="tileHead"><span className="tileIcon">文</span><h3>Bahasa</h3></div>
        <label>Bahasa tutor dan antarmuka
          <select className="field" value={language} onChange={e=>setSettings(s=>({...s, language:e.target.value}))}>
            <option value="id">Bahasa Indonesia</option>
            <option value="en">English</option>
          </select>
        </label>
        <p className="mut">Tersimpan lokal. Tutor mengikuti bahasa percakapan terakhir.</p>
      </section>

      <section className="tileCard tone-mint">
        <div className="tileHead"><span className="tileIcon">◈</span><h3>Penyedia aktif</h3></div>
        {activeProvider ? <>
          <div className="providerSummary"><span><b>{providerDisplayName(activeProvider)}</b><br/><span className="mut">{activeProvider.model || 'Model belum dipilih'}</span></span><span className="pill">Aktif</span></div>
          <div className="row"><button onClick={()=>setView('setup')}>Kelola penyedia & API key</button><button onClick={()=>setView('chat')}>Buka tutor chat</button></div>
        </> : <p className="mut">Belum ada penyedia aktif. <button className="txt" onClick={()=>setView('setup')}>Hubungkan penyedia AI</button></p>}
      </section>

      <section className="tileCard tone-peach">
        <div className="tileHead"><span className="tileIcon">◎</span><h3>Riset web</h3></div>
        <label className="checkRow">
          <input type="checkbox" checked={settings.searchEnabled!==false} onChange={e=>setSettings(s=>({...s, searchEnabled:e.target.checked}))} />
          <span><b>Aktifkan riset Wikipedia untuk pertanyaan faktual terbaru</b><br/><span className="mut">Hasil pencarian masuk konteks tutor. Baca URL sumbernya sebelum percaya penuh.</span></span>
        </label>
      </section>

      <section className="tileCard tone-lav">
        <div className="tileHead"><span className="tileIcon">▣</span><h3>Data lokal</h3></div>
        <p className="mut">Chat, profil, progres, penyedia, dan API key tersimpan hanya di perangkat ini.</p>
        <div className="row"><button onClick={()=>setView('data')}>Buka Data lokal</button></div>
      </section>
    </div>
  </div></div>;
}

function ProgressView({progress,profile,accuracy,setView}){
  const topics=Object.entries(progress.topics||{}).sort((a,b)=>b[1].seen-a[1].seen);
  const levelName = progress.xp>=500 ? 'Penjelajah lanjut' : progress.xp>=150 ? 'Makin lancar' : progress.xp>=40 ? 'Sudah jalan' : 'Baru mulai';
  const nextMilestone = progress.xp>=500 ? 1000 : progress.xp>=150 ? 500 : progress.xp>=40 ? 150 : 40;
  const milestonePct = Math.min(100, Math.round((progress.xp||0)/nextMilestone*100));
  return <div className="col pageWrap"><div className="sheet playfulSheet">
    <div className="pageHero"><div>
      <div className="eyebrow">Progres belajar</div>
      <h1>Sedikit-sedikit, jadi bukit</h1>
      <p className="mut">Kuis benar +10 XP, kurang tepat +2 XP. Selesaikan kuis pertama untuk membuka badge pertamamu.</p>
    </div><div className="heroBadge" aria-hidden="true">★</div></div>

    <div className="progressTopGrid">
      <section className="tileCard tone-blue progressLevelCard">
        <div className="tileHead"><span className="tileIcon">⬢</span><h3>{levelName}</h3></div>
        <div className="bigXp">{progress.xp||0} <span>XP</span></div>
        <div className="meter" aria-label={'Progres menuju '+nextMilestone+' XP'}><span style={{width:milestonePct+'%'}} /></div>
        <p className="mut">{progress.xp>=nextMilestone ? 'Target tercapai. Lanjut ke milestone berikutnya!' : ((nextMilestone-(progress.xp||0))+' XP lagi menuju '+nextMilestone+' XP')}</p>
      </section>
      <div className="miniStats">
        <div className="stat tone-peach"><b>{progress.streakDays||0} hari</b><span>Streak belajar</span></div>
        <div className="stat tone-mint"><b>{progress.quizCorrect||0}/{progress.quizTotal||0}</b><span>Kuis benar ({accuracy}%)</span></div>
        <div className="stat tone-lav"><b>{fmtMin(progress.totalStudyMinutes||0)}</b><span>Waktu tercatat*</span></div>
        <div className="stat tone-blue"><b>{(progress.badges||[]).length}</b><span>Badge terbuka</span></div>
      </div>
    </div>

    {(progress.badges||[]).length>0 && <div className="badgeRow">{progress.badges.map(b=><span key={b} className="badgeChip">★ {b}</span>)}</div>}

    <div className="progressColumns">
      <section className="tileCard tone-soft">
        <div className="tileHead"><span className="tileIcon">◈</span><h3>Topik yang sudah diuji</h3></div>
        {topics.length===0?<p className="mut">Belum ada kuis. Klik <b>Buat kuis</b> di chat untuk mulai.</p>:<div className="tw"><table><thead><tr><th>Topik</th><th>Dilihat</th><th>Benar</th></tr></thead><tbody>{topics.map(([t,v])=>{ const pct=v.seen?Math.round(v.correct/v.seen*100):0; return <tr key={t}><td>{t}</td><td>{v.seen}</td><td>{v.correct} ({pct}%)</td></tr> })}</tbody></table></div>}
      </section>
      <section className="tileCard tone-soft">
        <div className="tileHead"><span className="tileIcon">↺</span><h3>Perlu diulang</h3></div>
        {(progress.mistakes||[]).length===0?<p className="mut">Belum ada kesalahan tercatat. Aman untuk sekarang.</p>:<ul className="mistakeList">{(progress.mistakes||[]).slice(-8).reverse().map((m,i)=><li key={i}><b>{m.topic}:</b> {m.question}</li>)}</ul>}
        {profile && <p className="mut profileLine">Fokusmu: {[...(profile.interests||[]),...(profile.interests2||[])].join(', ')||'-'} · Level: {profile.level||'-'} · Harian: {profile.dailyMinutes||'-'}</p>}
        {setView && <div className="row"><button className="pri" onClick={()=>setView('chat')}>Lanjut belajar</button></div>}
      </section>
    </div>
    <p className="mut pageNote">*Waktu tercatat per sesi chat, bukan pelacak waktu presisi.</p>
  </div></div>;
}

function DataView({progress,setProgress,providers,setProviders,setNotice,setErr}){
  const fileRef=useRef(null);
  function dl(){
    const blob=new Blob([JSON.stringify(store.exportAll(),null,2)],{type:'application/json'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='north-backup-'+today()+'.json'; a.click(); URL.revokeObjectURL(a.href);
  }
  async function imp(ev){
    const f=ev.target.files?.[0]; if(!f) return;
    try{ const obj=JSON.parse(await f.text()); store.importAll(obj); setErr(''); setNotice('Backup dipulihkan. Muat ulang aplikasi untuk memakai data baru.'); setTimeout(()=>location.reload(),600); }
    catch(e){ setErr('Import gagal: '+(e?.message||e)) }
  }
  function wipe(){
    if(!confirm('Hapus SEMUA data lokal NORTH (chat, progres, profil, provider/API key)? Tindakan ini tidak bisa dibatalkan.')) return;
    store.wipeAll(); setProgress(defaultProgress()); setProviders([]); location.reload();
  }
  return <div className="col pageWrap"><div className="sheet playfulSheet">
    <div className="pageHero"><div>
      <div className="eyebrow">Data lokal</div>
      <h1>Datamu, di laptopmu saja</h1>
      <p className="mut">Chat, progres, dan API key disimpan di perangkat ini. Cloud hanya menerima isi percakapan saat kamu mengirim pesan ke provider pilihanmu.</p>
    </div><div className="heroBadge" aria-hidden="true">▣</div></div>

    <div className="dataStats">
      <div className="stat tone-blue"><b>{(providers||[]).length}</b><span>Penyedia terdaftar</span></div>
      <div className="stat tone-peach"><b>{progress.xp||0} XP</b><span>XP saat ini</span></div>
      <div className="stat tone-mint"><b>Privat</b><span>Tidak ada server NORTH</span></div>
    </div>

    <div className="dataActions">
      <section className="tileCard tone-mint">
        <div className="tileHead"><span className="tileIcon">↓</span><h3>Backup</h3></div>
        <p className="mut">Unduh semua data sebagai JSON. Simpan di tempat aman — file ini berisi API key.</p>
        <button onClick={dl}>Unduh backup (.json)</button>
      </section>
      <section className="tileCard tone-blue">
        <div className="tileHead"><span className="tileIcon">↑</span><h3>Pulihkan</h3></div>
        <p className="mut">Pilih file backup NORTH. Data sekarang akan ditimpa oleh isi file.</p>
        <span><input ref={fileRef} type="file" accept="application/json" style={{display:'none'}} onChange={imp} /><button onClick={()=>fileRef.current?.click()}>Pilih file backup…</button></span>
      </section>
      <section className="tileCard tone-danger">
        <div className="tileHead"><span className="tileIcon">!</span><h3>Hapus semua data</h3></div>
        <p className="mut">Chat, profil, progres, dan key terhapus permanen dari aplikasi ini.</p>
        <button className="dangerBtn" onClick={wipe}>Hapus semua data lokal</button>
      </section>
    </div>
    <p className="mut pageNote">Penyimpanan masih localStorage. SQLite belum diterapkan — lihat README untuk rencana migrasinya.</p>
  </div></div>;
}

function WelcomeScreen({appVersion,settings,setSettings,onContinue}){
  const language = settings?.language || 'id';
  return <div className="welcomeScreen">
    <section className="welcomeCard">
      <div className="welcomeHero">
        <div className="heroArt" aria-hidden="true">
          <img className="heroLogo" src="/logo.png" alt="" width="160" height="160" />
          <div className="heroShine" aria-hidden="true"></div>
        </div>
        <div className="eyebrow">WELCOME TO THE NORTH</div>
        <h1>Belajar lebih tenang, terarah, dan sesuai ritmemu</h1>
      </div>
      <p className="mut">Hubungkan penyedia AI favoritmu sekali klik, lalu jawab pertanyaan profil singkat. Tutor menyesuaikan penjelasan, ritme belajar, dan kuis dengan caramu belajar.</p>

      <label style={{marginTop:18}}>Bahasa
        <select className="field" value={language} onChange={e=>setSettings(s=>({...s, language:e.target.value}))}>
          <option value="id">Bahasa Indonesia</option>
          <option value="en">English</option>
        </select>
      </label>

      <div className="welcomeSteps">
        <div><b>1</b><span>Hubungkan AI provider — model diambil otomatis</span></div>
        <div><b>2</b><span>Onboarding profil singkat</span></div>
        <div><b>3</b><span>Langsung chat dan buat kuis</span></div>
      </div>

      <button className="pri welcomeCta" onClick={onContinue}>Mulai</button>
      <p className="mut" style={{marginTop:12,fontSize:13}}>API key hanya tersimpan di perangkat ini dan dikirim langsung ke provider pilihanmu. NORTH tidak punya AI bawaan.</p>
      <p className="mut" style={{marginTop:8,fontSize:12}}>Versi aplikasi {appVersion}</p>
    </section>
  </div>;
}
