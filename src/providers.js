import { stripReasoningAndSlop } from './prompts.js';

export const PROVIDERS = [
  {
    id: 'openai',
    name: 'OpenAI',
    type: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    placeholder: 'Tempel API key OpenAI...',
    needsKey: true,
  },
  {
    id: 'claude',
    name: 'Claude',
    type: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-3-5-haiku-latest',
    placeholder: 'Tempel API key Claude...',
    needsKey: true,
  },
  {
    id: 'gemini',
    name: 'Gemini',
    type: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.0-flash',
    placeholder: 'Tempel API key Gemini...',
    needsKey: true,
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    type: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    placeholder: 'Tempel API key DeepSeek...',
    needsKey: true,
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    type: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-4o-mini',
    placeholder: 'Tempel API key OpenRouter...',
    needsKey: true,
  },
  {
    id: 'codex',
    name: 'Codex',
    type: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4.1-mini',
    placeholder: 'Tempel API key Codex / OpenAI...',
    needsKey: true,
  },
  {
    id: 'mistral',
    name: 'Mistral',
    type: 'openai',
    baseUrl: 'https://api.mistral.ai/v1',
    defaultModel: 'mistral-small-latest',
    placeholder: 'Tempel API key Mistral...',
    needsKey: true,
  },
  {
    id: 'nvidia',
    name: 'NVIDIA',
    type: 'openai',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    defaultModel: 'meta/llama-3.1-70b-instruct',
    placeholder: 'Tempel API key NVIDIA NIM...',
    needsKey: true,
  },
  {
    id: 'kimi',
    name: 'Kimi',
    type: 'openai',
    baseUrl: 'https://api.moonshot.cn/v1',
    defaultModel: 'moonshot-v1-8k',
    placeholder: 'Tempel API key Kimi...',
    needsKey: true,
  },
  {
    id: 'glm',
    name: 'GLM',
    type: 'openai',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4-flash',
    placeholder: 'Tempel API key GLM...',
    needsKey: true,
  },
  {
    id: 'ollama',
    name: 'Ollama',
    type: 'openai',
    baseUrl: 'http://127.0.0.1:11434/v1',
    defaultModel: 'llama3.2',
    placeholder: 'Opsional (kosongkan untuk Ollama lokal)...',
    needsKey: false,
  },
  {
    id: 'lmstudio',
    name: 'LM Studio',
    type: 'openai',
    baseUrl: 'http://127.0.0.1:1234/v1',
    defaultModel: 'local-model',
    placeholder: 'Opsional (kosongkan untuk LM Studio lokal)...',
    needsKey: false,
  },
  {
    id: 'custom',
    name: 'Custom',
    type: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    placeholder: 'Tempel API key Custom...',
    needsKey: false,
  },
];

export function getProvider(id) {
  return PROVIDERS.find((p) => p.id === id) || PROVIDERS[3]; // DeepSeek default
}

async function transportRequest({ url, method = 'POST', headers = {}, body }) {
  // Use Tauri Rust proxy if running inside Tauri desktop app (bypasses CORS on Windows & macOS)
  if (typeof window !== 'undefined' && window.__TAURI_INTERNALS__) {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke('http_request', {
      payload: {
        url,
        method,
        headers,
        body: typeof body === 'string' ? body : JSON.stringify(body),
        timeoutMs: 90000,
      },
    });
  }

  // Fallback for browser dev preview
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return {
    status: res.status,
    ok: res.ok,
    body: await res.text(),
  };
}

export async function callAI({ providerId, apiKey, customConfig, systemPrompt, messages, temperature = 0.6 }) {
  const provider = getProvider(providerId);
  const key = (apiKey || '').trim();

  if (provider.needsKey && !key) {
    throw new Error(`API key ${provider.name} belum diisi. Buka menu Penyedia AI untuk menambahkan key.`);
  }

  const baseUrl = (
    provider.id === 'custom' || provider.id === 'ollama' || provider.id === 'lmstudio'
      ? customConfig?.baseUrl || provider.baseUrl
      : provider.baseUrl
  ).replace(/\/+$/, '');

  const model =
    provider.id === 'custom' || provider.id === 'ollama' || provider.id === 'lmstudio'
      ? customConfig?.model || provider.defaultModel
      : provider.defaultModel;

  // 1. Anthropic Claude
  if (provider.type === 'anthropic') {
    const res = await transportRequest({
      url: `${baseUrl}/messages`,
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: {
        model,
        max_tokens: 1800,
        system: systemPrompt,
        messages: messages.map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: m.content,
        })),
      },
    });
    if (!res.ok) throw new Error(`Claude error (${res.status}): ${res.body.slice(0, 240)}`);
    const data = JSON.parse(res.body);
    const text = (data.content || [])
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('\n');
    return stripReasoningAndSlop(text);
  }

  // 2. Google Gemini
  if (provider.type === 'gemini') {
    const url = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
    const res = await transportRequest({
      url,
      headers: { 'content-type': 'application/json' },
      body: {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: messages.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        })),
        generationConfig: { temperature, maxOutputTokens: 1800 },
      },
    });
    if (!res.ok) throw new Error(`Gemini error (${res.status}): ${res.body.slice(0, 240)}`);
    const data = JSON.parse(res.body);
    const parts = data.candidates?.[0]?.content?.parts || [];
    const text = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('\n');
    return stripReasoningAndSlop(text);
  }

  // 3. OpenAI-compatible (OpenAI, DeepSeek, OpenRouter, Codex, Mistral, NVIDIA, Kimi, GLM, Ollama, LM Studio, Custom)
  const headers = { 'Content-Type': 'application/json' };
  if (key) headers.Authorization = `Bearer ${key}`;
  if (provider.id === 'openrouter') {
    headers['HTTP-Referer'] = 'https://north.local';
    headers['X-Title'] = 'NORTH';
  }

  const res = await transportRequest({
    url: `${baseUrl}/chat/completions`,
    headers,
    body: {
      model,
      temperature,
      max_tokens: 1800,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: m.content,
        })),
      ],
    },
  });

  if (!res.ok) {
    throw new Error(`${provider.name} error (${res.status}): ${res.body.slice(0, 240)}`);
  }

  const data = JSON.parse(res.body);
  // Explicitly use ONLY message.content and NEVER reasoning_content
  const raw = data.choices?.[0]?.message?.content || '';
  return stripReasoningAndSlop(raw);
}
