// 本地静态服务器：把「构建好的 App」和「设计工具」放在同一个来源下，
// 这样预览页才能读到 iframe 里的 DOM、把令牌注进去，求解器也能正常加载。
//
//   node design-studio/serve.mjs
//   → http://127.0.0.1:4180/          真机预览（App 本体）
//   → http://127.0.0.1:4180/design/   画板（拖拽排版）
//   → http://127.0.0.1:4180/design/app.html  真机 + 设计面板
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { extname, join, resolve, sep } from "node:path";

const HERE = import.meta.dirname;
const ROOT = resolve(HERE, "..");
const APP_DIR = join(ROOT, "minglun-mobile", "dist");
const DESIGN_DIR = HERE;
const PORT = Number(process.env.PORT || 4180);

if (!existsSync(join(APP_DIR, "index.html"))) {
  console.error("找不到 minglun-mobile/dist/index.html");
  console.error("先构建一次：cd minglun-mobile && npm run build");
  process.exit(1);
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".map": "application/json; charset=utf-8"
};

const server = createServer(async (req, res) => {  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://local").pathname);
  } catch {
    res.writeHead(400).end("bad url");
    return;
  }

  let base = APP_DIR;
  let rel = pathname;
  if (pathname === "/design" || pathname.startsWith("/design/")) {
    base = DESIGN_DIR;
    rel = pathname.slice("/design".length) || "/";
  }
  if (rel === "/" || rel === "") rel = "/index.html";

  const file = join(base, rel);
  if (!file.startsWith(base + sep)) {
    res.writeHead(403).end("forbidden");
    return;
  }

  try {
    const body = await readFile(file);
    res.writeHead(200, {
      "content-type": MIME[extname(file).toLowerCase()] || "application/octet-stream",
      "cache-control": "no-cache"
    });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("404 " + rel);
  }
});

let port = PORT;
let tries = 0;

function openBrowser(url) {
  const p = process.platform;
  const cmd = p === "win32" ? "cmd" : p === "darwin" ? "open" : "xdg-open";
  const args = p === "win32" ? ["/c", "start", "", url] : [url];
  try {
    spawn(cmd, args, { stdio: "ignore", detached: true }).unref();
  } catch {
    /* 打不开就让用户自己点链接 */
  }
}

function listen() {
  server.once("error", (err) => {
    if (err.code === "EADDRINUSE" && tries < 10) {
      tries += 1;
      port += 1;
      setTimeout(listen, 60);
    } else {
      console.error("起不来：", err.message);
      process.exit(1);
    }
  });
  // 不写 host：同时监听 IPv4 / IPv6，localhost 解析到 ::1 也能连上
  server.listen(port, () => {
    const live = "http://localhost:" + port + "/design/app.html";
    console.log("");
    console.log("  真机预览   " + live);
    console.log("  画板       http://localhost:" + port + "/design/");
    console.log("  App 本体   http://localhost:" + port + "/");
    console.log("");
    console.log("  如果浏览器打不开，先确认代理放过了 localhost；");
    console.log("  也可以直接用 http://127.0.0.1:" + port + "/design/app.html");
    console.log("  （Ctrl+C 结束）");
    if (process.argv.includes("--open")) {
      // 给浏览器一点时间，等上面的日志先打出来
      setTimeout(() => {
        openBrowser(live);
        console.log("  （没自动打开的话，手动点上面的地址）");
      }, 200);
    }
  });
}

listen();
