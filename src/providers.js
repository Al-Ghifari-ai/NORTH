import { stripReasoningAndSlop } from './prompts.js';

export const PROVIDERS = [
  {
    id: 'openai',
    name: 'OpenAI',
    type: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4.1-mini',
    models: ['gpt-4.1-mini', 'gpt-4o-mini', 'gpt-4.1', 'o4-mini'],
    needsKey: true,
  },
  {
    id: 'claude',
    name: 'Claude',
    type: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-sonnet-4-20250514',
    models: ['claude-sonnet-4-20250514', 'claude-3-7-sonnet-latest', 'claude-3-5-haiku-latest'],
    needsKey: true,
  },
  {
    id: 'gemini',
    name: 'Gemini',
    type: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-3.5-flash-lite',
    models: ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-2.5-flash', 'gemini-2.5-pro'],
    needsKey: true,
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    type: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    needsKey: true,
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    type: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-4o-mini',
    models: ['openai/gpt-4o-mini', 'google/gemini-2.5-flash', 'deepseek/deepseek-chat'],
    needsKey: true,
  },
  {
    id: 'codex',
    name: 'Codex',
    type: 'cli',
    cliKind: 'codex',
    baseUrl: '',
    defaultModel: 'gpt-5.3-codex',
    models: ['gpt-5.3-codex', 'gpt-5.2-codex', 'gpt-5.1-codex', 'o4-mini'],
    needsKey: false,
    planLabel: 'ChatGPT Plus / Pro (Codex CLI)',
    docsUrl: 'https://chatgpt.com/codex',
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    type: 'cli',
    cliKind: 'antigravity',
    baseUrl: '',
    defaultModel: 'gemini-4-hydrogen-medium',
    models: ['gemini-4-neon-medium', 'gemini-4-neon-high', 'gemini-4-neon-low', 'gemini-4-hydrogen-medium', 'gemini-4-hydrogen-high', 'gemini-4-hydrogen-low', 'gemini-4-carbon-medium', 'gemini-4-carbon-high', 'gemini-4-carbon-low'],
    needsKey: false,
    planLabel: 'Google AI Pro / Ultra (Antigravity CLI)',
    docsUrl: 'https://antigravity.google/docs/cli/reference/',
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    type: 'cli',
    cliKind: 'opencode',
    baseUrl: '',
    defaultModel: '',
    models: [],
    needsKey: false,
    planLabel: 'OpenCode CLI (Multi-Provider)',
    docsUrl: 'https://opencode.ai/docs/cli/',
  },
  {
    id: 'claudecode',
    name: 'Claude Code',
    type: 'cli',
    cliKind: 'claudecode',
    baseUrl: '',
    defaultModel: 'sonnet',
    models: ['sonnet', 'opus', 'haiku'],
    needsKey: false,
    planLabel: 'Claude Pro / Max (Claude Code CLI)',
    docsUrl: 'https://code.claude.com/docs/en/cli-reference',
  },
  {
    id: 'commandcode',
    name: 'Command Code',
    type: 'cli',
    cliKind: 'commandcode',
    baseUrl: '',
    defaultModel: '',
    models: [],
    needsKey: false,
    planLabel: 'Command Code CLI (Open Models)',
    docsUrl: 'https://commandcode.ai/docs/quickstart',
  },
  {
    id: 'mistral',
    name: 'Mistral',
    type: 'openai',
    baseUrl: 'https://api.mistral.ai/v1',
    defaultModel: 'mistral-small-latest',
    models: ['mistral-small-latest', 'mistral-large-latest'],
    needsKey: true,
  },
  {
    id: 'nvidia',
    name: 'NVIDIA',
    type: 'openai',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    defaultModel: 'qwen/qwen2.5-72b-instruct',
    models: [
      'qwen/qwen2.5-72b-instruct',
      'deepseek-ai/deepseek-r1',
      'meta/llama-3.1-8b-instruct',
      'mistralai/mistral-large-2-instruct',
    ],
    needsKey: true,
  },
  {
    id: 'kimi',
    name: 'Kimi',
    type: 'openai',
    baseUrl: 'https://api.moonshot.ai/v1',
    defaultModel: 'kimi-k2-0711-preview',
    models: ['kimi-k2-0711-preview', 'moonshot-v1-8k', 'moonshot-v1-32k'],
    needsKey: true,
  },
  {
    id: 'glm',
    name: 'GLM',
    type: 'openai',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4-flash',
    models: ['glm-4-flash', 'glm-4-plus'],
    needsKey: true,
  },
  {
    id: 'ollama',
    name: 'Ollama',
    type: 'openai',
    baseUrl: 'http://127.0.0.1:11434/v1',
    defaultModel: 'llama3.2',
    models: ['llama3.2', 'qwen2.5', 'gemma2'],
    needsKey: false,
  },
  {
    id: 'lmstudio',
    name: 'LM Studio',
    type: 'openai',
    baseUrl: 'http://127.0.0.1:1234/v1',
    defaultModel: 'local-model',
    models: ['local-model'],
    needsKey: false,
  },
  {
    id: 'custom',
    name: 'Custom',
    type: 'openai',
    baseUrl: 'http://localhost:20128/v1',
    defaultModel: '',
    models: [],
    needsKey: false,
  },
];

export function getProvider(id) {
  return PROVIDERS.find((p) => p.id === id) || PROVIDERS[3];
}

function getTauriInvoke() {
  if (typeof window === 'undefined') return null;
  if (window.__TAURI_INTERNALS__ && typeof window.__TAURI_INTERNALS__.invoke === 'function') {
    return window.__TAURI_INTERNALS__.invoke;
  }
  if (window.__TAURI__?.core?.invoke) {
    return window.__TAURI__.core.invoke;
  }
  return null;
}


export async function cliCheckStatus(cliKind, passive = true) {
  const invoke = getTauriInvoke();
  if (!invoke) {
    return {
      installed: false,
      loggedIn: false,
      version: '',
      binaryPath: '',
      models: [],
      message: 'Integrasi CLI hanya berjalan di aplikasi desktop NORTH (Windows/macOS).',
    };
  }
  return invoke('cli_check_status', { cliKind, passive });
}


export async function cliGetUsage(cliKind, passive = true) {
  const invoke = getTauriInvoke();
  if (!invoke) {
    return {
      cliKind,
      installed: false,
      loggedIn: false,
      planLabel: cliKind,
      percentUsed: null,
      headline: 'Hanya tersedia di aplikasi desktop NORTH',
      detail: 'Jalankan NORTH di Windows atau macOS untuk membaca usage paket CLI.',
      models: [],
      checkedAt: Date.now(),
    };
  }
  return invoke('cli_get_usage', { cliKind, passive });
}

export async function cliStartLogin(cliKind) {
  const invoke = getTauriInvoke();
  if (!invoke) {
    throw new Error('Login CLI hanya tersedia di aplikasi desktop NORTH.');
  }
  return invoke('cli_login', { cliKind });
}

export async function cliSubmitLoginCode(cliKind, code) {
  const invoke = getTauriInvoke();
  if (!invoke) {
    throw new Error('Login CLI hanya tersedia di aplikasi desktop NORTH.');
  }
  return invoke('cli_submit_login_code', { cliKind, code });
}

function formatCliPrompt(systemPrompt, messages) {
  const lines = [];
  if (systemPrompt && systemPrompt.trim()) {
    lines.push(`[SYSTEM INSTRUCTIONS]\n${systemPrompt.trim()}`);
  }
  for (const m of messages || []) {
    const role = m.role === 'assistant' ? 'Assistant' : 'User';
    lines.push(`[${role}]\n${String(m.content || '').trim()}`);
  }
  lines.push('[Assistant]');
  return lines.join('\n\n');
}

async function callCliOnce({ cliKind, model, systemPrompt, messages }) {
  const invoke = getTauriInvoke();
  if (!invoke) {
    throw new Error('Integrasi CLI Antigravity/Codex hanya tersedia di aplikasi desktop NORTH.');
  }
  const prompt = formatCliPrompt(systemPrompt, messages);
  const raw = await invoke('cli_chat', {
    cliKind,
    model: model || null,
    prompt,
  });
  return stripReasoningAndSlop(String(raw || ''));
}

function normalizeHeaders(headers = {}) {
  const out = {};
  for (const [k, v] of Object.entries(headers)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      out[k.trim().toLowerCase()] = String(v).trim();
    }
  }
  return out;
}

function resolveBaseUrl(provider, customConfig) {
  const raw =
    provider.id === 'custom' || provider.id === 'ollama' || provider.id === 'lmstudio'
      ? customConfig?.baseUrl || provider.baseUrl
      : provider.baseUrl;
  return String(raw || provider.baseUrl).trim().replace(/\/+$/, '');
}

function extractReadableError(providerName, status, rawBody) {
  try {
    const parsed = JSON.parse(rawBody);
    const msg =
      parsed?.error?.message ||
      parsed?.message ||
      parsed?.detail ||
      (typeof parsed?.error === 'string' ? parsed.error : '');
    if (msg) return `${providerName} (${status}): ${msg}`;
  } catch {
    // plain text error
  }
  const trimmed = String(rawBody || '').trim().slice(0, 240);
  return `${providerName} (${status}): ${trimmed || 'Request failed'}`;
}

async function transportRequest({ url, method = 'POST', headers = {}, body, timeoutMs = 60000 }) {
  const baseHeaders = method === 'GET' ? {} : { 'content-type': 'application/json' };
  const normHeaders = normalizeHeaders({ ...baseHeaders, ...headers });
  const serializedBody =
    method === 'GET' || body === undefined || body === null
      ? undefined
      : typeof body === 'string'
        ? body
        : JSON.stringify(body);

  const directInvoke = getTauriInvoke();
  if (directInvoke) {
    return await directInvoke('http_request', {
      payload: {
        url,
        method,
        headers: normHeaders,
        body: serializedBody,
        timeoutMs,
      },
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      headers: normHeaders,
      body: serializedBody,
      signal: controller.signal,
    });
    return {
      status: res.status,
      ok: res.ok,
      body: await res.text(),
    };
  } finally {
    clearTimeout(timer);
  }
}

const NON_CHAT_MODEL_RE =
  /(embed|embedding|whisper|tts|dall-e|imagen|veo|moderation|rerank|bge-|e5-|clip|stable-diffusion|flux|sdxl|audio|realtime|transcribe|speech|aqa|robotics|computer-use|guard|shield|reward|parse|ocr|deplot|kosmos|paligemma|vila|neva)/i;

function isLikelyChatModel(id, providerId) {
  const name = String(id || '').trim();
  if (!name) return false;
  // On Custom / local routers (like 9Router, LiteLLM, Ollama, LM Studio), keep almost everything except obvious embeddings/audio
  if (providerId === 'custom' || providerId === 'ollama' || providerId === 'lmstudio') {
    return !/(embed|embedding|whisper|tts|dall-e|rerank)/i.test(name);
  }
  if (NON_CHAT_MODEL_RE.test(name)) return false;
  if (providerId === 'openai' || providerId === 'codex') {
    return /^(gpt-|o[1345]|chatgpt-)/i.test(name) && !/(instruct|audio|realtime|search|image)/i.test(name);
  }
  return true;
}

function rankModels(models, providerId) {
  const unique = Array.from(new Set(models.map((m) => String(m || '').trim()).filter(Boolean)));
  if (providerId === 'custom' || providerId === 'ollama' || providerId === 'lmstudio') {
    return unique;
  }

  const score = (id) => {
    const low = id.toLowerCase();
    let s = 0;

    if (providerId === 'gemini') {
      // Extract numeric version e.g. gemini-3.5 -> 350, gemini-3.0 -> 300, gemini-2.5 -> 250
      const verMatch = low.match(/gemini-(\d+(?:\.\d+)?)/);
      if (verMatch) s += Math.round(parseFloat(verMatch[1]) * 100);
      if (low.includes('flash-lite')) s += 45;
      else if (low.includes('flash')) s += 40;
      else if (low.includes('pro')) s += 25;
      if (low.includes('latest')) s += 15;
      if (low.includes('preview')) s -= 5;
      if (low.includes('exp') || low.includes('thinking-exp')) s -= 20;
      if (low.includes('1.0') || low.includes('1.5') || low.includes('2.0')) s -= 120;
      return s;
    }

    if (providerId === 'nvidia') {
      if (low.includes('instruct') || low.includes('chat')) s += 40;
      if (low.startsWith('qwen/')) s += 35;
      if (low.startsWith('deepseek-ai/')) s += 32;
      if (low.startsWith('meta/llama-4') || low.startsWith('meta/llama-3.3') || low.startsWith('meta/llama-3.1')) s += 28;
      if (low.startsWith('mistralai/') || low.startsWith('google/gemma')) s += 22;
      if (low.startsWith('nvidia/')) s += 18;
      if (low.includes('vision') || low.includes('vlm')) s -= 15;
      return s;
    }

    if (providerId === 'openai' || providerId === 'codex') {
      if (low.startsWith('gpt-5')) s += 120;
      if (low.startsWith('gpt-4.1-mini')) s += 100;
      if (low.startsWith('gpt-4.1')) s += 95;
      if (low.startsWith('gpt-4o-mini')) s += 90;
      if (low.startsWith('gpt-4o')) s += 85;
      if (low.startsWith('o4-mini')) s += 80;
      if (low.startsWith('o3')) s += 70;
      if (/\d{4}-\d{2}-\d{2}/.test(low)) s -= 10; // prefer aliases over dated snapshots
      return s;
    }

    if (providerId === 'claude') {
      if (low.includes('sonnet-4')) s += 100;
      if (low.includes('opus-4')) s += 90;
      if (low.includes('3-7-sonnet')) s += 80;
      if (low.includes('3-5-haiku')) s += 75;
      if (low.includes('latest')) s += 15;
      return s;
    }

    if (providerId === 'deepseek') {
      if (low === 'deepseek-chat') s += 100;
      if (low === 'deepseek-reasoner') s += 80;
      return s;
    }

    if (providerId === 'mistral') {
      if (low === 'mistral-small-latest') s += 100;
      if (low === 'mistral-large-latest') s += 90;
      if (low.includes('latest')) s += 25;
      return s;
    }

    if (providerId === 'openrouter') {
      if (low.includes(':free')) s += 20;
      if (low.includes('flash') || low.includes('mini') || low.includes('deepseek')) s += 30;
      return s;
    }

    return s;
  };

  return unique.sort((a, b) => score(b) - score(a));
}

function parseOpenAIModelsPayload(rawBody) {
  const data = JSON.parse(rawBody);
  let list = [];
  if (Array.isArray(data)) {
    list = data;
  } else if (Array.isArray(data?.data)) {
    list = data.data;
  } else if (Array.isArray(data?.models)) {
    list = data.models;
  }
  return list
    .map((item) => {
      if (typeof item === 'string') return item;
      return item?.id || item?.name || item?.model || '';
    })
    .filter(Boolean);
}

export async function fetchAvailableModels({ providerId, apiKey, customConfig, timeoutMs = 15000 }) {
  const provider = getProvider(providerId);
  const key = (apiKey || '').trim();
  const baseUrl = resolveBaseUrl(provider, customConfig);

  // Official silent CLI path (Antigravity always, Codex when no API key is set)
  if (provider.type === 'cli') {
    const status = await cliCheckStatus(provider.cliKind, false);
    if (!status.installed) throw new Error(status.message);
    if (!status.loggedIn) throw new Error(status.message);
    return status.models && status.models.length > 0 ? status.models : provider.models;
  }

  if (provider.needsKey && !key) {
    throw new Error(`API key ${provider.name} belum diisi.`);
  }

  // 1. Google Gemini
  if (provider.type === 'gemini') {
    const res = await transportRequest({
      url: `${baseUrl}/models?key=${encodeURIComponent(key)}&pageSize=100`,
      method: 'GET',
      timeoutMs,
      headers: { 'x-goog-api-key': key },
    });
    if (!res.ok) {
      throw new Error(extractReadableError('Gemini', res.status, res.body));
    }
    const data = JSON.parse(res.body);
    const rawModels = (data?.models || [])
      .filter((m) => {
        const methods = m?.supportedGenerationMethods || [];
        return methods.length === 0 || methods.includes('generateContent');
      })
      .map((m) => String(m?.name || '').replace(/^models\//, ''))
      .filter((id) => isLikelyChatModel(id, 'gemini'));

    return rankModels(rawModels, 'gemini');
  }

  // 2. Anthropic Claude
  if (provider.type === 'anthropic') {
    const res = await transportRequest({
      url: `${baseUrl}/models`,
      method: 'GET',
      timeoutMs,
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
    });
    if (!res.ok) {
      throw new Error(extractReadableError('Claude', res.status, res.body));
    }
    const ids = parseOpenAIModelsPayload(res.body).filter((id) => isLikelyChatModel(id, 'claude'));
    return rankModels(ids, 'claude');
  }

  // 3. OpenAI-compatible (including OpenAI, DeepSeek, NVIDIA, OpenRouter, Mistral, Kimi, GLM, Ollama, LM Studio, Custom / 9Router)
  const headers = {};
  if (key) headers.authorization = `Bearer ${key}`;
  if (provider.id === 'openrouter') {
    headers['http-referer'] = 'https://github.com/Al-Ghifari-ai/NORTH';
    headers['x-title'] = 'NORTH';
  }

  let res = await transportRequest({
    url: `${baseUrl}/models`,
    method: 'GET',
    timeoutMs,
    headers,
  });

  // Fallback for custom endpoints entered without /v1 (e.g. http://localhost:20128)
  if (!res.ok && !/\/v\d+$/i.test(baseUrl) && (provider.id === 'custom' || provider.id === 'ollama' || provider.id === 'lmstudio')) {
    const altRes = await transportRequest({
      url: `${baseUrl}/v1/models`,
      method: 'GET',
      timeoutMs,
      headers,
    });
    if (altRes.ok) res = altRes;
  }

  // Ollama native /api/tags fallback
  if (!res.ok && provider.id === 'ollama') {
    const ollamaRoot = baseUrl.replace(/\/v1$/i, '');
    const tagsRes = await transportRequest({
      url: `${ollamaRoot}/api/tags`,
      method: 'GET',
      timeoutMs,
      headers,
    });
    if (tagsRes.ok) {
      const ids = parseOpenAIModelsPayload(tagsRes.body).filter((id) => isLikelyChatModel(id, 'ollama'));
      return rankModels(ids, 'ollama');
    }
  }

  if (!res.ok) {
    throw new Error(extractReadableError(provider.name, res.status, res.body));
  }

  const ids = parseOpenAIModelsPayload(res.body).filter((id) => isLikelyChatModel(id, provider.id));
  return rankModels(ids, provider.id);
}

async function callGeminiOnce({ baseUrl, model, key, systemPrompt, messages, temperature, maxTokens, effort, timeoutMs }) {
  const cleanModel = String(model || '').trim().replace(/^models\//, '');
  const url = `${baseUrl}/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(key)}`;
  const generationConfig = {
    temperature,
    maxOutputTokens: Math.max(maxTokens, 2048),
  };
  if (/^gemini-2\.5/i.test(cleanModel)) {
    generationConfig.thinkingConfig = {
      thinkingBudget: effort === 'low' ? 0 : effort === 'high' ? 2048 : 512,
    };
  }

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(m.content || '') }],
  }));

  const reqBody = {
    contents,
    generationConfig,
  };
  if (systemPrompt && systemPrompt.trim()) {
    reqBody.system_instruction = { parts: [{ text: systemPrompt }] };
  }

  return transportRequest({
    url,
    timeoutMs,
    headers: {
      'content-type': 'application/json',
      'x-goog-api-key': key,
    },
    body: reqBody,
  });
}

async function callOpenAICompatOnce({
  provider,
  baseUrl,
  model,
  key,
  systemPrompt,
  messages,
  temperature,
  maxTokens,
  effort,
  timeoutMs,
}) {
  const headers = { 'content-type': 'application/json' };
  if (key) headers.authorization = `Bearer ${key}`;
  if (provider.id === 'openrouter') {
    headers['http-referer'] = 'https://github.com/Al-Ghifari-ai/NORTH';
    headers['x-title'] = 'NORTH';
  }

  const isOpenAIReasoning = /^(o1|o3|o4|o5)/i.test(model);
  const reqBody = {
    model,
    stream: false,
    messages: [
      ...(systemPrompt && systemPrompt.trim() ? [{ role: 'system', content: systemPrompt }] : []),
      ...messages.map((m) => {
        const role = m.role === 'assistant' ? 'assistant' : 'user';
        const imgAtts = Array.isArray(m.attachments)
          ? m.attachments.filter((a) => a.kind === 'image' && a.dataUrl)
          : [];
        if (role === 'user' && imgAtts.length > 0) {
          return {
            role,
            content: [
              { type: 'text', text: String(m.content || '') },
              ...imgAtts.map((img) => ({
                type: 'image_url',
                image_url: { url: img.dataUrl },
              })),
            ],
          };
        }
        return { role, content: String(m.content || '') };
      }),
    ],
  };

  if (isOpenAIReasoning) {
    reqBody.reasoning_effort = effort;
    reqBody.max_completion_tokens = maxTokens;
  } else {
    reqBody.temperature = temperature;
    reqBody.max_tokens = maxTokens;
  }

  return transportRequest({
    url: `${baseUrl}/chat/completions`,
    timeoutMs,
    headers,
    body: reqBody,
  });
}

async function callAnthropicOnce({ baseUrl, model, key, systemPrompt, messages, maxTokens, timeoutMs }) {
  return transportRequest({
    url: `${baseUrl}/messages`,
    timeoutMs,
    headers: {
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: {
      model,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: messages.map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: String(m.content || ''),
      })),
    },
  });
}

function isModelUnavailableError(status, rawBody) {
  if (status === 404 || status === 410) return true;
  if (status === 400) {
    return /(model|not found|not available|end of life|deprecated|unsupported|no active credentials|does not exist|invalid model)/i.test(
      String(rawBody || '')
    );
  }
  return false;
}

function parseSseFallback(rawBody) {
  const lines = String(rawBody || '').split(/\r?\n/);
  let combined = '';
  let reasoningFallback = '';
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (!payload || payload === '[DONE]') continue;
    try {
      const chunk = JSON.parse(payload);
      const delta = chunk?.choices?.[0]?.delta;
      const msg = chunk?.choices?.[0]?.message;
      if (typeof delta?.content === 'string') combined += delta.content;
      else if (typeof msg?.content === 'string') combined += msg.content;
      else if (typeof chunk?.delta?.text === 'string') combined += chunk.delta.text;
      else if (typeof chunk?.candidates?.[0]?.content?.parts?.[0]?.text === 'string') {
        combined += chunk.candidates[0].content.parts[0].text;
      }
      if (typeof delta?.reasoning_content === 'string') reasoningFallback += delta.reasoning_content;
    } catch {
      // ignore non-JSON SSE keep-alive lines
    }
  }
  const finalTxt = combined.trim() || reasoningFallback.trim();
  if (!finalTxt) {
    throw new Error('Model mengembalikan stream kosong.');
  }
  return stripReasoningAndSlop(finalTxt);
}

function parseProviderReply(providerType, rawBody) {
  const trimmed = String(rawBody || '').trim();
  if (trimmed.startsWith('data:') || /^data:\s*\{/m.test(trimmed)) {
    return parseSseFallback(trimmed);
  }
  let data;
  try {
    data = JSON.parse(trimmed);
  } catch (err) {
    if (trimmed.includes('data:')) {
      return parseSseFallback(trimmed);
    }
    throw err;
  }
  if (providerType === 'anthropic') {
    const text = (data.content || [])
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('\n');
    return stripReasoningAndSlop(text);
  }
  if (providerType === 'gemini') {
    const parts = data.candidates?.[0]?.content?.parts || [];
    const text = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('\n');
    if (!text.trim()) {
      const reason = data.candidates?.[0]?.finishReason || 'EMPTY_RESPONSE';
      throw new Error(`Gemini returned no text (${reason}).`);
    }
    return stripReasoningAndSlop(text);
  }
  const msgObj = data.choices?.[0]?.message || {};
  let raw = '';
  if (typeof msgObj.content === 'string') {
    raw = msgObj.content;
  } else if (Array.isArray(msgObj.content)) {
    raw = msgObj.content
      .map((part) => (typeof part === 'string' ? part : part?.text || ''))
      .join('\n');
  } else if (typeof msgObj.reasoning_content === 'string') {
    raw = msgObj.reasoning_content;
  }
  return stripReasoningAndSlop(raw);
}

async function sendSingleModelRequest({
  provider,
  baseUrl,
  model,
  key,
  systemPrompt,
  messages,
  temperature,
  maxTokens,
  effort,
  timeoutMs,
}) {
  if (provider.type === 'anthropic') {
    return callAnthropicOnce({ baseUrl, model, key, systemPrompt, messages, maxTokens, timeoutMs });
  }
  if (provider.type === 'gemini') {
    return callGeminiOnce({ baseUrl, model, key, systemPrompt, messages, temperature, maxTokens, effort, timeoutMs });
  }
  return callOpenAICompatOnce({
    provider,
    baseUrl,
    model,
    key,
    systemPrompt,
    messages,
    temperature,
    maxTokens,
    effort,
    timeoutMs,
  });
}

export async function callAI({
  providerId,
  apiKey,
  customConfig,
  modelOverride,
  effort = 'medium',
  systemPrompt,
  messages,
  temperature = 0.6,
  maxTokens,
  timeoutMs = 60000,
  onModelResolved,
}) {
  const provider = getProvider(providerId);
  const key = (apiKey || '').trim();

  // Official silent CLI path (Antigravity always, Codex when no API key is set)
  if (provider.type === 'cli') {
    const chosenModel = String(modelOverride || '').trim();
    return callCliOnce({
      cliKind: provider.cliKind,
      model: chosenModel,
      systemPrompt,
      messages,
    });
  }

  if (provider.needsKey && !key) {
    throw new Error(`API key ${provider.name} belum diisi. Buka Penyedia AI untuk menambahkan key.`);
  }

  const baseUrl = resolveBaseUrl(provider, customConfig);
  const effortMaxTokens = effort === 'low' ? 900 : effort === 'high' ? 2800 : 1600;
  const resolvedMaxTokens = maxTokens || effortMaxTokens;

  let model = String(
    modelOverride ||
      (provider.id === 'custom' || provider.id === 'ollama' || provider.id === 'lmstudio'
        ? customConfig?.model || provider.defaultModel
        : provider.defaultModel) ||
      ''
  ).trim();

  let discoveredModels = [];

  // If no model specified (e.g. Custom/9Router left blank), auto-detect first!
  if (!model) {
    discoveredModels = await fetchAvailableModels({ providerId, apiKey: key, customConfig, timeoutMs: 12000 });
    if (discoveredModels.length > 0) {
      model = discoveredModels[0];
      if (typeof onModelResolved === 'function') onModelResolved(model, discoveredModels);
    } else {
      throw new Error(`${provider.name}: Tidak ada model yang terdeteksi dari endpoint ${baseUrl}/models.`);
    }
  }

  let res = await sendSingleModelRequest({
    provider,
    baseUrl,
    model,
    key,
    systemPrompt,
    messages,
    temperature,
    maxTokens: resolvedMaxTokens,
    effort,
    timeoutMs,
  });

  // Self-healing: if the model is deprecated/404/410/unconfigured, auto-detect live models & retry seamlessly!
  if (!res.ok && isModelUnavailableError(res.status, res.body)) {
    try {
      if (discoveredModels.length === 0) {
        discoveredModels = await fetchAvailableModels({ providerId, apiKey: key, customConfig, timeoutMs: 12000 });
      }
      const fallbackCandidates = discoveredModels.filter((m) => m !== model).slice(0, 3);
      for (const candidate of fallbackCandidates) {
        const retryRes = await sendSingleModelRequest({
          provider,
          baseUrl,
          model: candidate,
          key,
          systemPrompt,
          messages,
          temperature,
          maxTokens: resolvedMaxTokens,
          effort,
          timeoutMs,
        });
        if (retryRes.ok) {
          res = retryRes;
          model = candidate;
          if (typeof onModelResolved === 'function') onModelResolved(candidate, discoveredModels);
          break;
        }
        res = retryRes;
      }
    } catch {
      // Keep original error if model discovery itself fails
    }
  }

  if (!res.ok) {
    throw new Error(extractReadableError(provider.name, res.status, res.body));
  }

  return parseProviderReply(provider.type, res.body);
}

export async function testProviderConnection({ providerId, apiKey, customConfig, modelOverride }) {
  const provider = getProvider(providerId);
  const key = (apiKey || '').trim();
  const baseUrl = resolveBaseUrl(provider, customConfig);

  // Official silent CLI path (Antigravity always, Codex when no API key is set)
  if (provider.type === 'cli') {
    const status = await cliCheckStatus(provider.cliKind, false);
    if (!status.installed) throw new Error(status.message);
    if (!status.loggedIn) throw new Error(status.message);
    const models = status.models && status.models.length > 0 ? status.models : provider.models;
    const chosen = modelOverride && models.includes(modelOverride) ? modelOverride : (models[0] || '');
    const reply = await callCliOnce({
      cliKind: provider.cliKind,
      model: chosen,
      systemPrompt: 'Reply with OK.',
      messages: [{ role: 'user', content: 'Ping' }],
    });
    if (!reply || !reply.trim()) {
      throw new Error(`${provider.name}: Tidak ada respons dari CLI.`);
    }
    return { ok: true, model: chosen || provider.defaultModel, models };
  }

  if (provider.needsKey && !key) {
    throw new Error(`API key ${provider.name} belum diisi.`);
  }

  // Step 1: Always try live model auto-discovery FIRST so deprecated/wrong model names never block connection!
  let detectedModels = [];
  let discoveryErr = null;
  try {
    detectedModels = await fetchAvailableModels({ providerId, apiKey: key, customConfig, timeoutMs: 15000 });
  } catch (err) {
    discoveryErr = err;
    // If auth failed (401/403) during /models, fail fast with the exact readable error
    if (/\((401|403)\)/.test(String(err?.message || ''))) {
      throw err;
    }
  }

  // Step 2: Build ordered list of candidate models to test with a real chat ping
  let requestedModel = String(
    modelOverride ||
      (provider.id === 'custom' || provider.id === 'ollama' || provider.id === 'lmstudio'
        ? customConfig?.model || ''
        : '')
  ).trim();
  // If live /models succeeded and requestedModel is not in detectedModels (e.g. default 'deepseek-chat' on 9Router), prefer detectedModels[0]!
  if (detectedModels.length > 0 && requestedModel && !detectedModels.includes(requestedModel)) {
    requestedModel = detectedModels[0];
  }

  const candidates = [];
  // Prefer user's requested model ONLY if it exists in detectedModels (or if discovery didn't return a list)
  if (requestedModel && (detectedModels.length === 0 || detectedModels.includes(requestedModel))) {
    candidates.push(requestedModel);
  }
  for (const m of detectedModels) {
    if (!candidates.includes(m)) candidates.push(m);
  }
  if (candidates.length === 0 && provider.defaultModel) {
    candidates.push(provider.defaultModel);
  }
  if (candidates.length === 0) {
    throw discoveryErr || new Error(`${provider.name}: Tidak ada model yang terdeteksi dari ${baseUrl}/models.`);
  }

  // Step 3: Probe up to 4 candidate models until one replies cleanly
  let lastError = null;
  const maxProbes = Math.min(candidates.length, 4);
  for (let i = 0; i < maxProbes; i++) {
    const candidate = candidates[i];
    const res = await sendSingleModelRequest({
      provider,
      baseUrl,
      model: candidate,
      key,
      systemPrompt: 'Reply with OK.',
      messages: [{ role: 'user', content: 'Ping' }],
      temperature: 0,
      maxTokens: 24,
      effort: 'low',
      timeoutMs: 20000,
    });

    if (res.ok) {
      const reply = parseProviderReply(provider.type, res.body);
      if (reply && reply.trim().length > 0) {
        return {
          ok: true,
          model: candidate,
          models: detectedModels.length > 0 ? detectedModels : [candidate],
        };
      }
    }

    lastError = new Error(extractReadableError(provider.name, res.status, res.body));
    // Stop immediately on auth/quota errors (401/402/403/429) — no point probing other models
    if ([401, 402, 403, 429].includes(res.status)) {
      throw lastError;
    }
    // If it's not a model-unavailable error, stop probing
    if (!isModelUnavailableError(res.status, res.body)) {
      throw lastError;
    }
  }

  throw lastError || new Error(`${provider.name}: Gagal terhubung ke model yang tersedia.`);
}
