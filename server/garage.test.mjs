import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { garageServer } from './garage.mjs';

const free = {
  plan: 'free',
  has_subscription: false,
  has_billing_account: false,
  balance_eur: null,
  images_delivered: 1,
  images_included: 100,
};
async function fixture(t, render, plan = free) {
  const request = (url, options) =>
    url.endsWith('/usage') ? Response.json(plan) : render(url, options);
  const server = garageServer('test-key', request).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  return (year, headers = { 'X-Garage': '1' }) =>
    fetch(
      'http://127.0.0.1:' + server.address().port + '/image?make=Nissan&model=Note&year=' + year,
      { headers },
    );
}
test('shares concurrent renders, isolates years and returns only a public PNG', async (t) => {
  const years = [];
  const get = await fixture(t, async (url, options) => {
    assert.equal(options.headers.Authorization, 'Bearer test-key');
    const params = new URL(url).searchParams;
    assert.equal(params.get('color'), 'red');
    assert.equal(params.get('plate'), 'none');
    years.push(params.get('year'));
    return Response.json({
      status: 'ready',
      image: { url: 'https://api.carimageryapi.com/img/aa/aabb.webp' },
    });
  });
  const results = await Promise.all([get(2017), get(2017), get(2018)]);
  for (const r of results)
    assert.deepEqual(await r.json(), { png: 'https://api.carimageryapi.com/img/aa/aabb.png' });
  await get(2018);
  assert.deepEqual(years.sort(), ['2017', '2018']);
});
test('rejects invalid input before spending credit and respects retry intervals', async (t) => {
  let calls = 0;
  const get = await fixture(t, async () => {
    calls++;
    return Response.json({ retry_after: 10 }, { status: 202 });
  });
  assert.equal((await get(2017, {})).status, 403);
  assert.equal((await get(1800)).status, 400);
  assert.equal((await get(2017)).status, 202);
  assert.deepEqual(await (await get(2017)).json(), { retry: 10 });
  assert.equal(calls, 1);
});
test('rejects unrelated URLs', async (t) => {
  const get = await fixture(t, async () =>
    Response.json({ status: 'ready', image: { url: 'https://example.org/foo.png' } }),
  );
  assert.equal((await get(2019)).status, 502);
});

test('never renders on paid accounts or at the free limit', async (t) => {
  for (const change of [
    { plan: 'pro' },
    { has_billing_account: true },
    { balance_eur: 1 },
    { images_delivered: 100 },
  ]) {
    const get = await fixture(t, () => assert.fail(), { ...free, ...change });
    assert.equal((await get(2017)).status, 402);
  }
});
import { provider, checkSource } from './providers.mjs';
test('routes by model year', async () => {
  assert.deepEqual([1999, 2000, 2009, 2010, 2019, 2020].map(provider), [
    'Openverse',
    'RevCarData',
    'RevCarData',
    'CarImagery',
    'CarImagery',
    'Car Image API',
  ]);
  const result = await checkSource(
    { make: 'Mazda', model: '3', year: 2020 },
    { CARIMAGE_API_KEY: 'test' },
    async (url) => {
      if (url.endsWith('/vehicles/check'))
        return Response.json({
          data: { results: [{ status: 'match', vehicle: { id: 3, match: 'exact', year: 2020 } }] },
        });
      assert.ok(url.endsWith('/images/availability'));
      return Response.json({
        data: {
          images: ['front-3-4', 'side', 'rear-3-4'].map((view) => ({
            view,
            vehicle: { id: 3 },
            prepared: true,
          })),
        },
      });
    },
  );
  assert.match(result.message, /3\/3/);
});

test('missing 2020+ key never spends quota through check or implicit image requests', async (t) => {
  const calls = [];
  const server = garageServer(
    'test',
    async (url) => {
      calls.push(url);
      throw Error('unexpected upstream');
    },
    { CARIMAGE_API_KEY: ' ' },
  ).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const get = (path, year) =>
    fetch(
      'http://127.0.0.1:' +
        server.address().port +
        '/' +
        path +
        '?year=' +
        year +
        '&make=Honda&model=Fit',
      { headers: { 'X-Garage': '1' } },
    );
  for (const year of [2020, 2025]) {
    const r = await get('check', year);
    assert.equal(r.status, 200);
    const body = await r.json();
    assert.equal(body.name, 'Car Image API');
    assert.match(body.message, /anahtarı yok/);
    assert.deepEqual(body.links, []);
    assert.equal((await get('image', year)).status, 409);
  }
  assert.equal((await get('check', 1899)).status, 400);
  assert.deepEqual(calls, []);
});
test('year boundaries contact only the selected provider', async () => {
  for (const year of [1999, 2000, 2009, 2010, 2019, 2020]) {
    const hosts = [];
    const result = await checkSource(
      { make: 'Honda', model: 'Fit', year: String(year) },
      { REVCARDATA_KEY: 'test', CARIMAGE_API_KEY: 'test' },
      async (url) => {
        hosts.push(new URL(url).hostname);
        return Response.json(
          year < 2000
            ? { results: [] }
            : year < 2010
              ? { data: [] }
              : { data: { results: [{ status: 'no_match' }] } },
        );
      },
    );
    assert.equal(result.name, provider(year));
    assert.deepEqual(
      hosts,
      year < 2000
        ? ['api.openverse.org']
        : year < 2010
          ? ['api.revcardata.com']
          : year < 2020
            ? []
            : ['carimage.dev'],
    );
  }
});
