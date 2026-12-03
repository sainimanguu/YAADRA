import test from 'node:test';
import assert from 'node:assert/strict';
import { getAIProviderConfig, requestStructuredAI } from '../server/services/aiProvider.js';

const envKeys = ['AI_PROVIDER', 'GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_INTERACTIONS_URL', 'OPENAI_API_KEY', 'OPENAI_MODEL'];
function saveEnv() {
  return Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
}
function restoreEnv(saved) {
  for (const key of envKeys) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
}

test('Gemini is the default provider and does not require a browser-facing setting', () => {
  const saved = saveEnv();
  try {
    delete process.env.AI_PROVIDER;
    delete process.env.GEMINI_API_KEY;
    const config = getAIProviderConfig();
    assert.equal(config.provider, 'gemini');
    assert.equal(config.model, 'gemini-3.5-flash-lite');
    assert.equal(config.configured, false);
  } finally { restoreEnv(saved); }
});

test('Gemini uses server header and validated structured-output request format', async () => {
  const saved = saveEnv();
  const originalFetch = globalThis.fetch;
  let captured;
  try {
    process.env.AI_PROVIDER = 'gemini';
    process.env.GEMINI_API_KEY = 'fake-gemini-server-key';
    delete process.env.GEMINI_MODEL;
    globalThis.fetch = async (url, init) => {
      captured = { url, init, body: JSON.parse(init.body) };
      return new Response(JSON.stringify({
        output_text: '{"type":"games_recorded"}',
        model: 'gemini-3.5-flash-lite',
        usage: { total_input_tokens: 24, total_output_tokens: 6 }
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    const schema = { type: 'object', properties: { type: { type: 'string', enum: ['games_recorded'] } }, required: ['type'] };
    const result = await requestStructuredAI({ instructions: 'Choose an allowed result.', input: { gamesPlayed: 2 }, schema });
    assert.equal(captured.url, 'https://generativelanguage.googleapis.com/v1beta/interactions');
    assert.equal(captured.init.headers['x-goog-api-key'], 'fake-gemini-server-key');
    assert.equal(captured.body.store, false);
    assert.equal(captured.body.response_format.mime_type, 'application/json');
    assert.deepEqual(captured.body.response_format.schema, schema);
    assert.deepEqual(result.output, { type: 'games_recorded' });
    assert.equal(result.provider, 'gemini');
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv(saved);
  }
});

test('OpenAI remains available only when selected explicitly', async () => {
  const saved = saveEnv();
  const originalFetch = globalThis.fetch;
  let captured;
  try {
    process.env.AI_PROVIDER = 'openai';
    process.env.OPENAI_API_KEY = 'fake-openai-server-key';
    globalThis.fetch = async (_url, init) => {
      captured = { init, body: JSON.parse(init.body) };
      return new Response(JSON.stringify({ output_text: '{"ok":true}', usage: { input_tokens: 2, output_tokens: 1 } }), { status: 200 });
    };
    const result = await requestStructuredAI({ instructions: 'Return JSON.', input: { value: 1 }, schema: { type: 'object' } });
    assert.match(captured.init.headers.Authorization, /^Bearer /);
    assert.equal(captured.body.text.format.type, 'json_schema');
    assert.equal(result.provider, 'openai');
    assert.deepEqual(result.output, { ok: true });
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv(saved);
  }
});

test('provider errors expose only safe status metadata, not raw response content', async () => {
  const saved = saveEnv();
  const originalFetch = globalThis.fetch;
  const originalConsoleError = console.error;
  const originalConsoleInfo = console.info;
  const logLines = [];
  try {
    process.env.AI_PROVIDER = 'gemini';
    process.env.GEMINI_API_KEY = 'fake-gemini-server-key';
    console.error = (...args) => logLines.push(JSON.stringify(args));
    console.info = () => {};
    globalThis.fetch = async () => new Response(JSON.stringify({ error: { status: 'RESOURCE_EXHAUSTED', message: 'sensitive fake text' } }), { status: 429 });
    await assert.rejects(
      requestStructuredAI({ instructions: 'Return JSON.', input: {}, schema: { type: 'object' } }),
      (error) => error.statusCode === 429 && error.code === 'RESOURCE_EXHAUSTED' && !error.message.includes('sensitive fake text')
    );
    assert.equal(logLines.join('').includes('sensitive fake text'), false);
    assert.equal(logLines.join('').includes('fake-gemini-server-key'), false);
  } finally {
    globalThis.fetch = originalFetch;
    console.error = originalConsoleError;
    console.info = originalConsoleInfo;
    restoreEnv(saved);
  }
});
