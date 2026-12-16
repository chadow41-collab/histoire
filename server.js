import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import generateHandler from "./api/generate.js";
import researchHandler from "./api/research.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const HOST = "0.0.0.0";
const MAX_BODY_BYTES = 16 * 1024;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT = 12;
const requestBuckets = new Map();

const staticFiles = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/styles.css", ["styles.css", "text/css; charset=utf-8"]],
  ["/app.js", ["app.js", "text/javascript; charset=utf-8"]],
  ["/favicon.svg", ["favicon.svg", "image/svg+xml"]]
]);

function applySecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Content-Security-Policy", [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data:",
    "connect-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ].join("; "));
}

function json(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}

function checkRateLimit(req) {
  const forwarded = req.headers["x-forwarded-for"];
  const ip = (typeof forwarded === "string" ? forwarded.split(",")[0] : req.socket.remoteAddress) || "unknown";
  const now = Date.now();
  const current = requestBuckets.get(ip);
  if (!current || now - current.startedAt >= RATE_WINDOW_MS) {
    requestBuckets.set(ip, { startedAt: now, count: 1 });
    return true;
  }
  current.count += 1;
  return current.count <= RATE_LIMIT;
}

async function parseBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error("La requête est trop volumineuse.");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Le corps de la requête doit être un JSON valide.");
    error.status = 400;
    throw error;
  }
}

async function runApiHandler(req, res, handler) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return json(res, 405, { ok: false, error: "Méthode non autorisée." });
  }
  if (!checkRateLimit(req)) {
    return json(res, 429, { ok: false, error: "Trop de requêtes. Attendez une minute avant de réessayer." });
  }
  try {
    req.body = await parseBody(req);
    await handler(req, res);
  } catch (error) {
    if (!res.headersSent) {
      json(res, error.status || 500, {
        ok: false,
        error: error.message || "Une erreur inattendue est survenue."
      });
    }
  }
}

const server = http.createServer(async (req, res) => {
  applySecurityHeaders(res);
  const pathname = new URL(req.url || "/", "http://localhost").pathname;

  if (pathname === "/api/health") {
    return json(res, 200, {
      ok: true,
      service: "Plume AI",
      aiConfigured: Boolean(process.env.OPENAI_API_KEY)
    });
  }

  if (pathname === "/api/generate") return runApiHandler(req, res, generateHandler);
  if (pathname === "/api/research") return runApiHandler(req, res, researchHandler);

  const file = staticFiles.get(pathname);
  if (!file || (req.method !== "GET" && req.method !== "HEAD")) {
    return json(res, 404, { ok: false, error: "Page introuvable." });
  }

  try {
    const content = await readFile(path.join(ROOT, file[0]));
    res.statusCode = 200;
    res.setHeader("Content-Type", file[1]);
    res.setHeader("Cache-Control", pathname === "/" || pathname === "/index.html" ? "no-cache" : "public, max-age=300");
    res.setHeader("Content-Length", content.length);
    if (req.method === "HEAD") return res.end();
    return res.end(content);
  } catch {
    return json(res, 500, { ok: false, error: "Impossible de charger cette ressource." });
  }
});

server.listen(PORT, HOST, () => {
  console.log("Plume AI est disponible sur http://" + HOST + ":" + PORT);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
