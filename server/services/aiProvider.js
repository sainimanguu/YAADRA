const DEFAULT_PROVIDER = 'gemini';

export function getAIProviderConfig() {
  const provider = (process.env.AI_PROVIDER || DEFAULT_PROVIDER).trim().toLowerCase();
  if (!['gemini', 'openai'].includes(provider)) {
    return { provider, model: 'unconfigured', apiKey: '', configured: false, invalidProvider: true };
  }

  const apiKey = provider === 'gemini' ? process.env.GEMINI_API_KEY : process.env.OPENAI_API_KEY;
  const model = provider === 'gemini'
    ? process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
    : process.env.OPENAI_MODEL || 'gpt-4o-mini';
  return { provider, model, apiKey: apiKey || '', configured: Boolean(apiKey) };
}

export function isAIProviderConfigured() {
  return getAIProviderConfig().configured;
}

function extractOutputText(payload) {
  if (typeof payload?.output_text === 'string') return payload.output_text;
  const contentText = payload?.steps?.flatMap((step) => step.content || [])
    .find((part) => part.type === 'text' && typeof part.text === 'string')?.text;
  if (contentText) return contentText;
  return payload?.output?.flatMap((item) => item.content || [])
    .find((part) => ['output_text', 'text'].includes(part.type) && typeof part.text === 'string')?.text || '';
}

function createProviderError(statusCode, payload = null) {
  const providerError = payload?.error || {};
  const error = new Error('AI provider request failed.');
  error.statusCode = Number.isInteger(statusCode) ? statusCode : 0;
  error.code = typeof providerError.code === 'string'
    ? providerError.code
    : typeof providerError.status === 'string' ? providerError.status : '';
  return error;
}

async function readProviderResponse(response, config) {
  let payload = {};
  try { payload = await response.json(); } catch { /* Never retain raw provider response text. */ }
  if (!response.ok) throw createProviderError(response.status, payload);

  const outputText = extractOutputText(payload);
  if (!outputText) throw new Error('AI provider returned no structured output.');
  const output = JSON.parse(outputText);
  const usage = payload.usage || {};
  console.info('YAADRA AI usage', {
    provider: config.provider,
    model: config.model,
    inputTokens: usage.total_input_tokens ?? usage.input_tokens ?? usage.prompt_token_count ?? null,
    outputTokens: usage.total_output_tokens ?? usage.output_tokens ?? usage.candidates_token_count ?? null
  });
  return { output, provider: config.provider, model: config.model, usage };
}

export async function requestStructuredAI({ instructions, input, schema, timeoutMs = 20000 }) {
  const config = getAIProviderConfig();
  if (!config.configured) {
    const error = new Error(config.invalidProvider ? 'AI_PROVIDER is not supported.' : 'AI provider server key is not configured.');
    error.code = config.invalidProvider ? 'invalid_provider' : 'missing_key';
    throw error;
  }

  let url;
  let headers;
  let body;
  if (config.provider === 'gemini') {
    url = process.env.GEMINI_INTERACTIONS_URL || 'https://generativelanguage.googleapis.com/v1beta/interactions';
    headers = { 'x-goog-api-key': config.apiKey, 'Content-Type': 'application/json' };
    body = {
      model: config.model,
      store: false,
      input: `${instructions}\n\nVerified records (use only these facts):\n${JSON.stringify(input)}`,
      response_format: { type: 'text', mime_type: 'application/json', schema }
    };
  } else {
    url = process.env.OPENAI_RESPONSES_URL || 'https://api.openai.com/v1/responses';
    headers = { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' };
    body = {
      model: config.model,
      store: false,
      instructions,
      input: JSON.stringify(input),
      text: { format: { type: 'json_schema', name: 'yaadra_structured_output', strict: true, schema } }
    };
  }

  const startedAt = Date.now();
  try {
    const response = await fetch(url, {
      method: 'POST', headers, signal: AbortSignal.timeout(timeoutMs), body: JSON.stringify(body)
    });
    return await readProviderResponse(response, config);
  } catch (error) {
    console.error('YAADRA AI provider error', {
      provider: config.provider,
      model: config.model,
      status: error.statusCode || 0,
      code: error.code || error.name || 'provider_error',
      elapsedMs: Date.now() - startedAt
    });
    throw error;
  }
}
