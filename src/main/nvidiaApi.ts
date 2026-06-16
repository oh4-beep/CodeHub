const BASE_URL = 'https://integrate.api.nvidia.com/v1';

/** Models verified on NVIDIA Build catalog (chat/completions). */
export const DEFAULT_NVIDIA_MODELS = [
  'meta/llama-3.3-70b-instruct',
  'meta/llama-3.1-70b-instruct',
  'meta/llama-3.1-8b-instruct',
  'nvidia/llama-3.3-nemotron-super-49b-v1',
  'nvidia/nemotron-3-super-120b-a12b',
  'nvidia/nvidia-nemotron-nano-9b-v2',
  'mistralai/mixtral-8x7b-instruct',
  'mistralai/mistral-nemotron',
  'google/gemma-2-2b-it',
  'microsoft/phi-4-mini-instruct',
];

const FALLBACK_MODEL = 'meta/llama-3.3-70b-instruct';

let cachedAccountModels: string[] | null = null;
let cacheTime = 0;

export async function fetchAccountModels(apiKey: string): Promise<string[]> {
  if (!apiKey) return DEFAULT_NVIDIA_MODELS;

  const now = Date.now();
  if (cachedAccountModels && now - cacheTime < 5 * 60 * 1000) {
    return cachedAccountModels;
  }

  try {
    const res = await fetch(`${BASE_URL}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return DEFAULT_NVIDIA_MODELS;
    const data = (await res.json()) as { data?: { id: string }[] };
    const ids = (data.data ?? []).map((m) => m.id).filter(Boolean);
    if (ids.length > 0) {
      cachedAccountModels = ids;
      cacheTime = now;
      return ids;
    }
  } catch {
    // ignore
  }
  return DEFAULT_NVIDIA_MODELS;
}

export function pickModel(requested: string, available: string[]): string {
  if (available.includes(requested)) return requested;
  for (const m of DEFAULT_NVIDIA_MODELS) {
    if (available.includes(m)) return m;
  }
  return available[0] ?? FALLBACK_MODEL;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export async function chatCompletionStream(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  options?: { maxTokens?: number; temperature?: number }
): Promise<string> {
  if (!apiKey?.trim()) {
    throw new Error('NVIDIA API key not configured. Add it in Settings.');
  }

  const available = await fetchAccountModels(apiKey);
  const resolvedModel = pickModel(model, available);

  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`,
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({
      model: resolvedModel,
      messages,
      stream: true,
      max_tokens: options?.maxTokens ?? 4096,
      temperature: options?.temperature ?? 0.7,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    let detail = body;
    try {
      const json = JSON.parse(body) as { detail?: string; title?: string; message?: string };
      detail = json.detail ?? json.message ?? json.title ?? body;
    } catch {
      detail = body.trim() || res.statusText;
    }

    if (res.status === 401) {
      throw new Error('Invalid NVIDIA API key. Check Settings.');
    }
    if (res.status === 404) {
      throw new Error(
        `Model "${model}" is not available for your account. Try meta/llama-3.3-70b-instruct in Settings. (${detail})`
      );
    }
    throw new Error(`NVIDIA API error ${res.status}: ${detail}`);
  }

  if (!res.body) {
    throw new Error('Empty response from NVIDIA API');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === '[DONE]') continue;
      try {
        const chunk = JSON.parse(payload) as {
          choices?: { delta?: { content?: string } }[];
        };
        full += chunk.choices?.[0]?.delta?.content ?? '';
      } catch {
        // skip malformed SSE chunk
      }
    }
  }

  if (!full.trim()) {
    throw new Error('NVIDIA API returned an empty response');
  }

  return full;
}

export function invalidateModelCache() {
  cachedAccountModels = null;
  cacheTime = 0;
}
