// End-to-end tests of the HTTP API (server started on a free port).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHandler } from '../src/app.js';

let server;
let base;

before(async () => {
  server = createServer(createHandler());
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((resolve) => server.close(resolve)));

const post = (path, body, raw = false) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: raw ? body : JSON.stringify(body),
  });

test('GET /api/health', async () => {
  const res = await fetch(`${base}/api/health`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: 'ok' });
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
});

test('GET /api/reference returns the option lists and defaults', async () => {
  const ref = await (await fetch(`${base}/api/reference`)).json();
  assert.equal(ref.roomTypes.length, 8);
  assert.equal(ref.circuitTypes.length, 11);
  assert.equal(ref.grades.length, 4);
  assert.equal(ref.defaults.protections.catalog.length, 12);
  assert.deepEqual(ref.curves, ['B', 'C']);
  assert.ok(ref.sampleRooms.length > 0);
});

test('POST /api/calculate - rooms only', async () => {
  const res = await post('/api/calculate', {
    rooms: [{ name: 'Bedroom', type: 'DOR', coverage: 'COVERED', length: 6, width: 3.2 }],
  });
  assert.equal(res.status, 200);
  const { results } = await res.json();
  assert.equal(results.rooms[0].area, 19.2);
  assert.equal(results.rooms[0].tableCode, 'DOR-B');
  assert.deepEqual(results.rooms[0].status, { code: 'MISSING', missing: { iug: 1, tug: 3, tue: 0 } });
  assert.equal(results.summary.compliant, false);
});

test('POST /api/calculate - a custom protection catalogue drives the suggested rating', async () => {
  const body = {
    protections: {
      curve: 'C',
      iccMax: 3000,
      catalog: [
        { rating: 32, brand: 'X', origin: 'Y', model: 'M32' },
        { rating: 16, brand: 'X', origin: 'Y', model: 'M16' },
      ],
    },
    circuits: [{ id: 'a', type: 'TUG', length: 10 }],
    rooms: [{ name: 'Bath', type: 'BAN', coverage: 'COVERED', length: 2, width: 2, outlets: { a: 1 } }],
  };
  const { results } = await (await post('/api/calculate', body)).json();
  const [c1] = results.circuits;
  assert.equal(c1.currentA, 10); // 2200 VA / 220 V
  assert.equal(c1.suggestedRating, 16); // smallest rating of this catalogue >= 10 A
  assert.equal(results.protectionsUsed[0].model, 'M16');
  assert.equal(results.rooms[0].tug.projected, 1);
});

test('POST /api/calculate - invalid inputs return 400 with the list of problems', async () => {
  const res = await post('/api/calculate', {
    general: { ambientTemp: 41 },
    circuits: [{ type: 'XXX', forcedRating: 7, length: -1 }],
    rooms: [{ type: 'DOR', length: 'abc', outlets: { nope: 1 } }],
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  const paths = body.details.map((d) => d.path);
  for (const p of [
    'general.ambientTemp',
    'circuits[0].type',
    'circuits[0].forcedRating',
    'circuits[0].length',
    'rooms[0].length',
    'rooms[0].outlets.nope',
  ]) {
    assert.ok(paths.includes(p), `expected an error for ${p}`);
  }
});

test('POST /api/calculate - unsafe ids are rejected', async () => {
  const res = await post('/api/calculate', { circuits: [{ id: '__proto__', type: 'IUG' }] });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).details[0].path, 'circuits[0].id');
});

test('POST /api/calculate - malformed JSON returns 400', async () => {
  const res = await post('/api/calculate', '{not json', true);
  assert.equal(res.status, 400);
});

test('unknown routes return 404 and wrong methods 405', async () => {
  assert.equal((await fetch(`${base}/api/nope`)).status, 404);
  assert.equal((await fetch(`${base}/api/calculate`)).status, 405);
});
