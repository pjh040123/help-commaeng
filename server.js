// 로컬 개발용 서버 (배포는 Vercel: vercel.json, api/ 참고)
const http = require("http");
const fs = require("fs");
const path = require("path");

try {
  fs.readFileSync(path.join(__dirname, ".env"), "utf8").split(/\r?\n/).forEach((l) => {
    const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  });
} catch (e) { /* 없어도 됨 */ }

const { handleAI, status } = require("./lib/ai-core");
const PORT = process.env.PORT || 3000;
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".wasm": "application/wasm", ".zip": "application/zip", ".svg": "image/svg+xml" };

function readBody(req, limit = 400000) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > limit) { reject(new Error("too large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
const sendJson = (res, code, obj) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" }); res.end(JSON.stringify(obj)); };

function serveStatic(req, res) {
  const p = decodeURIComponent(req.url.split("?")[0]);
  const pub = path.join(__dirname, "public"), pyo = path.join(__dirname, "node_modules", "pyodide");
  const file = p.startsWith("/pyodide/") ? path.join(pyo, p.slice(9)) : path.join(pub, p === "/" ? "index.html" : p);
  const ok = [pub, pyo].some((r) => path.resolve(file).startsWith(r + path.sep));
  if (!ok) { res.writeHead(403); return res.end("Forbidden"); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(data);
  });
}

http.createServer(async (req, res) => {
  if (req.url === "/api/status") return sendJson(res, 200, status());
  if (req.url === "/api/ai" && req.method === "POST") {
    let body; try { body = JSON.parse(await readBody(req)); } catch (e) { return sendJson(res, 400, { error: "잘못된 요청입니다." }); }
    const r = await handleAI(body); return sendJson(res, r.status, r.json);
  }
  serveStatic(req, res);
}).listen(PORT, () => console.log(`컴맹쌤을 도와줘: http://localhost:${PORT}  (AI ${status().configured ? "연결됨" : "미연결"})`));
