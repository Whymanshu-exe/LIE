const httpError = require('./httpError');

function extractGeminiText(body) {
  const parts = body?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts.map((part) => (typeof part.text === 'string' ? part.text : '')).join('').trim();
}

function parseJsonText(text) {
  const trimmed = (text || '').trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    // Fall back to the outermost JSON object if the model wrapped it in extra text.
  }
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(trimmed.slice(start, end + 1));
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Sends a JSON-structured prompt to the Google Gemini generateContent endpoint
 * and returns the parsed JSON object along with normalized token usage metadata.
 */
async function requestGeminiJson({
  apiKey,
  model,
  timeoutMs,
  fetchImpl = globalThis.fetch,
  prompt,
  maxOutputTokens,
  temperature = 0.2,
  logEvent = 'gemini.generation_failed'
}) {
  if (!apiKey) {
    throw httpError(503, 'GEMINI_NOT_CONFIGURED', 'Set GEMINI_API_KEY to enable AI generation.');
  }

  let response;
  try {
    response = await fetchImpl(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        signal: AbortSignal.timeout(timeoutMs),
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature,
            maxOutputTokens,
            responseMimeType: 'application/json'
          }
        })
      }
    );
  } catch (error) {
    console.error(JSON.stringify({
      event: logEvent,
      errorName: error.name,
      providerCode: typeof error.code === 'string' ? error.code : undefined
    }));
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      throw httpError(504, 'GEMINI_REQUEST_TIMEOUT', 'Gemini took too long to respond. Please retry.');
    }
    throw httpError(502, 'GEMINI_CONNECTION_FAILED', 'Could not connect to Gemini. Please retry.');
  }

  if (!response.ok) {
    let providerMessage;
    try {
      const errBody = await response.json();
      providerMessage = errBody?.error?.message || errBody?.message;
    } catch {
      // Ignore non-JSON error bodies from the provider.
    }
    console.error(JSON.stringify({
      event: logEvent,
      providerStatus: response.status,
      providerMessage: typeof providerMessage === 'string' ? providerMessage.slice(0, 300) : undefined,
      model
    }));
    if (response.status === 400 || response.status === 404) {
      throw httpError(502, 'GEMINI_GENERATION_FAILED', `Gemini request failed (${response.status}). Check GEMINI_MODEL/API key.`);
    }
    if (response.status === 401 || response.status === 403) {
      throw httpError(503, 'GEMINI_AUTH_FAILED', 'Gemini API rejected the configured key. Check GEMINI_API_KEY.');
    }
    if (response.status === 429) {
      throw httpError(503, 'GEMINI_RATE_LIMITED', 'Gemini is receiving too many requests. Please wait and try again.');
    }
    if (response.status >= 500) {
      throw httpError(503, 'GEMINI_TEMPORARILY_UNAVAILABLE', 'Gemini is temporarily unavailable. Please try again shortly.');
    }
    throw httpError(502, 'GEMINI_GENERATION_FAILED', 'Gemini could not complete the request. Please check the model configuration.');
  }

  let body;
  try {
    body = await response.json();
  } catch {
    throw httpError(502, 'GEMINI_INVALID_RESPONSE', 'Gemini returned an unreadable response. Please try again.');
  }

  const parsed = parseJsonText(extractGeminiText(body));
  if (!parsed) {
    throw httpError(502, 'INVALID_GENERATION_RESPONSE', 'Gemini returned an unreadable response. Please try again.');
  }

  const usage = body?.usageMetadata;
  return {
    parsed,
    usage: usage ? {
      input_tokens: usage.promptTokenCount,
      output_tokens: usage.candidatesTokenCount,
      total_tokens: usage.totalTokenCount
    } : undefined
  };
}

module.exports = {
  extractGeminiText,
  parseJsonText,
  requestGeminiJson
};
