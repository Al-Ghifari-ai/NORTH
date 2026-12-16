import React, { Component, Fragment } from 'react';

// Stage 1: settings persist in localStorage. SQLite replaces this in stage 2.
const read = () => { try { return JSON.parse(localStorage.getItem('ridge')); } catch { return null; } };
const save = (data) => { try { localStorage.setItem('ridge', JSON.stringify(data)); } catch {} };
const saved = read();

const MODELS=[['OpenAI','GPT-5','Cloud · connected'],['Google','Gemini 2.5 Pro','Cloud · connected'],['DeepSeek','DeepSeek-V3','Cloud · needs API key'],['Moonshot','Kimi K2','Cloud · needs API key'],['Custom','my-tutor-model','Cloud · user-defined, not tested'],['LM Studio','qwen2.5-7b','Local · server stopped'],['Ollama','llama3.1:8b','Local · connected']];
const l=s=>s.split('|');
const OB=[['Learning, at your own altitude','One conversation for explanations, research and quizzes, with the model you choose.',[]],
['Connect an AI provider','Your messages are processed by the provider you pick. Local AI stays on this device.',l('OpenAI|Google|DeepSeek|Moonshot|Custom provider|LM Studio|Ollama')],
['Choose your model','It stays active for the whole conversation until you change it.',MODELS.map(m=>m[0]+' · '+m[1])],
['What are you curious about?','Pick as many as you like.',l('Artificial Intelligence|Science|Mathematics|Biology|Physics|Chemistry|Languages|Technology|Programming|Psychology|History|Geography|Economics|Business|Finance|Engineering|Computer Science|Design|Social Sciences|General Knowledge'),1],
...[['What brings you here?','School or university|Career growth|A competition|Pure curiosity'],['How well do you know your main subject?','New to it|Some basics|Comfortable|Advanced'],['A new idea clicks when you…','See an example|See a diagram|Read the theory|Try it yourself'],['Which is a prime number?','21|29|39|51'],['Plants take in which gas for photosynthesis?','Oxygen|Carbon dioxide|Nitrogen|Helium'],['What does a loop do in code?','Repeats steps|Stores a file|Draws a window|Ends the program'],['A claim is surprising. What first?','Check the source|Share it|Ignore it|Trust it'],['When you get stuck, you prefer…','A hint|A full walkthrough|A simpler example|To keep trying'],['How long can you usually focus?','Under 15 min|15–30 min|30–60 min|Over an hour'],['What would success look like?','Better grades|A finished project|Winning a contest|A lasting habit']].map((q,i)=>[q[0],'Assessment question '+(i+1)+' of 10',l(q[1])]),
['How much time each day?','You can change this later.',l('10 minutes|20 minutes|30 minutes|60 minutes')],
['How should explanations feel?','Pick any that help.',l('Plain language|Worked examples|Diagrams|Formal depth|Short answers|Check my understanding'),1],
['Your trail is ready','We’ll start gently and adjust as you learn.',[]]];
const QS=[['Where do the light reactions take place?',l('Stroma|Thylakoid membrane|Nucleus|Cell wall'),1,'Pigments and electron carriers are embedded in the thylakoid membrane.','Chloroplast structure'],['Which molecule is the source of the released oxygen?',l('Carbon dioxide|Glucose|Water|ATP'),2,'Water is split in photosystem II, releasing O₂.','Water splitting'],['What does the Calvin cycle use from the light reactions?',l('O₂ and water|ATP and NADPH|Glucose|Chlorophyll'),1,'ATP supplies energy and NADPH supplies electrons.','Energy carriers']];
const TITLES={empty:'New chat',chat:'How a neuron decides',explain:'Photosynthesis',research:'CRISPR approvals',quiz:'Photosynthesis quiz',results:'Quiz results',progress:'Learning progress',history:'Learning history',saved:'Saved materials',schedule:'Study schedule',settings:'Settings'};
const look=m=>({i:m[0][0],bg:{background:{OpenAI:'#BFE5D2',Google:'#BFE0F5',DeepSeek:'#D9D6F5',Moonshot:'#FFD9A8',Custom:'#E3E9EE','LM Studio':'#F3CFE0',Ollama:'#FFE7A8'}[m[0]]},dot:{background:/· connected/.test(m[2])?'#2E8B68':'#C98F4C'}});
export default class App extends Component{
state={picks:{},c:{},sent:[],qi:0,ans:[],...saved};
renderVals(){
const S=this.state,start=saved?'empty':'welcome';
const v=S.v??(start==='welcome'?'ob':start),step=S.step??0,set=o=>this.setState(o),go=x=>()=>set({v:x,sent:[],menu:null,side:false});
const cyc=k=>set({c:{...S.c,[k]:(S.c[k]||0)+1}});
const o=OB[step],sel=S.picks[step]||[];
const model=MODELS[S.model??0],narrow=typeof window!=='undefined'&&window.innerWidth<=760;
const shut=narrow?!S.side:!!S.side;
const R=(t,s,opts)=>{const a=l(opts),n=S.c[t]||0;return{t,s,b:a[n%a.length],go:()=>cyc(t)}};
const O=(t,s,x)=>({t,s,b:'Open',go:go(x)});
const tab=S.tab??'General';
const SET={General:[R('Appearance','Theme preference (light shown here)','Light|Dark|System'),R('Language','Interface language','English|Bahasa Indonesia'),R('Notifications','Gentle progress updates','On|Off')],
'AI providers':[R('OpenAI','API key saved · GPT-5','Test connection|Connection OK'),R('Google','API key saved · Gemini 2.5 Pro','Test connection|Connection OK'),R('DeepSeek','No API key yet','Add key below|Waiting for key'),R('Model management','Models shown in the selector','All shown|Connected only')],
'Local AI':[R('Ollama','http://localhost:11434 · running on this device','Test connection|Connection OK'),R('LM Studio','http://localhost:1234/v1 · start its local server first','Test connection|Server not reachable'),R('Detected model','llama3.1:8b (Ollama)','Enabled|Disabled')],
Learning:[R('Daily learning duration','Your target per day','20 min|30 min|60 min|10 min'),R('Learning preference','How answers are shaped','Worked examples|Plain language|Formal depth'),R('Study reminders','Weekdays at 19:00','On|Off')],
Memory:[R('Learning profile','Interests: AI, Biology, Psychology','Edit|Saved'),R('Saved memory','Prefers diagrams before formulas','Forget|Forgotten'),R('Conversation history','Keep on this device','Keeping|Paused')],
'Data & storage':[R('Local database','Stored on this device. Cloud models still receive the messages you send them.','Healthy'),R('Storage used','Conversations and materials','48 MB'),R('Backup','Last backup: 14 Dec 2026, 20:12','Back up now|Backed up'),R('Restore or import','From a backup file','Choose file'),R('Export','Download your data','Export|Export ready (demo)'),R('Delete data','Removes everything on this device','Delete|Tap again to confirm|Deleted (demo)')]};
const find=(S.find||'').toLowerCase();
const HIST=[['Today',[O('How a neuron decides','Artificial Intelligence · 18 min','chat'),O('Photosynthesis','Biology · 24 min','explain')]],['Yesterday',[O('CRISPR approvals','Research · 3 sources','research')]],['Last week',[O('Photosynthesis quiz','Biology · 3 questions','quiz')]]];
let groups=[];
if(v==='settings')groups=[{h:tab,rows:SET[tab]}];
if(v==='history')groups=HIST.map(g=>({h:g[0],rows:g[1].filter(r=>r.t.toLowerCase().includes(find))})).filter(g=>g.rows.length);
if(v==='saved')groups=[{h:'Notes and explanations',rows:[O('Two stages of photosynthesis','Explanation with diagram','explain'),O('Sigmoid neuron in Python','Code example','chat'),O('CRISPR source list','3 references','research'),...(S.c.saved?[O('Saved just now','From your conversation','history')]:[])]}];
if(v==='schedule')groups=[{h:'This week',rows:[R('Wed 19:00 · Calvin cycle review','20 minutes','Mark done|Done'),R('Thu 19:00 · Activation functions','30 minutes','Mark done|Done'),R('Sat 09:00 · Science competition practice','45 minutes','Mark done|Done')]}];
if(v==='progress')groups=[{h:'Subjects',rows:[O('Biology','3 h 10 m · quiz average 82%','explain'),O('Artificial Intelligence','2 h 30 m · quiz average 74%','chat'),O('Psychology','1 h · not quizzed yet','empty')]},{h:'Concepts',rows:[O('Mastered: chloroplast structure','Answered correctly 4 times','explain'),O('Revise: energy carriers','Missed twice this week','quiz')]},{h:'Recent activity',rows:[O('Today','Studied neurons and photosynthesis','history')]}];
const qi=S.qi,Q=QS[qi],pick=S.pick,done=!!S.done,good=S.ans.filter(Boolean).length;
const startQuiz=()=>set({v:'quiz',qi:0,ans:[],pick:undefined,done:false,sent:[]});
const send=()=>{const t=(S.draft||'').trim();if(t)set({v:v==='empty'?'new':v,sent:[...S.sent,{t}],draft:'',file:''})};
const menu=k=>()=>set({menu:S.menu===k?null:k});
const src=[['FDA approves first gene therapies to treat patients with sickle cell disease','U.S. Food and Drug Administration · 8 December 2023'],['MHRA authorises gene therapy for sickle-cell disease and β-thalassemia','UK MHRA · 16 November 2023'],['The Nobel Prize in Chemistry 2020','NobelPrize.org · 7 October 2020']];
const chatViews=['empty','chat','explain','research','quiz','results','new'];
const v2={};chatViews.forEach(k=>v2[k]=v===k);
return{...v2,isOb:v==='ob',isApp:v!=='ob',
ob:{title:o[0],sub:o[1],bar:step>0&&step<16,n:Math.min(step,15),back:step>0,cta:step===0?'Get started':step===16?'Start learning':'Continue',fill:{height:'4px',background:'#397EAD',width:Math.min(step/15*100,100)+'%',transition:'width .3s'},
opts:o[2].map(t=>{const on=sel.includes(t);return{t:(on?'✓ ':'')+t,sel:on,cls:on?'on':'',pick:()=>set({picks:{...S.picks,[step]:o[3]?(on?sel.filter(x=>x!==t):[...sel,t]):[t]},...(step===2?{model:o[2].indexOf(t)}:{})})}})},
next:()=>step>=16?set({v:'empty'}):set({step:step+1}),prev:()=>set({step:step-1}),replay:()=>set({v:'ob',step:0}),
sideCls:'side'+(shut?' shut':''),toggle:()=>set({side:!S.side}),newChat:go('empty'),goProgress:go('progress'),
nav:[['history','Search & history','M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM20 20l-4.5-4.5'],['progress','My climb','M3 19l6-11 4 7 3-4 5 8Z'],['saved','Saved materials','M6 4h12v16l-6-4-6 4Z'],['schedule','Study schedule','M5 6h14v14H5ZM5 10h14M9 3v4M15 3v4']].map(([k,t,d])=>({t,d,cls:'txt'+(v===k?' on':''),go:go(k)})),
menuMe:S.menu==='me',openMe:menu('me'),goSettings:()=>set({v:'settings',tab:'General',menu:null,side:false}),goProfile:()=>set({v:'settings',tab:'Memory',menu:null,side:false}),goProviders:()=>set({v:'settings',tab:'AI providers',menu:null,side:false}),
recent:[['Today',['chat','explain']],['Yesterday',['research']]].map(g=>({h:g[0],rows:g[1].map(k=>({t:TITLES[k],cls:'txt'+(v===k?' on':''),go:go(k)}))})),
title:TITLES[v]||'New chat',model:{p:model[0],m:model[1],...look(model),where:model[0]+(/Local/.test(model[2])?', on this device':', cloud')},menuModel:S.menu==='model',menuMore:S.menu==='more',menuFile:S.menu==='file',openModel:menu('model'),openMore:menu('more'),openFile:menu('file'),
modelGroups:[['Cloud',0,5],['On this device',5,7]].map(([n,a,b])=>({h:n,rows:MODELS.slice(a,b).map((m,i)=>({m:m[1],st:m[0]+', '+m[2].split(' · ')[1],...look(m),tick:m===model?'✓':'',cls:'pick'+(m===model?' on':' txt'),pick:()=>set({model:a+i,menu:null})}))})),
save:()=>cyc('saved'),saveLabel:S.c.saved?'Saved ✓':'Save to materials',
prompts:[['Explore Artificial Intelligence','chat','How does a neuron decide?','#BFE0F5',0],['Understand Human Psychology','new','Why do habits stick?','#FFD9A8',22],['Study Advanced Biology','explain','Inside the solar bakery','#BFE5D2',6],['Prepare for Science Competitions','quiz','Three quick questions','#D9D6F5',30]].map(p=>({t:p[0],s:p[2],c:p[3],st:{marginTop:narrow?'0':p[4]+'px'},go:p[1]==='new'?()=>set({draft:p[0]}):go(p[1])})),
colCls:v==='empty'?'col msg':'col msg sheet',
light:S.light??70,setLight:e=>set({light:+e.target.value}),sugar:{height:'16px',borderRadius:'8px',background:'#FFB45C',width:(S.light??70)+'%',transition:'width .2s'},
lightNote:(S.light??70)<30?'Dim light: few carriers, so sugar making slows right down.':(S.light??70)<75?'Steady light: the bakery is working.':'Bright light: other limits, such as CO₂, start to matter.',
pegs:[0,1,2].map(i=>({st:{width:'34px',height:'10px',borderRadius:'5px',background:i<qi?'#17588C':i===qi?'#FFB45C':'#CFE3F0'}})),
startQuiz,source:{t:src[S.src||0][0],s:src[S.src||0][1]},src1:()=>set({src:1}),src2:()=>set({src:0}),src3:()=>set({src:2}),
q:{n:qi+1,t:Q[0],done,why:Q[3],verdict:pick===Q[2]?'✓ Correct':'✕ Not quite. The answer is '+'ABCD'[Q[2]],
opts:Q[1].map((t,i)=>{const right=done&&i===Q[2],bad=done&&i===pick&&!right;return{t:'ABCD'[i]+'.  '+t+(right?'  ✓':bad?'  ✕':''),sel:pick===i,cls:pick===i?'on':'',st:{textAlign:'left',...(right?{borderColor:'#1F6F5B',background:'#E8F4EF'}:bad?{borderColor:'#9A5B1C',background:'#FBF1E4'}:{})},pick:()=>{if(!done)set({pick:i})}}}),
cta:done?(qi===2?'See results':'Next question'):'Confirm answer',
act:()=>{if(!done){if(pick!==undefined)set({done:true,ans:[...S.ans,pick===Q[2]]})}else if(qi===2)set({v:'results'});else set({qi:qi+1,pick:undefined,done:false})}},
score:(()=>{const a=S.ans.length?S.ans:[true,true,false],n=a.filter(Boolean).length;return[{v:3,t:'Questions'},{v:n,t:'Correct'},{v:Math.round(n/3*100)+'%',t:'Accuracy'},{v:'+'+n*20,t:'XP earned'}]})(),
weak:(S.ans.length?QS.filter((x,i)=>!S.ans[i]):[QS[2]]).map(x=>x[4]).join(', ')||'Nothing this round. Every answer was correct.',
sent:S.sent,progress:v==='progress',isList:['history','saved','schedule','settings'].includes(v),isSettings:v==='settings',isHistory:v==='history',isProviders:v==='settings'&&tab==='AI providers',
tabs:Object.keys(SET).map(t=>({t,cls:t===tab?'on':'',go:()=>set({tab:t})})),groups,find:S.find||'',search:e=>set({find:e.target.value}),
addProvider:()=>set({added:true}),addLabel:S.added?'Saved (demo, nothing stored)':'Save provider',
composer:chatViews.includes(v),draft:S.draft||'',type:e=>set({draft:e.target.value}),key:e=>{if(e.key==='Enter')send()},send,
file:S.file||'',unfile:()=>set({file:''}),img:()=>set({file:'leaf-diagram.png',menu:null}),doc:()=>set({file:'biology-notes.pdf',menu:null}),
web:!!S.web,webCls:S.web?'on':'',webLabel:S.web?'Web search on':'Web search off',toggleWeb:()=>set({web:!S.web})};
}

  componentDidMount() { this.onResize = () => this.forceUpdate(); window.addEventListener('resize', this.onResize); }
  componentWillUnmount() { window.removeEventListener('resize', this.onResize); }
  componentDidUpdate() {
    const { v, model, c, picks } = this.state;
    if (v && v !== 'ob') save({ model, c, picks });
  }
  render() {
    const { addLabel, addProvider, chat, colCls, composer, doc, draft, empty, explain, file, find, goProfile, goProgress, goProviders, goSettings, groups, img, isApp, isHistory, isList, isOb, isProviders, isSettings, key, light, lightNote, menuFile, menuMe, menuModel, menuMore, model, modelGroups, nav, newChat, next, ob, openFile, openMe, openModel, openMore, pegs, prev, progress, prompts, q, quiz, recent, replay, research, results, save, saveLabel, score, search, send, sent, setLight, sideCls, source, src1, src2, src3, startQuiz, sugar, tabs, title, toggle, toggleWeb, type, unfile, weak, web, webCls, webLabel } = this.renderVals();
    return (<>
<div className="app">
{!!(isOb) && (<>
<main className="scroll" style={{"background": "linear-gradient(#1F669C, #8CC4E4 70%, #F7E6D2)"}}>
<div className="col sheet" style={{"marginTop": "3vh"}}>
<img className="logo" src="/logo.png" alt="Ridge logo" style={{"width": "112px", "height": "112px"}} />
{!!(ob.bar) && (<><div><div className="mut">Step {ob.n} of 15</div><div style={{"height": "4px", "background": "#DCE7ED"}}><div style={ob.fill}></div></div></div></>)}
<h1>{ob.title}</h1>
<p className="mut">{ob.sub}</p>
<div className="opt">{ob.opts.map((o, i) => (<Fragment key={i}><button className={o.cls} aria-pressed={o.sel} onClick={o.pick}>{o.t}</button></Fragment>))}</div>
<div className="row">{!!(ob.back) && (<><button onClick={prev}>Back</button></>)}<button className="pri" onClick={next}>{ob.cta}</button><button className="txt" onClick={newChat}>Skip setup</button></div>
</div>
</main>
</>)}
{!!(isApp) && (<>
<nav className={sideCls} aria-label="Main">
<div className="row" style={{"justifyContent": "space-between"}}><div className="row"><img src="/logo.png" alt="" style={{"width": "38px", "height": "38px"}} /><h3>Ridge</h3></div><button className="txt" onClick={toggle} aria-label="Close sidebar">✕</button></div>
<button className="pri" onClick={newChat}>＋ New chat</button>
{nav.map((n, i) => (<Fragment key={i}><button className={n.cls} onClick={n.go}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={n.d} /></svg>{n.t}</button></Fragment>))}
<div style={{"flex": "1", "minHeight": "0", "overflow": "auto"}}>{recent.map((g, i) => (<Fragment key={i}><div className="mut" style={{"padding": "12px 10px 4px"}}>{g.h}</div><div className="trail">{g.rows.map((r, i) => (<Fragment key={i}><button className={r.cls} onClick={r.go}>{r.t}</button></Fragment>))}</div></Fragment>))}</div>
<div style={{"position": "relative", "borderTop": "2px dashed #D5E5F0", "paddingTop": "10px"}}>
{!!(menuMe) && (<><div className="pop" style={{"left": "0", "right": "0", "bottom": "100%"}}><button className="txt" onClick={goProfile}>My learning profile</button><button className="txt" onClick={goSettings}>Settings</button><button className="txt" onClick={goProviders}>AI providers</button><button className="txt" onClick={replay}>Replay setup</button></div></>)}
<div style={{"display": "flex", "gap": "4px", "alignItems": "center"}}><button className="txt" style={{"flex": "1", "padding": "4px"}} aria-expanded={menuMe} onClick={openMe}><span className="av" style={{"background": "#FFD9A8"}}>E</span><span><strong>Explorer</strong><span className="mut" style={{"display": "block"}}>Level 3, 420 XP</span></span></button><button className="txt" aria-label="Settings" onClick={goSettings}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4" /></svg></button></div>
</div>
</nav>
<main className="main">
<header className="top">
<button onClick={toggle} aria-label="Toggle sidebar">☰</button>
<strong className="grow">{title}</strong>
<button className="switch" aria-label="Change model" aria-expanded={menuModel} onClick={openModel}><span className="av" style={model.bg}>{model.i}</span><span><strong style={{"display": "block", "color": "#17395A", "fontSize": "14px"}}>{model.m}</strong><span className="mut" style={{"fontSize": "12px"}}><span className="dot" style={model.dot}></span>{model.where}</span></span><span aria-hidden="true">▾</span></button>
<button onClick={openMore} aria-label="Conversation options">⋯</button>
{!!(menuModel) && (<><div className="pop" style={{"right": "16px", "top": "62px", "width": "300px", "maxHeight": "460px", "borderRadius": "22px", "padding": "10px"}}>{modelGroups.map((g, i) => (<Fragment key={i}><div className="mut" style={{"padding": "8px 8px 2px"}}>{g.h}</div>{g.rows.map((m, i) => (<Fragment key={i}><button className={m.cls} onClick={m.pick}><span className="av" style={m.bg}>{m.i}</span><span style={{"flex": "1"}}><strong style={{"display": "block"}}>{m.m}</strong><span className="mut" style={{"fontSize": "12px"}}><span className="dot" style={m.dot}></span>{m.st}</span></span><span aria-hidden="true">{m.tick}</span></button></Fragment>))}</Fragment>))}<button onClick={goProviders}>Manage providers</button></div></>)}
{!!(menuMore) && (<><div className="pop" style={{"right": "16px", "top": "52px"}}><button className="txt" onClick={save}>{saveLabel}</button><button className="txt" onClick={newChat}>Close conversation</button></div></>)}
</header>
<svg className="drift" viewBox="0 0 800 190" preserveAspectRatio="none" aria-hidden="true"><path d="M0 70C130 20 260 140 420 100S660 20 800 60V190H0Z" fill="#B9D6EA" /><path d="M0 120C160 70 300 170 470 140S680 80 800 100V190H0Z" fill="#E2EFF7" /><path d="M0 180C200 180 420 100 800 140V190H0Z" fill="#FFFAF0" /></svg>
<div className="scroll"><div className={colCls}>
{!!(empty) && (<>
<div className="sky" style={{"display": "flex", "flexDirection": "column", "gap": "18px", "paddingTop": "3vh"}}>
<img className="logo" src="/logo.png" alt="Snowy mountain, the Ridge logo" style={{"width": "150px", "height": "150px"}} />
<h1>What would you like to explore today?</h1>
<p className="mut">Pick a trail, or ask your own question below.</p>
<div className="camps">{prompts.map((p, i) => (<Fragment key={i}><button className="camp" style={p.st} onClick={p.go}><svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="17" fill={p.c} /><path d="M13 26V8l12 5-12 5" fill="#17395A" stroke="#17395A" strokeWidth="2" strokeLinejoin="round" /></svg><strong>{p.t}</strong><span className="mut" style={{"color": "#4A6279", "fontSize": "13px"}}>{p.s}</span></button></Fragment>))}</div>
</div>
</>)}

{!!(chat) && (<>
<div className="me">How does a single artificial neuron make a decision?</div>
<article className="ai"><p>It weighs its inputs, adds a bias, then passes the total through an <strong>activation function</strong>. Training is the search for weights that make the output useful.</p>
<div className="eq"><i>y</i> = σ(w₁x₁ + w₂x₂ + b)</div>
<pre>{"import math\n\ndef neuron(x, w, b):\n    z = sum(i * j for i, j in zip(x, w)) + b\n    return 1 / (1 + math.exp(-z))   # sigmoid\n\nprint(neuron([1.0, 0.5], [0.8, -0.4], 0.1))  # ≈ 0.67"}</pre>
<p>Try changing the second weight to a positive number. Before you run it: will the output rise or fall?</p></article>
</>)}

{!!(explain) && (<>
<div className="me">Explain how photosynthesis stores light energy.</div>
<article className="ai"><h2>A leaf is a tiny solar bakery</h2>
<p className="lead">It catches <mark>sunlight</mark>, borrows water and air, and bakes them into <mark>sugar</mark> it can save for later.</p>
<svg viewBox="0 0 600 170" width="100%" role="img" aria-label="Sunlight reaches a leaf, which makes sugar"><rect width="600" height="170" rx="24" fill="#CFE8F8" /><circle cx="90" cy="70" r="36" fill="#FFC978" /><path d="M140 75h80m-12-9 12 9-12 9M380 85h70m-12-9 12 9-12 9" fill="none" stroke="#17395A" strokeWidth="3" strokeLinecap="round" /><path d="M240 120C235 55 305 30 375 40C375 110 320 145 240 120Z" fill="#4E9C7F" /><path d="M240 120 345 62" stroke="#E6F5EE" strokeWidth="3" /><path d="M510 45l35 20v40l-35 20-35-20V65Z" fill="#FFFAF0" stroke="#17395A" strokeWidth="3" /><g fontFamily="Figtree,sans-serif" fontSize="15" fill="#17395A" textAnchor="middle"><text x="90" y="145">Light</text><text x="305" y="155">Leaf</text><text x="510" y="155">Sugar</text></g></svg>
<div className="eq">6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂</div>
<div className="opt"><div className="def"><h3>1. Charge up</h3>In the thylakoid membrane, light reactions split water, release O₂ and load ATP and NADPH.</div><div className="def" style={{"background": "#FFEBD2"}}><h3>2. Build</h3>In the stroma, the Calvin cycle spends that charge to turn CO₂ into G3P, a sugar precursor.</div></div>
<div className="def" style={{"background": "#fff", "border": "2px dashed #8CB8D8"}}><h3>Try it: dim the sun</h3><input type="range" min="0" max="100" aria-label="Light level" value={light} onChange={setLight} style={{"width": "100%", "accentColor": "#17588C"}} /><div style={{"height": "16px", "borderRadius": "8px", "background": "#DCEDF8"}}><div style={sugar}></div></div><p className="mut">{lightNote}</p></div></article>
<div className="row"><button className="pri" onClick={startQuiz}>Quiz me on this</button></div>
</>)}

{!!(research) && (<>
<div className="me">Has CRISPR gene editing become an approved treatment?</div>
<div className="mut">Sample research result · 3 sources</div>
<article className="ai"><p>Yes. Britain’s regulator authorised Casgevy, a CRISPR-based therapy, in November 2023 <button onClick={src1} aria-label="Source 1">1</button>. The US FDA approved it for sickle cell disease the following month <button onClick={src2} aria-label="Source 2">2</button>.</p>
<p>The underlying editing method earned Emmanuelle Charpentier and Jennifer Doudna the 2020 Nobel Prize in Chemistry <button onClick={src3} aria-label="Source 3">3</button>.</p>
<p>My reading: approval shows the method can work as medicine, but cost and the demanding treatment process still limit access.</p></article>
<div style={{"background": "#F5F3EA", "borderRadius": "12px", "padding": "14px"}}><div className="mut">Source preview</div><strong>{source.t}</strong><div className="mut">{source.s}</div></div>
</>)}

{!!(quiz) && (<>
<div className="me">Quiz me on photosynthesis.</div>
<div className="row">{pegs.map((g, i) => (<Fragment key={i}><span style={g.st}></span></Fragment>))}<span className="mut">Question {q.n} of 3</span></div>
<h2>{q.t}</h2>
{q.opts.map((o, i) => (<Fragment key={i}><button className={o.cls} style={o.st} aria-pressed={o.sel} onClick={o.pick}>{o.t}</button></Fragment>))}
{!!(q.done) && (<><div className="def msg"><strong>{q.verdict}</strong><p>{q.why}</p></div></>)}
<div className="row"><button className="pri" onClick={q.act}>{q.cta}</button></div>
</>)}

{!!(results) && (<>
<img className="logo" src="/logo.png" alt="" style={{"width": "96px", "height": "96px"}} /><h2>Summit reached. Quiz complete!</h2>
<div className="row" style={{"gap": "32px"}}>{score.map((x, i) => (<Fragment key={i}><div><h1>{x.v}</h1><div className="mut">{x.t}</div></div></Fragment>))}</div>
<h3>Worth another look</h3><p className="ai">{weak}</p>
<div className="row"><button className="pri" onClick={startQuiz}>Retake quiz</button><button onClick={goProgress}>View progress</button></div>
</>)}

{sent.map((m, i) => (<Fragment key={i}><div className="me msg">{m.t}</div><p className="ai msg">This prototype isn’t connected to a model. In the app, {model.m} would answer here.</p></Fragment>))}

{!!(progress) && (<>
<h1>You’re past base camp</h1><p className="mut">Sample data for the last 7 days</p>
<svg viewBox="0 0 700 260" width="100%" role="img" aria-label="Climb map: chloroplasts mastered, energy carriers is next, summit is photosynthesis"><rect width="700" height="260" rx="24" fill="#9BCDEB" /><path d="M0 260 180 130l60 30L390 35l110 110 50-25 150 110v30Z" fill="#4F8DBA" /><path d="M390 35 325 89l40-10 25 25 20-25 40 16Z" fill="#FFFAF0" /><path d="M0 235C180 180 420 290 700 215V260H0Z" fill="#FFFAF0" /><path d="M80 230 215 180 290 150 340 100 390 35" fill="none" stroke="#FFE0B8" strokeWidth="5" strokeDasharray="2 12" strokeLinecap="round" /><g fill="#FFE0B8" stroke="#17395A" strokeWidth="3"><circle cx="80" cy="230" r="10" /><circle cx="215" cy="180" r="10" /><circle cx="290" cy="150" r="14" fill="#FFB45C" /></g><path d="M390 35V6l32 10-32 10" fill="#FFB45C" stroke="#17395A" strokeWidth="3" /><g fontFamily="Figtree,sans-serif" fontSize="15" fontWeight="600" fill="#17395A"><text x="100" y="240">Chloroplasts ✓</text><text x="310" y="170" fill="#fff">You are here</text><text x="435" y="30">Summit: photosynthesis</text></g></svg>
<div className="opt"><div className="def"><h2>6 h 40 m</h2>learning time</div><div className="def" style={{"background": "#FFEBD2"}}><h2>5 of 7</h2>days on the trail</div><div className="def" style={{"background": "#E3F2EA"}}><h2>78%</h2>quiz accuracy</div></div>
</>)}

{!!(isList) && (<>
<h1>{title}</h1>
{!!(isSettings) && (<><div className="row">{tabs.map((t, i) => (<Fragment key={i}><button className={t.cls} onClick={t.go}>{t.t}</button></Fragment>))}</div></>)}
{!!(isHistory) && (<><input className="field" aria-label="Search conversations" placeholder="Search conversations" value={find} onChange={search} /></>)}
</>)}
{groups.map((g, i) => (<Fragment key={i}><div><h3>{g.h}</h3>{g.rows.map((r, i) => (<Fragment key={i}><div className="line"><div className="grow"><strong>{r.t}</strong><div className="mut">{r.s}</div></div><button onClick={r.go}>{r.b}</button></div></Fragment>))}</div></Fragment>))}
{!!(isProviders) && (<><h3>Add provider</h3><input className="field" aria-label="Provider name" placeholder="Provider name" /><input className="field" aria-label="Endpoint URL" placeholder="Endpoint, e.g. https://api.example.com/v1" /><input className="field" type="password" aria-label="API key" placeholder="API key" /><div className="row"><button className="pri" onClick={addProvider}>{addLabel}</button></div></>)}
</div></div>
{!!(composer) && (<>
<div className="comp">
{!!(file) && (<><button onClick={unfile}>{file} ✕</button></>)}
<input aria-label="Message" placeholder="Ask anything you’re curious about" value={draft} onChange={type} onKeyDown={key} />
<div className="row"><button onClick={openFile}>＋ Attach</button><button className={webCls} aria-pressed={web} onClick={toggleWeb}>{webLabel}</button><button className="txt" onClick={openModel}>{model.m}</button><span className="grow"></span><button className="pri" onClick={send}>Send</button></div>
{!!(menuFile) && (<><div className="pop" style={{"left": "8px", "bottom": "56px"}}><button className="txt" onClick={img}>Upload image</button><button className="txt" onClick={doc}>Upload document</button></div></>)}
</div>
</>)}
</main>
</>)}
</div>
</>);
  }
}
