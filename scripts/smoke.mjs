import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dbUrl = process.env.MOVEXA_SMOKE_MONGODB_URL;
if (!dbUrl) throw new Error('Set MOVEXA_SMOKE_MONGODB_URL to a disposable database.');

const webUrl = 'http://127.0.0.1:3100';
const socketUrl = 'http://127.0.0.1:5100';
const socketSecret = randomBytes(32).toString('base64url');
const children = [];

function start(directory, args, environment) {
  const child = spawn(process.execPath, args, {
    cwd: path.join(root, directory), env: { ...process.env, ...environment }, stdio: 'inherit',
  });
  children.push(child);
  return child;
}

async function readiness(url, child) {
  const deadline = Date.now() + 35_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Service exited before readiness: ${url}`);
    const body = await fetch(url, { signal: AbortSignal.timeout(4_000) }).then(async response => {
      if (response.ok) return response.text();
      await response.body?.cancel();
      return null;
    }).catch(() => null);
    if (body !== null) return body;
    await delay(350);
  }
  throw new Error(`Readiness endpoint timed out: ${url}`);
}

try {
  const socket = start('socketServer', ['index.js'], {
    MONGODB_URL: dbUrl, SOCKET_AUTH_SECRET: socketSecret, NEXT_BASE_URL: webUrl, PORT: '5100',
  });
  const web = start('rydex', ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '3100'], {
    MONGODB_URL: dbUrl, SOCKET_AUTH_SECRET: socketSecret, AUTH_URL: webUrl,
    AUTH_SECRET: randomBytes(32).toString('base64url'), AUTH_TRUST_HOST: 'true',
    RAZORPAY_KEY_ID: 'example-smoke-key-id', RAZORPAY_KEY_SECRET: 'example-smoke-secret',
  });

  const [health, home] = await Promise.all([readiness(`${socketUrl}/health`, socket), readiness(webUrl, web)]);
  assert.deepEqual(JSON.parse(health), { status: 'ok', database: 'connected' });
  assert.match(home, /The right ride\./);
  for (const endpoint of ['booking/create', 'chat/get-all', 'chat/ai-suggestions']) {
    const response = await fetch(`${webUrl}/api/${endpoint}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
      signal: AbortSignal.timeout(5_000), redirect: 'manual',
    });
    assert.equal(response.status, 401, endpoint);
  }
  console.log('Homepage, MongoDB readiness and signed-out booking/chat gates passed.');
} finally {
  for (const child of children) child.kill();
}
