const API_URL = "https://api.openai.com/v1/responses";

export function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}

export function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

export function textValue(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export function getCitations(response) {
  const found = [];
  const seen = new Set();
  for (const item of response.output || []) {
    if (item.type !== "message") continue;
    for (const part of item.content || []) {
      for (const annotation of part.annotations || []) {
        const citation = annotation.url_citation || annotation;
        const url = typeof citation.url === "string" ? citation.url : "";
        const title = typeof citation.title === "string" ? citation.title : url;
        if (!url || !/^https?:\/\//i.test(url) || seen.has(url)) continue;
        seen.add(url);
        found.push({ title: title.slice(0, 180), url });
      }
    }
  }
  return found.slice(0, 12);
}

export async function createResponse({ model, instructions, input, tools = [], maxOutputTokens = 5000 }) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    const error = new Error("La clé OpenAI n'est pas configurée. Ajoutez OPENAI_API_KEY dans les variables d'environnement du déploiement.");
    error.status = 503;
    throw error;
  }

  const body = {
    model: model || process.env.OPENAI_MODEL || "gpt-6.2-sol",
    instructions,
    input,
    max_output_tokens: maxOutputTokens
  };
  if (tools.length) body.tools = tools;

  let response;
  try {
    response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + key,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(55000)
    });
  } catch (error) {
    const timeout = error && error.name === "TimeoutError";
    const wrapped = new Error(timeout
      ? "La génération prend trop de temps. Réessayez avec une histoire plus courte."
      : "Impossible de joindre le service IA. Vérifiez la connexion puis réessayez.");
    wrapped.status = 504;
    throw wrapped;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const apiMessage = data && data.error && typeof data.error.message === "string" ? data.error.message : "";
    const status = response.status === 401 || response.status === 403 ? 503 : response.status === 429 ? 429 : 502;
    let message = "Le service IA a rencontré une erreur. Réessayez dans un instant.";
    if (response.status === 401 || response.status === 403) message = "La clé OpenAI semble invalide ou ne dispose pas des autorisations nécessaires. Vérifiez OPENAI_API_KEY.";
    else if (response.status === 429) message = "La limite ou le quota de votre compte OpenAI a été atteint. Vérifiez votre facturation et réessayez.";
    else if (apiMessage && response.status < 500) message = apiMessage.slice(0, 260);
    const error = new Error(message);
    error.status = status;
    throw error;
  }

  const output = typeof data.output_text === "string" ? data.output_text : (data.output || [])
    .filter((item) => item.type === "message")
    .flatMap((item) => item.content || [])
    .filter((part) => part.type === "output_text" && typeof part.text === "string")
    .map((part) => part.text)
    .join("\n");

  return {
    text: output.trim(),
    citations: getCitations(data),
    usage: data.usage || null
  };
}
