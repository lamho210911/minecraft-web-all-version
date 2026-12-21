import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { EaglerSPRelay } from './relay/exports.js';

const lanRelay = new EaglerSPRelay({
  debug: false,
  server: {
    comment: 'Eaglercraft LAN Relay',
    show_local_worlds: true,
    ip_forwarding: { enabled: false, headers: [] },
    origin_whitelist: { enabled: false, hostnames: [] },
  },
  join_codes: {
    length: 5,
    allowed_chars: 'abcdefghijklmnopqrstuvwxyz0123456789',
    mixed_case: false,
  },
  relays: [],
  limits: {
    worlds_per_ip: 64,
    world_ratelimit: { enabled: false, period: 1, limit: 1000000, lockout_limit: 2000000, lockout_time: 1 },
    ping_ratelimit: { enabled: false, period: 1, limit: 1000000, lockout_limit: 2000000, lockout_time: 1 },
  },
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, 'public');

const args = process.argv.slice(2);
const hasFlag = (name) => args.includes(name);
const argValue = (name) => {
  const i = args.indexOf(name);
  return i !== -1 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : undefined;
};

let port = Number(argValue('--port') ?? process.env.PORT ?? 8080);
const host = argValue('--host') ?? process.env.HOST ?? undefined;
const openBrowser = hasFlag('--open');
const isPublic = hasFlag('--public');

let tunnelChild = null;
let boundPort = 0;

function startTunnel(portNum) {
  const bin = path.join(__dirname, 'bin', process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared');
  if (!fs.existsSync(bin)) {
    console.error(`  Không tìm thấy ${bin} — bỏ qua tạo link public.`);
    return;
  }
  const child = spawn(bin, ['tunnel', '--url', `http://localhost:${portNum}`, '--no-autoupdate'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  tunnelChild = child;

  let found = false;
  let acc = '';
  const onData = (buf) => {
    if (found) return;
    acc = (acc + buf.toString()).slice(-8192);
    const m = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(acc);
    if (m) {
      found = true;
      console.log('');
      console.log('  ==================================================');
      console.log(`  LINK PUBLIC: ${m[0]}/`);
      console.log('  ==================================================');
      console.log('');
      console.log('  (Link tạm thời, chỉ hoạt động khi cửa sổ này còn mở)');
      console.log('');
    }
  };
  child.stdout.on('data', onData);
  child.stderr.on('data', onData);
  child.on('exit', (code) => {
    tunnelChild = null;
    if (found) console.log(`  Tunnel đã dừng (exit ${code}).`);
  });
}

function stopTunnel() {
  if (tunnelChild) {
    try {
      tunnelChild.kill();
    } catch {
      // ignore
    }
    tunnelChild = null;
  }
}

process.on('exit', stopTunnel);
process.on('SIGINT', () => {
  stopTunnel();
  process.exit(0);
});
process.on('SIGTERM', () => {
  stopTunnel();
  process.exit(0);
});

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.zip': 'application/zip',
  '.map': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
};

function notFoundPage() {
  return `<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>404</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#111417;color:#e6e6e6;font-family:system-ui,Segoe UI,Arial,sans-serif}
.box{text-align:center;padding:32px}
h1{font-size:64px;margin:0;color:#5fd068}
a{color:#7fd1ff}
</style></head>
<body><div class="box"><h1>404</h1><p>Không tìm thấy trang này.</p><p><a href="/">← Về trang chủ</a></p></div></body></html>`;
}

function resolveInside(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;
  const target = path.resolve(ROOT, '.' + decoded);
  const rel = path.relative(ROOT, target);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return target;
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    const url = new URL(req.url, 'http://localhost');

    if (url.pathname === '/api/lan-worlds') {
      const hostHeader = req.headers.host || `localhost:${boundPort ?? 8080}`;
      const body = JSON.stringify({
        relay: `ws://${hostHeader}/relay`,
        worlds: lanRelay.getOpenWorlds(),
      });
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
        'Cache-Control': 'no-store',
      });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }

    let target = resolveInside(url.pathname);
    if (!target) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    let stat = await fsp.stat(target).catch(() => null);
    if (!stat) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(notFoundPage());
      return;
    }

    if (stat.isDirectory()) {
      if (!url.pathname.endsWith('/')) {
        res.writeHead(301, { Location: encodeURI(url.pathname) + '/' + url.search });
        res.end();
        return;
      }
      target = path.join(target, 'index.html');
      stat = await fsp.stat(target).catch(() => null);
      if (!stat || !stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(notFoundPage());
        return;
      }
    }

    if (!stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(notFoundPage());
      return;
    }

    const ext = path.extname(target).toLowerCase();
    const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
    const headers = {
      'Content-Type': MIME[ext] ?? 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache',
      'Accept-Ranges': 'bytes',
      'ETag': etag,
      'Last-Modified': stat.mtime.toUTCString(),
    };

    const inm = req.headers['if-none-match'];
    if (inm && inm.split(',').some((t) => t.trim() === etag || t.trim() === '*')) {
      delete headers['Content-Length'];
      delete headers['Accept-Ranges'];
      res.writeHead(304, headers);
      res.end();
      return;
    }

    const COMPRESSIBLE = new Set(['.html', '.htm', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.xml', '.map']);
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    const wantsGzip = !req.headers.range && req.method === 'GET' && COMPRESSIBLE.has(ext) && /\bgzip\b/.test(acceptEnc);

    const range = req.headers.range;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (m) {
        let start = m[1] === '' ? NaN : Number(m[1]);
        let end = m[2] === '' ? NaN : Number(m[2]);
        if (Number.isNaN(start) && Number.isNaN(end)) {
          // invalid, fall through to full response
        } else {
          if (Number.isNaN(start)) {
            start = Math.max(0, stat.size - end);
            end = stat.size - 1;
          } else if (Number.isNaN(end) || end >= stat.size) {
            end = stat.size - 1;
          }
          if (start > end || start >= stat.size) {
            res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
            res.end();
            return;
          }
          headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`;
          headers['Content-Length'] = end - start + 1;
          res.writeHead(206, headers);
          if (req.method === 'HEAD') {
            res.end();
            return;
          }
          const stream = fs.createReadStream(target, { start, end });
          stream.on('error', () => res.destroy());
          stream.pipe(res);
          return;
        }
      }
    }

    if (wantsGzip) {
      delete headers['Content-Length'];
      headers['Content-Encoding'] = 'gzip';
      headers['Vary'] = 'Accept-Encoding';
      res.writeHead(200, headers);
      const stream = fs.createReadStream(target);
      stream.on('error', () => res.destroy());
      const gzip = zlib.createGzip({ level: stat.size > 8 * 1024 * 1024 ? 1 : 5 });
      gzip.on('error', () => res.destroy());
      stream.pipe(gzip).pipe(res);
      return;
    }

    res.writeHead(200, headers);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(target);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  } catch (err) {
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Internal Server Error');
    console.error(err);
  }
});

server.on('upgrade', (req, socket, head) => {
  try {
    console.log(`  [relay] WebSocket từ ${req.headers.origin || req.headers.host || '?'} (${req.url || '/'})`);
    lanRelay.handleUpgrade(req, socket, head);
  } catch {
    try {
      socket.destroy();
    } catch {
      // ignore
    }
  }
});

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const ni of list ?? []) {
      if (ni.family === 'IPv4' && !ni.internal) out.push(ni.address);
    }
  }
  return out;
}

function openUrl(url) {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    // ignore
  }
}

let fallbackToIPv4 = false;

function listen(currentPort, attempt = 0) {
  const onError = (err) => {
    server.removeListener('listening', onListening);
    if ((err.code === 'EADDRNOTAVAIL' || err.code === 'EAFNOSUPPORT') && !host && !fallbackToIPv4) {
      fallbackToIPv4 = true;
      listen(currentPort, attempt);
    } else if (err.code === 'EADDRINUSE' && attempt < 20) {
      listen(currentPort + 1, attempt + 1);
    } else {
      console.error('Không khởi động được máy chủ:', err.message);
      process.exit(1);
    }
  };
  const onListening = () => {
    boundPort = currentPort;
    server.removeListener('error', onError);
    const local = `http://localhost:${currentPort}/`;
    console.log('');
    console.log('  Eaglercraft web server đang chạy');
    console.log('  ----------------------------------');
    console.log(`  Máy này:   ${local}`);
    for (const ip of lanAddresses()) {
      console.log(`  Mạng LAN:  http://${ip}:${currentPort}/`);
      console.log(`  LAN Relay: ws://${ip}:${currentPort}/relay`);
    }
    console.log('');
    console.log('  Nhấn Ctrl+C để dừng.');
    console.log('');
    if (openBrowser) openUrl(local);
    if (isPublic) {
      console.log('  Đang tạo link public qua Cloudflare Tunnel...');
      startTunnel(currentPort);
    }
  };
  server.once('error', onError);
  if (host) server.listen(currentPort, host, onListening);
  else if (fallbackToIPv4) server.listen(currentPort, '0.0.0.0', onListening);
  else server.listen(currentPort, onListening);
}

if (!fs.existsSync(ROOT)) {
  console.error('Thiếu thư mục public/.');
  process.exit(1);
}

listen(port);
