import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { getCourts, getAvailability } from '../js/api.js';

let server;
const base = 'http://127.0.0.1:39137';
const originalFetch = globalThis.fetch;
before(async () => {
  server = spawn(process.execPath, ['server.js'], { cwd: new URL('../', import.meta.url), env: { ...process.env, PORT: '39137' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await once(server.stdout, 'data');
});
after(() => { server?.kill(); globalThis.fetch = originalFetch; });

test('REST API отдаёт каталог и расписание, проверяет параметры', async () => {
  const response = await fetch(`${base}/api/courts`);
  assert.equal(response.status, 200);
  const courts = await response.json();
  assert.equal(courts.length, 6);
  const slots = await (await fetch(`${base}/api/availability?courtId=1&date=2026-12-15`)).json();
  assert.equal(slots.length, 14);
  assert.ok(slots.some(s => s.available) && slots.some(s => !s.available));
  assert.equal((await fetch(`${base}/api/availability?courtId=99&date=2026-12-15`)).status, 400);
  assert.equal((await fetch(`${base}/api/availability?courtId=1&date=2026-02-31`)).status, 400);
  assert.equal((await fetch(`${base}/courts.json`)).status, 404);
  assert.equal((await fetch(`${base}/`)).status, 200);
  for (const court of courts) assert.equal((await fetch(`${base}/assets/${court.image}`)).status, 200);
});
test('клиентский API кэширует данные и обрабатывает ошибки', async () => {
  let requests = 0;
  globalThis.fetch = (url, options) => { requests++; return originalFetch(base + url, options); };
  try {
    assert.equal((await getCourts(true)).length, 6);
    await getCourts();
    assert.equal(requests, 1);
    await assert.rejects(getAvailability(999, '2026-12-15'), /400/);
    globalThis.fetch = async () => new Response('{}', { status: 503 });
    await assert.rejects(getCourts(true), /503/);
    globalThis.fetch = async () => { throw new Error('offline'); };
    await assert.rejects(getCourts(true), /offline/);
  } finally { globalThis.fetch = originalFetch; }
});
