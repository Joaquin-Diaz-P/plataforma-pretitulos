#!/usr/bin/env node
import { createReadStream } from "node:fs";
import { access, mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = appDir;
const progressPath = path.join(appDir, "progress.json");
const port = Number(process.env.PORT || 8765);
const prefix = "/plataforma-pretitulos";

const mimeTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".md", "text/markdown; charset=utf-8"],
  [".txt", "text/plain; charset=utf-8"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".svg", "image/svg+xml"],
]);

function emptyProgress() {
  return { cards: {}, sessions: [], topics: {} };
}

function normalizeProgress(input) {
  return {
    cards: input?.cards && typeof input.cards === "object" ? input.cards : {},
    sessions: Array.isArray(input?.sessions) ? input.sessions.slice(-500) : [],
    topics: input?.topics && typeof input.topics === "object" ? input.topics : {},
    savedAt: new Date().toISOString(),
  };
}

function sendJSON(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(payload, null, 2));
}

function sendText(response, statusCode, text) {
  response.writeHead(statusCode, { "content-type": "text/plain; charset=utf-8" });
  response.end(text);
}

function readRequestBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 8 * 1024 * 1024) {
        reject(new Error("El respaldo de progreso es demasiado grande."));
        request.destroy();
      }
    });
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
}

async function readProgress() {
  try {
    const raw = await readFile(progressPath, "utf8");
    return normalizeProgress(JSON.parse(raw));
  } catch {
    return emptyProgress();
  }
}

async function writeProgress(progress) {
  await mkdir(appDir, { recursive: true });
  const normalized = normalizeProgress(progress);
  const tempPath = `${progressPath}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(normalized, null, 2)}\n`, "utf8");
  await rename(tempPath, progressPath);
  return normalized;
}

function isProgressRoute(pathname) {
  return pathname === "/api/progress" || pathname === `${prefix}/api/progress`;
}

function safeResolve(base, urlPath) {
  const decoded = decodeURIComponent(urlPath);
  const normalized = path.normalize(decoded).replace(/^(\.\.[/\\])+/, "");
  const resolved = path.resolve(base, normalized.replace(/^[/\\]/, ""));
  if (!resolved.startsWith(rootDir)) return null;
  return resolved;
}

async function serveStatic(request, response, pathname) {
  if (pathname === "/") {
    response.writeHead(302, { location: `${prefix}/` });
    response.end();
    return;
  }

  let filePath;
  if (pathname === prefix || pathname === `${prefix}/`) {
    filePath = path.join(appDir, "index.html");
  } else if (pathname.startsWith(`${prefix}/`)) {
    filePath = safeResolve(appDir, pathname.slice(prefix.length + 1));
  } else {
    filePath = safeResolve(rootDir, pathname);
  }

  if (!filePath) {
    sendText(response, 403, "Ruta no permitida.");
    return;
  }

  try {
    const fileStat = await stat(filePath);
    if (fileStat.isDirectory()) filePath = path.join(filePath, "index.html");
    await access(filePath);
    const ext = path.extname(filePath).toLowerCase();
    response.writeHead(200, {
      "content-type": mimeTypes.get(ext) || "application/octet-stream",
      "cache-control": "no-cache",
    });
    createReadStream(filePath).pipe(response);
  } catch {
    sendText(response, 404, "No encontrado.");
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || "/", `http://${request.headers.host || "127.0.0.1"}`);
  const pathname = url.pathname;

  try {
    if (isProgressRoute(pathname)) {
      if (request.method === "GET") {
        sendJSON(response, 200, await readProgress());
        return;
      }

      if (request.method === "PUT" || request.method === "POST") {
        const body = await readRequestBody(request);
        const payload = body ? JSON.parse(body) : emptyProgress();
        sendJSON(response, 200, await writeProgress(payload.progress || payload));
        return;
      }

      if (request.method === "OPTIONS") {
        response.writeHead(204, { "access-control-allow-methods": "GET,PUT,POST,OPTIONS" });
        response.end();
        return;
      }

      sendText(response, 405, "Metodo no permitido.");
      return;
    }

    await serveStatic(request, response, pathname);
  } catch (error) {
    sendJSON(response, 500, { error: error.message || "Error interno." });
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Abre http://127.0.0.1:${port}${prefix}/`);
  console.log(`Progreso persistente: ${progressPath}`);
});
