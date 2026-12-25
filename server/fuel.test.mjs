import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { fuelServer } from './fuel.mjs';

async function fixture(t) {
  const server = fuelServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const root = 'http://127.0.0.1:' + server.address().port;
  const headers = { 'X-Benzin-Test': '1' };
  const { token } = await (await fetch(root + '/session', { method: 'POST', headers })).json();
  headers.Authorization = 'Bearer ' + token;
  return (path = '/vehicles', method = 'GET', extra = {}, action) =>
    fetch(root + path, {
      method,
      headers: { ...headers, ...extra },
      body: JSON.stringify(action === undefined ? undefined : { action }),
    });
}
test('each simulated vehicle is independent and duplicate writes are rejected', async (t) => {
  const call = await fixture(t);
  let state = await (await call()).json();
  for (const [i, brand, expected] of [
    [0, 'bmw', 34750],
    [1, 'mercedes', 27630],
    [2, 'mazda', 33520],
  ]) {
    const before = state;
    const drive = () => call('/vehicles/' + brand, 'POST', { 'If-Match': before.revision }, 50);
    state = await (await drive()).json();
    assert.equal(state.cars[i].ml, expected);
    assert.equal((await drive()).status, 409);
    assert.deepEqual(
      state.cars.filter((_, j) => i !== j),
      before.cars.filter((_, j) => i !== j),
    );
  }
  assert.equal(
    (await call('/vehicles/bmw', 'POST', { 'If-Match': state.revision }, -10)).status,
    400,
  );
});
test('expired and disconnected sessions cannot read vehicles', async (t) => {
  const call = await fixture(t);
  assert.equal((await call('/vehicles', 'GET', { Origin: 'https://example.org' })).status, 403);
  assert.equal((await call('/vehicles', 'GET', { 'X-Test-Fault': 'expired' })).status, 401);
  assert.equal((await call()).status, 401);
  const other = await fixture(t);
  assert.equal((await other('/session', 'DELETE')).status, 200);
  assert.equal((await other()).status, 401);
});
test('bad readings are transient, dropped connections fail and quota suspends reads', async (t) => {
  const call = await fixture(t);
  const fault = (name) => call('/vehicles', 'GET', { 'X-Test-Fault': name });
  const original = await (await call()).json();
  assert.equal((await (await fault('invalid')).json()).cars[0].ml, -1);
  await assert.rejects(fault('offline'));
  assert.deepEqual(await (await call()).json(), original);
  assert.equal((await fault('quota')).headers.get('retry-after'), '5');
  assert.equal((await call()).status, 429);
});
