import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PROVIDER_TEMPLATES, newProviderFromTemplate, testConnection, chatWithRetry, webSearch, extractJSON } from './providers.js';
import { store, defaultProgress, touchStudy } from './storage.js';
import { CATEGORIES, ONBOARDING, buildSystemPrompt, normalizeQuiz } from './prompts.js';

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const today = () => new Date().toISOString().slice(0,10);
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
  const [convs,setConvs]=useState(()=>{ const c=store.getConversations(); return c.length?c:[{id:uid(),title:'Percakapan baru',messages:[],createdAt:Date.now()}]; });
  const [activeConvId,setActiveConvId]=useState(()=>store.getActiveConvId());
  const [progress,setProgress]=useState(()=>{ const p=store.getProgress(); return {...defaultProgress(),...p}; });
  const [settings,setSettings]=useState(()=>store.getSettings());
  const [view,setView]=useState('welcome'); // welcome | chat | setup | onboarding | progress | data
  const [input,setInput]=useState('');
  const [busy,setBusy]=useState(false);
  const [err,setErr]=useState('');
  const [notice,setNotice]=useState('');
  const [showModels,setShowModels]=useState(false);
  const [quizBusy,setQuizBusy]=useState(false);
  const [showSidebar,setShowSidebar]=useState(false); // false sampai provider aktif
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

  // Auto-sync model list when active provider changes, without overwriting a valid user choice.
  useEffect(()=>{
    if(!activeProvider || !activeProvider.baseUrl) return;
    const providerId = activeProvider.id;
    const baseUrl = activeProvider.baseUrl;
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
          const selected = (p.model && r.models.includes(p.model)) ? p.model : r.models[0];
          if(JSON.stringify(p.models||[])===JSON.stringify(r.models) && p.model===selected) return p;
          return {...p, models:r.models, model:selected};
        }));
        setNotice('Daftar model penyedia diperbarui.');
      }catch(e){ /* Keep the saved provider editable in Penyedia AI if refresh fails. */ }
    })();
    return ()=>{ cancelled = true; };
  },[activeProvider?.id, activeProvider?.baseUrl, activeProvider?.model, providers]);

  // Flow control: welcome -> setup -> onboarding -> chat. Existing users skip welcome.
  useEffect(()=>{
    if(view!=='welcome') return;
    if(providers.length===0){ setView('setup'); return; }
    if(!profile){ setView('onboarding'); return; }
    setView('chat');
    setShowSidebar(true);
  },[view, providers.length, profile]);

  // Show sidebar after provider + profile ready
  useEffect(()=>{
    if(activeProvider && profile && view==='chat') setShowSidebar(true);
  },[activeProvider, profile, view]);

  function saveConvs(nextConvs, convId, nextMessages){
    const list = nextConvs.map(c=> c.id===convId? {...c, messages: nextMessages, title: (nextMessages.find(m=>m.role==='user')?.content||'Percakapan baru').slice(0,48)} : c);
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
    patchConv(convId, c=>({...c, messages:baseMessages, title: baseMessages.find(m=>m.role==='user')?.content?.slice(0,48)||c.title}));
    setInput(''); setBusy(true);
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
      if(/fetch|network|Failed to fetch/i.test(msg)) {
        friendly = 'Tidak bisa menjangkau '+(activeProvider.name||'provider')+' ('+(activeProvider.baseUrl||'')+'). Untuk model '+(activeProvider.model||'-')+', periksa internet, base URL, dan izin CORS provider. Tombol Tes di Penyedia AI memakai endpoint yang sama untuk diagnosis.';
      }
      else if(/401|403|unauthorized|invalid.*key|authentication/i.test(msg)) friendly = 'API key salah/expired — periksa key di menu Penyedia, lalu Tes koneksi.';
      else if(/429|rate.limit|quota/i.test(msg)) friendly = 'Kuota habis / rate limit — tunggu atau upgrade plan penyedia.';
      else if(/model|not found|404/i.test(msg)) friendly = 'Model tidak ditemukan — di menu Penyedia, klik Ambil model lalu pilih yang tersedia.';
      else if(/CORS|cross.origin/i.test(msg)) friendly = 'Provider menolak CORS — coba endpoint lain (mis. OpenRouter) atau jalankan Ollama dengan OLLAMA_ORIGINS=*.';
      else friendly = msg + ' — cek API key, model, kuota, internet, dan CORS provider. Di menu Penyedia ada tombol Tes untuk diagnosis.';
      setErr(friendly);
      patchConv(convId, c=>({...c, messages:baseMessages}));
    }finally{ setBusy(false); setTimeout(()=>inputRef.current?.focus(),60); }
  }

  async function requestQuiz(topicText){
    if(!activeProvider){ setErr('Pilih provider dulu.'); setView('setup'); return; }
    const topic=(topicText||'').trim() || (profile?.interests?.[0]||'materi terakhir');
    setQuizBusy(true); setErr('');
    try{
      const sys=buildSystemPrompt(profile,progress);
      const prompt='Buatkan kuis 5 soal multiple-choice tentang "'+topic+'" sesuai level user. Balas HANYA JSON: {"title":"...","questions":[{"question":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"...","difficulty":"mudah","topic":"..."}]} . Tepat 4 pilihan, tepat 1 benar, acak posisi jawaban benar, cocok dengan materi.';
      const raw=await chatWithRetry(activeProvider,[{role:'user',content:prompt}],{system:sys,maxTokens:1800});
      const quiz=normalizeQuiz(extractJSON(raw));
      if(!quiz) throw new Error('Model tidak mengembalikan JSON kuis yang valid. Coba lagi atau minta "buat kuis 5 soal" di chat.');
      const convId=activeConvId||convs[0]?.id;
      patchConv(convId, c=>({...c, messages:[...(c.messages||[]), {role:'assistant',content:'',quiz,at:Date.now()}]}));
      setNotice('Kuis dibuat di chat.');
    }catch(e){ setErr(e?.message||'Gagal membuat kuis') }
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
    return <WelcomeScreen setView={setView} />;
  }

  return <div className="app">
    {showSidebar && <>
      <div className="side">
        <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
          <img className="logo" src="/logo.png" alt="" width="34" height="34" onError={e=>{e.currentTarget.style.display='none'}} />
          <h3 style={{margin:0}}>Ridge</h3>
          <span className="mut" style={{fontSize:12}}>v0.2</span>
        </div>
        <button className="pri" onClick={newConv}>+ Chat baru</button>
        <button className={'txt'+(view==='chat'?' on':'')} onClick={()=>setView('chat')}>Tutor chat</button>
        <button className={'txt'+(view==='setup'?' on':'')} onClick={()=>setView('setup')}>Penyedia AI {!activeProvider?'•':''}</button>
        <button className={'txt'+(view==='onboarding'?' on':'')} onClick={()=>setView('onboarding')}>{profileDone?'Profil belajar':'Onboarding'}</button>
        <button className={'txt'+(view==='progress'?' on':'')} onClick={()=>setView('progress')}>Progres · XP {progress.xp||0}</button>
        <button className={'txt'+(view==='data'?' on':'')} onClick={()=>setView('data')}>Data lokal</button>
        <div style={{borderTop:'1px solid rgba(255,255,255,.25)',marginTop:10,paddingTop:10}}>
          <div className="mut" style={{fontSize:12,marginBottom:4}}>Percakapan</div>
          <div className="trail">
            {convs.slice(0,14).map(c=>(
              <div key={c.id} style={{display:'flex',gap:4,alignItems:'center'}}>
                <button className={'txt'+(c.id===activeConv?.id?' on':'')} style={{flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}} onClick={()=>{setActiveConvId(c.id);setView('chat')}}>{c.title||'Percakapan baru'}</button>
                <button className="txt" title="Hapus" onClick={()=>deleteConv(c.id)}>×</button>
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
        <strong>Ridge — tutor belajar pribadi</strong>
        <span className="grow" />
        {activeProvider && <div style={{position:'relative'}}>
          <button className="switch" onClick={()=>setShowModels(s=>!s)}>
            <span><b>{activeProvider.name}</b><br/><span className="mut" style={{fontSize:12}}>
              {activeProvider.model ? activeProvider.model : 'Model tidak dipilih — klik untuk pilih'}
            </span></span><span>▾</span>
          </button>
          {showModels && <div className="pop" style={{right:0,top:'calc(100% + 8px)',width:320}}>
            {providers.map(p=>(
              <div key={p.id}>
                <button className={"pick"+(p.id===activeProvider.id?' on':'')} onClick={()=>{setActiveId(p.id);setShowModels(false)}} style={{width:'100%',textAlign:'left',display:'flex',alignItems:'center',gap:10,padding:'10px 12px'}}>
                  <span className="dot" style={{background:'#397EAD'}}></span>
                  <div>
                    <div><b>{p.name}</b></div>
                    <div className="mut" style={{fontSize:12}}>{p.model || 'Belum ada model — klik Kelola penyedia untuk set model'}</div>
                  </div>
                </button>
                {p.models && p.models.length > 0 && p.id===activeProvider.id && (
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
        <button onClick={()=>requestQuiz('')}>{quizBusy?'Membuat…':'Buat kuis'}</button>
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
        {view==='progress' && <ProgressView progress={progress} profile={profile} accuracy={accuracy} />}
        {view==='data' && <DataView progress={progress} setProgress={setProgress} providers={providers} setProviders={setProviders} setNotice={setNotice} setErr={setErr} />}
        {view==='chat' && <>
          {!activeProvider && <div className="sheet">
            <h2>Hubungkan AI dulu</h2>
            <p className="mut">Ridge tidak punya AI bawaan. Tambahkan salah satu: OpenAI / Gemini / DeepSeek / OpenRouter / Ollama lokal / endpoint kompatibel lain. API key disimpan hanya di perangkat ini.</p>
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
                  {m.quiz ? <QuizCard quiz={m.quiz} onAnswer={handleQuizAnswer} /> : renderMD(m.content||'(kosong)')}
                  {m.content && m.content.length>400 && <div className="mut" style={{fontSize:12}}>Model: {activeProvider.model}</div>}
                </div>
            )}
            {busy && <div className="ai mut">Ridge sedang berpikir…</div>}
          </div>}
        </>}
      </div>

      {view==='chat' && activeProvider && <form className="comp" onSubmit={e=>{e.preventDefault();sendChat()}}>
        <input ref={inputRef} value={input} onChange={e=>setInput(e.target.value)} placeholder={'Message Ridge… pakai '+(activeProvider.model||'model terpilih')} aria-label="Pesan untuk Ridge" />
        <div className="row" style={{padding:'0 6px 6px'}}>
          <span className="mut" style={{fontSize:12}}>{activeProvider.name} · {activeProvider.model}</span>
          <span className="grow" />
          <button type="button" onClick={()=>requestQuiz(input.trim()||undefined)} disabled={quizBusy}>{quizBusy?'…':'Kuis dari pesan ini'}</button>
          <button className="pri" type="submit" disabled={busy||!input.trim()}>{busy?'Mengirim…':'Kirim'}</button>
        </div>
      </form>}
    </div>
  </div>;
}

function ProviderPanel({providers,setProviders,activeId,setActiveId,setNotice,setErr,onDone}){
  const [draft,setDraft]=useState(null);
  const [testing,setTesting]=useState(false);
  const [testMsg,setTestMsg]=useState('');
  const [fetchingModels,setFetchingModels]=useState(false);

  function addFrom(tpl){ const p=newProviderFromTemplate(tpl); setDraft(p); setTestMsg(''); }
  function update(patch){ setDraft(d=>d?{...d,...patch}:d); setTestMsg(''); }
  function persistProvider(provider){
    setProviders(prev=>{
      const exists = prev.some(p=>p.id===provider.id);
      return exists ? prev.map(p=>p.id===provider.id ? provider : p) : [...prev, provider];
    });
    setActiveId(provider.id);
    setNotice('Penyedia "'+provider.name+'" tersimpan & aktif. Model: '+(provider.model||'-'));
    setDraft(null);
    onDone?.(provider);
  }
  function save(){
    if(!draft) return;
    if(!draft.baseUrl?.trim()){ setErr('Base URL wajib diisi.'); return; }
    if(draft.model?.trim()){ persistProvider({...draft, model:draft.model.trim()}); return; }
    (async ()=>{
      try{
        const r = await testConnection(draft);
        if(r.models?.length){ persistProvider({...draft, models:r.models, model:r.models[0]}); return; }
        setErr('Model belum dipilih. Klik Ambil model, atau isi nama model secara manual.');
      }catch(e){ setErr('Model belum dipilih dan daftar model tidak bisa diambil: '+(e?.message||e)); }
    })();
  }
  async function doTest(){
    if(!draft) return; setTesting(true); setTestMsg(''); setErr('');
    try{
      const r=await testConnection(draft);
      if(r.models?.length) setDraft(d=>({...d, models:r.models, model: r.models.includes(d.model)?d.model:(r.models[0]||d.model)}));
      setTestMsg('Terhubung. '+(r.models?.length||0)+' model ditemukan. Pilih model lalu Simpan.');
      setNotice('Koneksi berhasil.');
    }catch(e){ setTestMsg(''); setErr('Tes gagal: '+(e?.message||e)); }
    finally{ setTesting(false) }
  }
  async function doFetchModels(){
    if(!draft) return; setFetchingModels(true); setErr('');
    try{
      const r=await testConnection(draft);
      if(r.models?.length){ setDraft(d=>({...d,models:r.models})); setNotice(r.models.length+' model dimuat. Pilih di dropdown.'); }
      else setErr('Penyedia tidak memberi daftar model. Isi model manual.');
    }catch(e){ setErr(e?.message||'Gagal ambil model') }
    finally{ setFetchingModels(false) }
  }

  return <div className="col">
    <div className="sheet">
      <h1>Penyedia AI</h1>
      <p>BYOK — bawa API key sendiri. Ridge tidak menyimpan key di server. Pilih satu penyedia aktif; ganti kapan saja tanpa menghapus chat/progres.</p>
      <p className="mut" style={{marginTop:8}}>Urutan setup: 1) Tambah penyedia → 2) Tempel API key → 3) Tes koneksi → 4) Ambil & pilih model → 5) Simpan. Untuk Ollama/LM Studio jalankan server lokalnya dulu.</p>
      <div style={{marginTop:16}}>
        {providers.length===0 && <p className="mut">Belum ada penyedia. Pilih di bawah ini.</p>}
        {providers.map(p=>(
          <div key={p.id} className="line">
            <span><b>{p.name}</b> <span className="mut">{p.model||'(model belum dipilih)'} · {p.baseUrl}</span></span>
            <span className="row">
              {p.id===activeId && <span className="pill">Aktif</span>}
              <button onClick={()=>{setActiveId(p.id);setNotice('Aktif: '+p.name)}}>Aktifkan</button>
              <button onClick={()=>{setDraft({...p});setTestMsg('')}}>Ubah</button>
              <button onClick={()=>{setProviders(prev=>prev.filter(x=>x.id!==p.id)); if(activeId===p.id) setActiveId(null)}}>Hapus</button>
            </span>
          </div>
        ))}
      </div>
      <h3 style={{marginTop:20}}>Tambah penyedia</h3>
      <div className="opt" style={{marginTop:8}}>{PROVIDER_TEMPLATES.map(t=>(
        <button key={t.id} onClick={()=>addFrom(t)}><b>{t.name}</b><br/><span className="mut" style={{fontSize:12}}>{t.baseUrl}</span></button>
      ))}</div>
    </div>

    {draft && <div className="sheet" style={{marginTop:16}}>
      <h2>{draft.name}</h2>
      <p className="mut">{(PROVIDER_TEMPLATES.find(t=>t.id===draft.templateId)?.hint)||''}</p>
      <div style={{display:'grid',gap:10,marginTop:12}}>
        <label>Nama tampilan<br/><input className="field" style={{width:'100%'}} value={draft.name} onChange={e=>update({name:e.target.value})} /></label>
        <label>Base URL<br/><input className="field" style={{width:'100%'}} value={draft.baseUrl} onChange={e=>update({baseUrl:e.target.value})} /></label>
        <label>API key <span className="mut">(kosongkan untuk Ollama/LM Studio tanpa key)</span><br/>
          <input className="field" style={{width:'100%'}} type="password" autoComplete="off" placeholder="Tempel API key di sini" value={draft.apiKey||''} onChange={e=>update({apiKey:e.target.value})} />
        </label>
        {(draft.templateId==='custom') && <label>Header kustom (JSON, opsional)<br/><textarea className="field" style={{width:'100%',minHeight:56}} defaultValue={JSON.stringify(draft.customHeaders||{},null,2)} onBlur={e=>{ try{ update({customHeaders:JSON.parse(e.target.value||'{}')}) }catch{ setErr('Header kustom harus JSON valid.') } }} /></label>}
        <label>Model<br/>
          <div className="row"><input className="field" style={{flex:1}} value={draft.model||''} onChange={e=>update({model:e.target.value})} placeholder="mis. gpt-4o-mini" />
          <button type="button" onClick={doFetchModels} disabled={fetchingModels}>{fetchingModels?'Mengambil…':'Ambil model'}</button></div>
        </label>
        {(draft.models||[]).length>0 && <label>Pilih dari daftar ({draft.models.length})<br/>
          <select className="field" style={{width:'100%'}} value={draft.model||''} onChange={e=>update({model:e.target.value})}>{draft.models.map(m=><option key={m} value={m}>{m}</option>)}</select>
        </label>}
        {testMsg && <p className="okline">{testMsg}</p>}
        <div className="row">
          <button type="button" onClick={doTest} disabled={testing}>{testing?'Mentes…':'Tes koneksi'}</button>
          <a className="mut" href={(PROVIDER_TEMPLATES.find(t=>t.id===draft.templateId)?.keyUrl)||'#'} target="_blank" rel="noreferrer">Ambil API key ↗</a>
          <span className="grow" />
          <button type="button" onClick={()=>setDraft(null)}>Batal</button>
          <button className="pri" type="button" onClick={save}>Simpan & aktifkan</button>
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

function ProgressView({progress,profile,accuracy}){
  const topics=Object.entries(progress.topics||{}).sort((a,b)=>b[1].seen-a[1].seen);
  return <div className="col"><div className="sheet">
    <h1>Progres belajar</h1>
    <div className="statgrid">
      <div className="stat"><b>{progress.xp||0} XP</b><span>Total poin</span></div>
      <div className="stat"><b>{progress.streakDays||0} hari</b><span>Streak belajar</span></div>
      <div className="stat"><b>{progress.quizCorrect||0}/{progress.quizTotal||0}</b><span>Kuis benar ({accuracy}%)</span></div>
      <div className="stat"><b>{fmtMin(progress.totalStudyMinutes||0)}</b><span>Total waktu tercatat*</span></div>
    </div>
    <p className="mut" style={{marginTop:8}}>XP: benar +10, kurang tepat +2. Badge: {(progress.badges||[]).join(', ')||'belum ada — selesaikan kuis pertama untuk mulai.'}</p>
    <h3 style={{marginTop:16}}>Topik yang sudah diuji</h3>
    {topics.length===0?<p className="mut">Belum ada kuis. Minta “buat kuis 5 soal” di chat.</p>:<div className="tw"><table><thead><tr><th>Topik</th><th>Dilihat</th><th>Benar</th></tr></thead><tbody>{topics.map(([t,v])=><tr key={t}><td>{t}</td><td>{v.seen}</td><td>{v.correct}</td></tr>)}</tbody></table></div>}
    <h3 style={{marginTop:16}}>Perlu diulang</h3>
    {(progress.mistakes||[]).length===0?<p className="mut">Belum ada kesalahan tercatat.</p>:<ul>{(progress.mistakes||[]).slice(-8).reverse().map((m,i)=><li key={i}><b>{m.topic}:</b> {m.question}</li>)}</ul>}
    {profile && <><h3 style={{marginTop:16}}>Profil</h3><p className="mut">Minat: {[...(profile.interests||[]),...(profile.interests2||[])].join(', ')||'-'} · Level: {profile.level||'-'} · Harian: {profile.dailyMinutes||'-'} · Tujuan: {profile.objective||'-'}</p></>}
    <p className="mut" style={{fontSize:12,marginTop:10}}>*Waktu tercatat per sesi chat, bukan pelacak waktu presisi.</p>
  </div></div>;
}

function DataView({progress,setProgress,providers,setProviders,setNotice,setErr}){
  const fileRef=useRef(null);
  function dl(){
    const blob=new Blob([JSON.stringify(store.exportAll(),null,2)],{type:'application/json'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='ridge-backup-'+today()+'.json'; a.click(); URL.revokeObjectURL(a.href);
  }
  async function imp(ev){
    const f=ev.target.files?.[0]; if(!f) return;
    try{ const obj=JSON.parse(await f.text()); store.importAll(obj); setErr(''); setNotice('Backup dipulihkan. Muat ulang aplikasi untuk memakai data baru.'); setTimeout(()=>location.reload(),600); }
    catch(e){ setErr('Import gagal: '+(e?.message||e)) }
  }
  function wipe(){
    if(!confirm('Hapus SEMUA data lokal Ridge (chat, progres, profil, provider/API key)? Tindakan ini tidak bisa dibatalkan.')) return;
    store.wipeAll(); setProgress(defaultProgress()); setProviders([]); location.reload();
  }
  return <div className="col"><div className="sheet">
    <h1>Data lokal</h1>
    <p>Semua chat, progres, dan API key disimpan di perangkat ini (localStorage). Cloud hanya menerima isi percakapan untuk inferensi AI. Belum ada SQLite — lihat README untuk rencana migrasi.</p>
    <div className="line"><span><b>Backup otomatis</b><br/><span className="mut">Terunduh manual sebagai JSON. Simpan di tempat aman — berisi API key.</span></span><button onClick={dl}>Unduh backup (.json)</button></div>
    <div className="line"><span><b>Pulihkan</b><br/><span className="mut">Pilih file backup Ridge. Data sekarang akan ditimpa.</span></span><span><input ref={fileRef} type="file" accept="application/json" style={{display:'none'}} onChange={imp} /><button onClick={()=>fileRef.current?.click()}>Pilih file backup…</button></span></div>
    <div className="line"><span><b>Hapus semua data</b><br/><span className="mut">Chat, profil, progres, dan key terhapus permanen dari browser/app ini.</span></span><button onClick={wipe}>Hapus semua data lokal</button></div>
    <p className="mut" style={{marginTop:10}}>Penyedia terdaftar: {(providers||[]).length}. XP saat ini: {progress.xp||0}.</p>
  </div></div>;
}

function WelcomeScreen({setView}){
  return <div className="col" style={{alignItems:'center',justifyContent:'center',height:'100vh',padding:20}}>
    <div className="sky" style={{textAlign:'center',maxWidth:480}}>
      <img className="logo" src="/logo.png" alt="" width="80" height="80" onError={e=>{e.currentTarget.style.display='none'}} />
      <h1>Ridge</h1>
      <p className="mut">Tutor belajar pribadi. BYOK — bawa API key sendiri. Tidak ada AI bawaan, tidak ada server Ridge.</p>
      <div style={{marginTop:24}}>
        <button className="pri" style={{fontSize:'17px',padding:'14px 28px',width:'100%',maxWidth:320}} onClick={()=>setView('setup')}>Hubungkan AI Provider</button>
        <p className="mut" style={{marginTop:12,fontSize:14}}>Langkah 1/2: Pilih penyedia (OpenAI, Gemini, DeepSeek, OpenRouter, Ollama lokal, dst) → tempel API key → Tes koneksi → Pilih model.</p>
      </div>
      <hr style={{border:0,borderTop:'1px solid #E6ECEF',margin:'24px 0'}}/>
      <p className="mut" style={{fontSize:13}}>Selanjutnya: Onboarding ±10 soal → Profil belajar → Chat + Kuis + Progres.</p>
    </div>
  </div>;
}
