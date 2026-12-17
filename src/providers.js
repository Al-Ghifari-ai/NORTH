// Provider registry: BYOK, OpenAI-compatible + native adapters.
// Anthropic/Gemini use native APIs (browser CORS may vary by provider).
// Keys live only in localStorage on this device. Never hardcode keys here.

export const PROVIDER_TEMPLATES = [
  { id:'openai', name:'OpenAI / ChatGPT', type:'openai', baseUrl:'https://api.openai.com/v1', models:['gpt-4o-mini','gpt-4o','gpt-4.1-mini'], keyUrl:'https://platform.openai.com/api-keys', hint:'API key OpenAI. Bukan langganan ChatGPT Plus.' },
  { id:'anthropic', name:'Anthropic (Claude)', type:'anthropic', baseUrl:'https://api.anthropic.com', models:['claude-3-5-sonnet-latest','claude-3-5-haiku-latest'], keyUrl:'https://console.anthropic.com/settings/keys', hint:'API key Anthropic. Header khusus x-api-key + anthropic-version.' },
  { id:'gemini', name:'Google Gemini', type:'gemini', baseUrl:'https://generativelanguage.googleapis.com/v1beta', models:['gemini-2.0-flash','gemini-1.5-flash'], keyUrl:'https://aistudio.google.com/apikey', hint:'API key dari AI Studio. Model dipanggil lewat endpoint native Gemini.' },
  { id:'deepseek', name:'DeepSeek', type:'openai', baseUrl:'https://api.deepseek.com/v1', models:['deepseek-chat','deepseek-reasoner'], keyUrl:'https://platform.deepseek.com/api_keys', hint:'API key DeepSeek. OpenAI-compatible.' },
  { id:'openrouter', name:'OpenRouter', type:'openai', baseUrl:'https://openrouter.ai/api/v1', models:['openai/gpt-4o-mini','anthropic/claude-3.5-sonnet','google/gemini-flash-1.5'], keyUrl:'https://openrouter.ai/keys', hint:'Satu key untuk banyak model. Tambahkan HTTP-Referer bila diminta.' },
  { id:'codex', name:'Codex (OpenAI API)', type:'openai', baseUrl:'https://api.openai.com/v1', models:['gpt-4o-mini','gpt-4o'], keyUrl:'https://platform.openai.com/api-keys', hint:'Endpoint API OpenAI yang sama dengan OpenAI. Login ChatGPT Plus/Pro saja tidak bisa dipakai — tetap butuh API key dari platform.openai.com.' },
  { id:'mistral', name:'Mistral', type:'openai', baseUrl:'https://api.mistral.ai/v1', models:['mistral-small-latest','mistral-large-latest'], keyUrl:'https://console.mistral.ai/api-keys', hint:'API key Mistral. OpenAI-compatible.' },
  { id:'nvidia', name:'NVIDIA NIM', type:'openai', baseUrl:'https://integrate.api.nvidia.com/v1', models:['meta/llama-3.1-8b-instruct','microsoft/phi-3-mini-4k-instruct'], keyUrl:'https://build.nvidia.com/', hint:'API key NVIDIA build.nvidia.com. OpenAI-compatible.' },
  { id:'kimi', name:'Moonshot / Kimi', type:'openai', baseUrl:'https://api.moonshot.ai/v1', models:['moonshot-v1-8k','moonshot-v1-32k'], keyUrl:'https://platform.moonshot.ai/', hint:'Moonshot AI. OpenAI-compatible.' },
  { id:'glm', name:'Zhipu / GLM', type:'openai', baseUrl:'https://open.bigmodel.cn/api/paas/v4', models:['glm-4-flash','glm-4-plus'], keyUrl:'https://open.bigmodel.cn/', hint:'Zhipu AI. OpenAI-compatible.' },
  { id:'ollama', name:'Ollama (lokal)', type:'openai', baseUrl:'http://localhost:11434/v1', models:['llama3.1','qwen2.5'], keyUrl:'https://ollama.com/download', hint:'Jalankan Ollama lokal. Aktifkan CORS: OLLAMA_ORIGINS=* lalu pull model.' },
  { id:'lmstudio', name:'LM Studio (lokal)', type:'openai', baseUrl:'http://localhost:1234/v1', models:['local-model'], keyUrl:'https://lmstudio.ai/', hint:'LM Studio server lokal port 1234. Key bebas bila diminta.' },
  { id:'custom', name:'Custom OpenAI-compatible', type:'openai', baseUrl:'https://api.example.com/v1', models:['custom-model'], keyUrl:'', hint:'Endpoint kompatibel OpenAI /chat/completions.' },
];

export const PROVIDER_DISPLAY_NAMES = {
  openai:'OpenAI',
  codex:'Codex',
  anthropic:'Claude',
  gemini:'Gemini',
  deepseek:'DeepSeek',
  openrouter:'OpenRouter',
  mistral:'Mistral',
  nvidia:'NVIDIA',
  kimi:'Kimi',
  glm:'GLM',
  ollama:'Ollama',
  lmstudio:'LM Studio',
  custom:'Custom',
};

export function providerDisplayName(p){
  if(!p) return 'Provider AI';
  if(p.templateId && PROVIDER_DISPLAY_NAMES[p.templateId]) return PROVIDER_DISPLAY_NAMES[p.templateId];
  const id = String(p.id||'');
  for(const key of Object.keys(PROVIDER_DISPLAY_NAMES)){
    if(id.startsWith(key)) return PROVIDER_DISPLAY_NAMES[key];
  }
  const configuredName = String(p.name||'').trim();
  if(configuredName && !/^myai$/i.test(configuredName)) return configuredName;
  return 'Custom';
}

export function newProviderFromTemplate(tpl){
  return { id: tpl.id + '-' + Date.now().toString(36), templateId: tpl.id, name: tpl.name, type: tpl.type,
    baseUrl: tpl.baseUrl, apiKey:'', model: tpl.models[0]||'', models:[...(tpl.models||[])], customHeaders:{} };
}

// Hanya Custom yang menampilkan base URL + pilihan model ke pengguna.
// Provider bawaan (Claude, Gemini, OpenAI/Codex, dst.) endpoint-nya tetap
// dari template; model diambil otomatis dari /models saat menghubungkan.
export function isCustomProvider(p){
  return !p || p.templateId === 'custom' || (!p.templateId && !PROVIDER_DISPLAY_NAMES[String(p.type||'')]);
}
export function isLocalProvider(p){
  return p && (p.templateId === 'ollama' || p.templateId === 'lmstudio');
}
export function pickDefaultModel(models, current){
  const list = (models||[]).filter(Boolean);
  if(current && list.includes(current)) return current;
  return list.find(m=>!/embed|whisper|tts|rerank|moderation|transcri|parakeet|diariz/i.test(m)) || list[0] || '';
}

const sleep = ms => new Promise(r=>setTimeout(r,ms));

let tauriInvokePromise = null;
async function tauriInvoke(command, args){
  if(!tauriInvokePromise){
    tauriInvokePromise = import('@tauri-apps/api/core').then(m=>m.invoke);
  }
  const invoke = await tauriInvokePromise;
  return invoke(command, args);
}

function responseErrorMessage(data, text){
  const candidates = [
    data?.error?.message,
    data?.error?.detail,
    data?.detail,
    data?.message,
    data?.error,
    data?.errors?.[0]?.message,
  ];
  for(const candidate of candidates){
    if(typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    if(candidate && typeof candidate === 'object'){
      const nested = candidate.message || candidate.detail || candidate.code;
      if(nested) return String(nested);
    }
  }
  return String(text || '').replace(/\s+/g,' ').trim().slice(0,500);
}

export function stripReasoningText(raw, isStreaming = false){
  let s = String(raw || '');
  // Hapus blok reasoning tertutup (<think>, <thought>, <|thought|>)
  s = s.replace(/<(?:think|thought|\|thought\|)>([\s\S]*?)<\/?(?:think|thought|\|thought\|)>/gi, '');
  // Saat streaming, sembunyikan blok reasoning yang masih terbuka
  if(isStreaming){
    s = s.replace(/<(?:think|thought|\|thought\|)>[\s\S]*$/gi, '');
  }
  return s.replace(/^\s+/, '');
}

function isThoughtPart(part){
  if(!part || typeof part !== 'object') return false;
  if(part.thought === true) return true;
  const t = String(part.type || '').toLowerCase();
  return t === 'thinking' || t === 'thought' || t === 'reasoning' || t === 'redacted_thinking';
}

function textFromContent(content){
  if(typeof content === 'string') return content;
  if(Array.isArray(content)){
    return content.map(part=>{
      if(typeof part === 'string') return part;
      if(isThoughtPart(part)) return '';
      // Gemini parts pakai {text} tanpa type; Responses pakai type output_text.
      if(typeof part?.text === 'string' && part.text) return part.text;
      if(typeof part?.content === 'string') return part.content;
      if(part?.content != null) return textFromContent(part.content);
      if(part?.text != null) return textFromContent(part.text);
      if(Array.isArray(part?.parts)) return textFromContent(part.parts);
      return '';
    }).join('');
  }
  if(content && typeof content === 'object'){
    if(isThoughtPart(content)) return '';
    if(typeof content.text === 'string') return content.text;
    if(Array.isArray(content.parts)) return textFromContent(content.parts);
    if(typeof content.content === 'string') return content.content;
    if(content.content != null) return textFromContent(content.content);
  }
  return '';
}

function extractOutputItemsText(items){
  if(!Array.isArray(items)) return '';
  return items.map(item=>{
    const nested = textFromContent(item?.content);
    if(nested.trim()) return nested;
    return textFromContent(item?.text || item?.message || '');
  }).join('');
}

function extractChatText(data){
  if(!data || typeof data !== 'object') return '';
  const clean = (s) => stripReasoningText(s, false).trim();
  const direct = clean(textFromContent(data.output_text || data.text || data.response || data.answer));
  if(direct) return direct;

  const choices = Array.isArray(data.choices) ? data.choices : [];
  for(const choice of choices){
    const messageText = clean(textFromContent(choice?.message?.content));
    if(messageText) return messageText;
    const textText = clean(textFromContent(choice?.text));
    if(textText) return textText;
    const deltaText = clean(textFromContent(choice?.delta?.content));
    if(deltaText) return deltaText;
  }

  const contentText = clean(textFromContent(data.content));
  if(contentText) return contentText;

  const outputText = clean(extractOutputItemsText(data.output) || textFromContent(data.output));
  if(outputText) return outputText;

  const candidatesText = clean((Array.isArray(data.candidates) ? data.candidates : [])
    .map(candidate => textFromContent(candidate?.content?.parts || candidate?.content || candidate?.text))
    .join(''));
  if(candidatesText) return candidatesText;

  return '';
}

function extractModelIds(data){
  if(!data || typeof data !== 'object') return [];
  const lists = [data.data, data.models, data.output, data.results];
  for(const list of lists){
    if(!Array.isArray(list)) continue;
    const models = list.map(item=>{
      if(typeof item === 'string') return item;
      if(Array.isArray(item)) return '';
      return String(item?.id || item?.name || item?.model || '').replace(/^models\//,'');
    }).filter(Boolean);
    if(models.length) return models;
  }
  return [];
}

function parseResponseBody(text){
  const raw = String(text || '').trim();
  if(!raw) return null;
  try{ return JSON.parse(raw); }catch{}
  if(raw.startsWith('data:')){
    let acc = '';
    for(const line of raw.split(/\r?\n/)){
      const payload = line.replace(/^data:\s*/,'').trim();
      if(!payload || payload === '[DONE]') continue;
      try{ acc += extractChatText(JSON.parse(payload)); }catch{}
    }
    if(acc.trim()) return { text: acc };
  }
  return null;
}

export const __northResponseInternalsForTests = { extractChatText, extractModelIds, parseResponseBody, responseErrorMessage, textFromContent };

async function fetchJSON(url, opts, timeoutMs=30000){
  const clean = {...opts};
  delete clean.signal;
  const method = String(clean.method || 'GET').toUpperCase();
  const headers = {};
  Object.entries(clean.headers || {}).forEach(([k,v])=>{ if(k && v!==undefined && v!==null) headers[k]=String(v); });
  const body = clean.body == null ? null : String(clean.body);

  let status;
  let text;
  try{
    const response = await tauriInvoke('http_request', {
      request: { url, method, headers, body, timeoutMs: Math.max(1000, timeoutMs||30000) },
    });
    status = Number(response?.status || 0);
    text = String(response?.body || '');
  }catch(bridgeError){
    // Browser/dev fallback. Packaged Tauri uses the native bridge above, bypassing WebView CORS.
    const ctrl = new AbortController();
    const timer = setTimeout(()=>ctrl.abort(), timeoutMs||30000);
    try{
      const res = await fetch(url, { ...clean, signal: ctrl.signal });
      status = res.status;
      text = await res.text();
    }finally{ clearTimeout(timer); }
    if(bridgeError && typeof bridgeError === 'string' && bridgeError.includes('cannot read')){
      // Fall through to fetch result/error handling below.
    }
  }

  let data = parseResponseBody(text);
  if(typeof data === 'string') data = { text: data };
  if(Array.isArray(data)) data = { output: data };
  if(status && (status < 200 || status >= 300)){
    const msg = responseErrorMessage(data, text) || ('HTTP '+status);
    const err = new Error(typeof msg==='string'?msg:JSON.stringify(msg));
    err.status=status; err.body=data; throw err;
  }
  if(!status || Number.isNaN(status)){
    throw new Error('Respons bridge kosong. Jalankan build NORTH terbaru, lalu coba Tes koneksi lagi.');
  }
  if(data == null && text.trim()){
    const err = new Error('Provider mengembalikan respons non-JSON: '+text.trim().slice(0,240));
    err.status=status; err.body=null; throw err;
  }
  if(data?.error){
    const err = new Error(responseErrorMessage(data, text) || 'Provider mengembalikan error.');
    err.status=status; err.body=data; throw err;
  }
  return data;
}

function authHeaders(p){
  const h={ 'Content-Type':'application/json' };
  if(p.type==='anthropic'){ h['x-api-key']=p.apiKey||''; h['anthropic-version']='2023-06-01'; h['anthropic-dangerous-direct-browser-access']='true'; }
  else if(p.type!=='gemini' && p.apiKey){ h['Authorization']='Bearer '+p.apiKey; }
  if(p.customHeaders && typeof p.customHeaders==='object'){ Object.entries(p.customHeaders).forEach(([k,v])=>{ if(k&&v) h[k]=v }); }
  return h;
}

export async function testConnection(p){
  if(!p || !p.baseUrl) throw new Error('Base URL kosong.');
  const base = p.baseUrl.replace(/\/+$/,'');
  if(p.type==='anthropic' && /\/v1(?:\/messages|\/models)?$/.test(base)){
    return testConnection({...p, baseUrl: base.replace(/\/v1(?:\/messages|\/models)?$/,'')});
  }
  if(p.type==='openai' && /\/chat\/completions$/.test(base)){
    return testConnection({...p, baseUrl: base.replace(/\/chat\/completions$/,'')});
  }
  if(p.type==='gemini'){
    const key = encodeURIComponent(p.apiKey||'');
    const url = base + '/models?key=' + key;
    const data = await fetchJSON(url, {method:'GET'}, 20000);
    const models = extractModelIds(data);
    return { ok:true, models: models.slice(0,300), message:'Terhubung ke Gemini. '+models.length+' model ditemukan.' };
  }
  if(p.type==='anthropic'){
    // Anthropic has no public models list for all keys; probe messages with tiny request via models endpoint fallback.
    try{
      const data = await fetchJSON(base + '/v1/models', {method:'GET', headers:authHeaders(p)}, 20000);
      const models = extractModelIds(data);
      return { ok:true, models, message:'Terhubung ke Anthropic.' };
    }catch(e){
      // Fallback: tiny completion
      const data = await chatCompletion(p, [{role:'user',content:'ping'}], {maxTokens:5});
      return { ok:true, models:[p.model].filter(Boolean), message:'Terhubung ke Anthropic (probe chat).' };
    }
  }
  // OpenAI-compatible: GET /models
  const data = await fetchJSON(base + '/models', {method:'GET', headers:authHeaders(p)}, 20000);
  const models = extractModelIds(data);
  return { ok:true, models: models.slice(0,300), message:'Terhubung. '+models.length+' model ditemukan.' };
}

export async function fetchModels(p){
  const r = await testConnection(p);
  return r.models && r.models.length ? r.models : (p.models||[]);
}

export async function chatCompletion(p, messages, opts={}){
  if(!p) throw new Error('Belum ada provider aktif.');
  const base=(p.baseUrl||'').replace(/\/+$/,'');
  const model=p.model;
  if(!model) throw new Error('Model belum dipilih untuk '+providerDisplayName(p)+'.');
  const sys = opts.system || '';
  const msgs = sys ? [{role:'system',content:sys}, ...messages] : messages;

  if(p.type==='anthropic'){
    const root = base.replace(/\/v1(?:\/messages|\/models)?$/,'') || base;
    const system = msgs.filter(m=>m.role==='system').map(m=>m.content).join('\n\n');
    const anthMsgs = msgs.filter(m=>m.role!=='system').map(m=>({role:m.role==='assistant'?'assistant':'user', content:String(m.content||'')}));
    const body={ model, max_tokens: opts.maxTokens||1500, temperature: opts.temperature??0.7, messages: anthMsgs };
    if(system) body.system=system;
    const data = await fetchJSON(root + '/v1/messages', {method:'POST', headers:authHeaders(p), body:JSON.stringify(body)}, opts.timeoutMs||60000);
    const text = extractChatText(data);
    if(!text) throw new Error('Respons kosong dari Anthropic. Coba lagi atau ganti model.');
    return text;
  }
  if(p.type==='gemini'){
    const key=encodeURIComponent(p.apiKey||'');
    const systemText = msgs.filter(m=>m.role==='system').map(m=>m.content).join('\n\n');
    const contents = msgs.filter(m=>m.role!=='system').map(m=>({ role:m.role==='assistant'?'model':'user', parts:[{text:String(m.content||'')}]}));
    const body={ contents, generationConfig:{ temperature: opts.temperature??0.7, maxOutputTokens: opts.maxTokens||1500 } };
    if(systemText) body.systemInstruction={parts:[{text:systemText}]};
    const url = base + '/models/' + encodeURIComponent(model) + ':generateContent?key=' + key;
    const data = await fetchJSON(url, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)}, opts.timeoutMs||60000);
    const text = extractChatText(data);
    if(!text) throw new Error('Gemini tidak memberi teks. Cek model / safety / kuota. ' + JSON.stringify(data).slice(0,300));
    return text;
  }
  // OpenAI-compatible. Accept either a versioned root or a full chat endpoint in saved settings.
  const root = base.replace(/\/chat\/completions$/,'');
  const body={ model, messages: msgs.map(m=>({role:m.role, content:String(m.content||'')})), temperature: opts.temperature??0.7, max_tokens: opts.maxTokens||1500, stream:false };
  if(opts.jsonMode){ body.response_format={type:'json_object'}; }
  const data = await fetchJSON(root + '/chat/completions', {method:'POST', headers:authHeaders(p), body:JSON.stringify(body)}, opts.timeoutMs||60000);
  const text = extractChatText(data);
  if(!text) throw new Error('Respons kosong atau format respons provider tidak dikenali. Coba model lain di menu Penyedia AI. Detail: ' + JSON.stringify(data).slice(0,300));
  return text;
}

/**
 * Streaming completion over fetch + SSE. Works for OpenAI-compatible, Anthropic
 * and Gemini. If the WebView blocks the direct request (CORS/offline), the
 * caller should fall back to chatCompletion() through the Tauri bridge.
 * onDelta receives incremental text; returns the full accumulated text.
 */
export async function chatCompletionStream(p, messages, opts={}, onDelta){
  if(!p) throw new Error('Belum ada provider aktif.');
  const base=(p.baseUrl||'').replace(/\/+$/,'');
  const model=p.model;
  if(!model) throw new Error('Model belum dipilih untuk '+providerDisplayName(p)+'.');
  const sys = opts.system || '';
  const msgs = sys ? [{role:'system',content:sys}, ...messages] : messages;
  let url, headers=authHeaders(p), body;

  if(p.type==='anthropic'){
    const root = base.replace(/\/v1(?:\/messages|\/models)?$/,'') || base;
    const system = msgs.filter(m=>m.role==='system').map(m=>m.content).join('\n\n');
    const anthMsgs = msgs.filter(m=>m.role!=='system').map(m=>({role:m.role==='assistant'?'assistant':'user', content:String(m.content||'')}));
    body={ model, max_tokens: opts.maxTokens||1500, temperature: opts.temperature??0.7, messages: anthMsgs, stream:true };
    if(system) body.system=system;
    url = root + '/v1/messages';
  }else if(p.type==='gemini'){
    const key=encodeURIComponent(p.apiKey||'');
    const systemText = msgs.filter(m=>m.role==='system').map(m=>m.content).join('\n\n');
    const contents = msgs.filter(m=>m.role!=='system').map(m=>({ role:m.role==='assistant'?'model':'user', parts:[{text:String(m.content||'')}]}));
    body={ contents, generationConfig:{ temperature: opts.temperature??0.7, maxOutputTokens: opts.maxTokens||1500 } };
    if(systemText) body.systemInstruction={parts:[{text:systemText}]};
    url = base + '/models/' + encodeURIComponent(model) + ':streamGenerateContent?alt=sse&key=' + key;
    headers = { 'Content-Type':'application/json' };
  }else{
    const root = base.replace(/\/chat\/completions$/,'');
    body={ model, messages: msgs.map(m=>({role:m.role, content:String(m.content||'')})), temperature: opts.temperature??0.7, max_tokens: opts.maxTokens||1500, stream:true };
    url = root + '/chat/completions';
  }

  const ctrl = new AbortController();
  const timer = setTimeout(()=>ctrl.abort(), opts.timeoutMs||120000);
  let response;
  try{
    response = await fetch(url, { method:'POST', headers, body:JSON.stringify(body), signal:ctrl.signal });
  }catch(e){
    clearTimeout(timer);
    throw new Error('STREAM_FETCH_FAILED: '+(e?.message||e));
  }
  if(!response.ok){
    const text = await response.text().catch(()=> '');
    clearTimeout(timer);
    const data = parseResponseBody(text);
    const msg = responseErrorMessage(data, text) || ('HTTP '+response.status);
    const err = new Error(typeof msg==='string'?msg:JSON.stringify(msg));
    err.status=response.status; throw err;
  }
  if(!response.body){
    clearTimeout(timer);
    const text = await response.text();
    const data = parseResponseBody(text);
    const full = extractChatText(data);
    if(full && onDelta) onDelta(full);
    return full;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer=''; let acc=''; let raw='';
  const emit = (payload) => {
    let delta='';
    if(p.type==='anthropic'){
      if(payload.type==='content_block_delta') delta = payload.delta?.text || '';
    }else if(p.type==='gemini'){
      const parts = payload.candidates?.[0]?.content?.parts || [];
      delta = parts.filter(x => x && !isThoughtPart(x)).map(x => x?.text || '').join('');
    }else{
      delta = textFromContent(payload.choices?.[0]?.delta?.content);
    }
    if(delta){ acc += delta; if(onDelta) onDelta(delta); }
  };
  try{
    while(true){
      const { value, done } = await reader.read();
      if(done) break;
      const chunk = decoder.decode(value, { stream:true });
      raw += chunk;
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for(const line of lines){
        const t = line.trim();
        if(!t || t.startsWith(':') || /^event:/.test(t)) continue;
        const payloadText = t.replace(/^data:\s*/,'');
        if(!payloadText || payloadText === '[DONE]') continue;
        if(payloadText !== t || /^event:/.test(line) === false){
          // only parse data: lines (or plain JSON lines)
        }
        try{ emit(JSON.parse(payloadText)); }catch(e){ /* partial json line, skip */ }
      }
    }
  }finally{
    clearTimeout(timer);
  }
  if(!acc.trim()){
    // Server may have replied with a plain JSON body instead of SSE.
    const data = parseResponseBody(raw);
    const full = extractChatText(data);
    if(full.trim()){ if(onDelta) onDelta(full); return full; }
    throw new Error('Respons streaming kosong. Coba lagi atau matikan streaming di Pengaturan.');
  }
  return stripReasoningText(acc, false);
}

export async function chatWithRetry(p, messages, opts={}){
  const tries = opts.retries ?? 1;
  let last;
  for(let i=0;i<=tries;i++){
    try{ return await chatCompletion(p, messages, opts) }
    catch(e){
      last=e;
      const status=e.status;
      const retryable = !status || status===408 || status===429 || status>=500;
      if(!retryable || i===tries) throw e;
      await sleep(600*(i+1));
    }
  }
  throw last;
}

// ---- Web search: Wikipedia API (no key, CORS open). Facts only, model must cite. ----
function stripTags(s){ return String(s||'').replace(/<[^>]*>/g,'').replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/&#039;/g,"'").trim(); }
async function wikiSearch(lang, query, limit){
  const url='https://'+lang+'.wikipedia.org/w/api.php?action=query&list=search&srsearch='+encodeURIComponent(query)+'&format=json&srlimit='+limit;
  const data=await fetchJSON(url,{method:'GET'},15000);
  return ((data.query&&data.query.search)||[]).slice(0,limit).map(h=>({
    title: stripTags(h.title),
    url: 'https://'+lang+'.wikipedia.org/wiki/'+encodeURIComponent(String(h.title||'').replace(/ /g,'_')),
    snippet: stripTags(h.snippet).slice(0,400),
    source: lang.toUpperCase()+' Wikipedia',
  })).filter(x=>x.title);
}
export async function webSearch(query, limit=5){
  const out=[];
  try{ out.push(...await wikiSearch('id', query, Math.max(2,Math.ceil(limit/2)))); }catch{}
  try{ if(out.length<limit) out.push(...await wikiSearch('en', query, limit-out.length)); }catch{}
  return out.slice(0,limit);
}

export function extractJSON(text){
  if(!text) return null;
  const t=String(text).trim();
  try{ return JSON.parse(t) }catch{}
  const m=t.match(/\{[\s\S]*\}/);
  if(m){ try{ return JSON.parse(m[0]) }catch{} }
  const a=t.match(/\[[\s\S]*\]/);
  if(a){ try{ return JSON.parse(a[0]) }catch{} }
  return null;
}
