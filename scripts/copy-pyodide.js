// 빌드 시 pyodide 런타임을 public/pyodide 로 복사 (Vercel 정적 배포용)
const fs = require("fs");
const path = require("path");
const src = path.join(__dirname, "..", "node_modules", "pyodide");
const dst = path.join(__dirname, "..", "public", "pyodide");
fs.mkdirSync(dst, { recursive: true });
const need = ["pyodide.js", "pyodide.mjs", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"];
let n = 0;
for (const f of fs.readdirSync(src)) {
  if (need.includes(f)) { fs.copyFileSync(path.join(src, f), path.join(dst, f)); n++; }
}
console.log(`pyodide 파일 ${n}개를 public/pyodide 로 복사했습니다.`);
