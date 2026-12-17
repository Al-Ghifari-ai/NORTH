import { stripReasoningAndSlop } from './prompts.js';

export const PROVIDERS = [
  {
    id: 'openai',
    name: 'OpenAI',
    type: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4o', 'o3-mini', 'gpt-4.1-mini'],
    needsKey: true,
  },
  {
    id: 'claude',
    name: 'Claude',
    type: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-3-5-haiku-latest',
    models: ['claude-3-5-haiku-latest', 'claude-3-7-sonnet-latest'],
    needsKey: true,
  },
  {
    id: 'gemini',
    name: 'Gemini',
    type: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro', 'gemini-2.0-flash'],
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
    models: ['openai/gpt-4o-mini', 'anthropic/claude-3.5-haiku', 'deepseek/deepseek-chat'],
    needsKey: true,
  },
  {
    id: 'codex',
    name: 'Codex',
    type: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4.1-mini',
    models: ['gpt-4.1-mini', 'o4-mini', 'gpt-4.1'],
    needsKey: true,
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
    defaultModel: 'meta/llama-3.3-70b-instruct',
    models: [
      'meta/llama-3.3-70b-instruct',
      'meta/llama-3.1-8b-instruct',
      'deepseek-ai/deepseek-r1',
      'qwen/qwen2.5-72b-instruct',
    ],
    needsKey: true,
  },
  {
    id: 'kimi',
    name: 'Kimi',
    type: 'openai',
    baseUrl: 'https://api.moonshot.cn/v1',
    defaultModel: 'moonshot-v1-8k',
    models: ['moonshot-v1-8k', 'moonshot-v1-32k'],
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
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini'],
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

function normalizeHeaders(headers = {}) {
  const out = {};
  for (const [k, v] of Object.entries(headers)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      out[k.trim().toLowerCase()] = String(v).trim();
    }
  }
  return out;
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
  const trimmed = String(rawBody || '').trim().slice(0, 220);
  return `${providerName} (${status}): ${trimmed || 'Request failed'}`;
}

async function transportRequest({ url, method = 'POST', headers = {}, body, timeoutMs = 60000 }) {
  const normHeaders = normalizeHeaders({ 'content-type': 'application/json', ...headers });
  const serializedBody =
    body === undefined || body === null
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

async function callGeminiOnce({ baseUrl, model, key, systemPrompt, messages, temperature, maxTokens, effort, timeoutMs }) {
  const url = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
  const isGemini25 = /^gemini-2\.5/i.test(model);
  const generationConfig = {
    temperature,
    maxOutputTokens: Math.max(maxTokens, 2048),
  };
  if (isGemini25) {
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
}) {
  const provider = getProvider(providerId);
  const key = (apiKey || '').trim();

  if (provider.needsKey && !key) {
    throw new Error(`API key ${provider.name} is missing. Open AI Provider settings to add your key.`);
  }

  const baseUrl = (
    provider.id === 'custom' || provider.id === 'ollama' || provider.id === 'lmstudio'
      ? customConfig?.baseUrl || provider.baseUrl
      : provider.baseUrl
  ).replace(/\/+$/, '');

  const model =
    modelOverride ||
    (provider.id === 'custom' || provider.id === 'ollama' || provider.id === 'lmstudio'
      ? customConfig?.model || provider.defaultModel
      : provider.defaultModel);

  const effortMaxTokens = effort === 'low' ? 900 : effort === 'high' ? 2800 : 1600;
  const resolvedMaxTokens = maxTokens || effortMaxTokens;

  // 1. Anthropic Claude
  if (provider.type === 'anthropic') {
    const res = await transportRequest({
      url: `${baseUrl}/messages`,
      timeoutMs,
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: {
        model,
        max_tokens: resolvedMaxTokens,
        system: systemPrompt,
        messages: messages.map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: String(m.content || ''),
        })),
      },
    });
    if (!res.ok) throw new Error(extractReadableError('Claude', res.status, res.body));
    const data = JSON.parse(res.body);
    const text = (data.content || [])
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('\n');
    return stripReasoningAndSlop(text);
  }

  // 2. Google Gemini (with automatic fallback to gemini-2.5-flash if a legacy model 404s)
  if (provider.type === 'gemini') {
    let res = await callGeminiOnce({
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

    if (!res.ok && res.status === 404 && model !== 'gemini-2.5-flash') {
      res = await callGeminiOnce({
        baseUrl,
        model: 'gemini-2.5-flash',
        key,
        systemPrompt,
        messages,
        temperature,
        maxTokens: resolvedMaxTokens,
        effort,
        timeoutMs,
      });
    }

    if (!res.ok) throw new Error(extractReadableError('Gemini', res.status, res.body));
    const data = JSON.parse(res.body);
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

  // 3. OpenAI-compatible (OpenAI, DeepSeek, NVIDIA NIM, OpenRouter, Mistral, Kimi, GLM, Ollama, LM Studio, Custom)
  const headers = { 'content-type': 'application/json' };
  if (key) headers.authorization = `Bearer ${key}`;
  if (provider.id === 'openrouter') {
    headers['http-referer'] = 'https://github.com/Al-Ghifari-ai/NORTH';
    headers['x-title'] = 'NORTH';
  }

  const isOpenAIReasoning = /^(o1|o3|o4)/i.test(model);
  const reqBody = {
    model,
    messages: [
      { role: 'system', content: systemPrompt },
      ...messages.map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: String(m.content || ''),
      })),
    ],
  };

  if (isOpenAIReasoning) {
    reqBody.reasoning_effort = effort;
    reqBody.max_completion_tokens = resolvedMaxTokens;
  } else {
    reqBody.temperature = temperature;
    reqBody.max_tokens = resolvedMaxTokens;
  }

  const res = await transportRequest({
    url: `${baseUrl}/chat/completions`,
    timeoutMs,
    headers,
    body: reqBody,
  });

  if (!res.ok) {
    throw new Error(extractReadableError(provider.name, res.status, res.body));
  }

  const data = JSON.parse(res.body);
  const msgObj = data.choices?.[0]?.message || {};
  let raw = '';
  if (typeof msgObj.content === 'string') {
    raw = msgObj.content;
  } else if (Array.isArray(msgObj.content)) {
    raw = msgObj.content
      .map((part) => (typeof part === 'string' ? part : part?.text || ''))
      .join('\n');
  }
  return stripReasoningAndSlop(raw);
}

export async function testProviderConnection({ providerId, apiKey, customConfig, modelOverride }) {
  const reply = await callAI({
    providerId,
    apiKey,
    customConfig,
    modelOverride,
    effort: 'low',
    maxTokens: 24,
    timeoutMs: 20000,
    systemPrompt: 'Reply with OK.',
    messages: [{ role: 'user', content: 'Ping' }],
    temperature: 0,
  });
  return Boolean(reply && reply.trim().length > 0);
}
