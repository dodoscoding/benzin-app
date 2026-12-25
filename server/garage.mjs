import { checkSource } from './providers.mjs';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';

const endpoint = 'https://api.carimageryapi.com/v1/images';
const valid = (s) => s.length <= 80 && !/[\p{C}]/u.test(s) && /[\p{L}\p{N}]/u.test(s);
export function garageServer(key, request = fetch, env = process.env) {
  const cache = new Map();
  const pending = new Map();
  async function lookup(query, check, car) {
    if (check) return [200, await checkSource(car, env, request), Date.now() + 300000];
    const usage = await request('https://api.carimageryapi.com/v1/usage', {
      headers: { Authorization: 'Bearer ' + key },
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!usage.ok) return [502, {}];
    const plan = await usage.json();
    if (
      plan.plan !== 'free' ||
      plan.has_subscription !== false ||
      plan.has_billing_account !== false ||
      Number(plan.balance_eur) !== 0 ||
      !Number.isInteger(plan.images_delivered) ||
      !Number.isInteger(plan.images_included) ||
      plan.images_delivered >= plan.images_included
    )
      return [402, {}];
    const response = await request(endpoint + '?' + query, {
      headers: { Authorization: 'Bearer ' + key },
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    });
    if (![200, 202].includes(response.status))
      return [[400, 422, 429, 402].includes(response.status) ? response.status : 502, {}];
    const data = await response.json();
    if (response.status === 202) {
      const retry = Math.max(2, Math.ceil(Number(data.retry_after) || 10));
      return [202, { retry }, Date.now() + retry * 1000];
    }
    const url = data.image?.url;
    if (
      data.status !== 'ready' ||
      typeof url !== 'string' ||
      !/^https:\/\/api\.carimageryapi\.com\/img\/[a-f0-9]{2}\/[a-f0-9]+\.(webp|png)$/.test(url)
    )
      return [502, {}];
    return [200, { png: url.replace(/\.webp$/, '.png') }, Infinity];
  }
  return createServer(async (req, res) => {
    function send(status, body = {}) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    }
    const check = req.url.startsWith('/check?');
    if (req.method !== 'GET' || (!check && !req.url.startsWith('/image?'))) return send(404);
    if (req.headers.origin || req.headers['x-garage'] !== '1') return send(403);
    if (!check && !key) return send(503);
    const params = new URLSearchParams(req.url.slice(7));
    const make = params.get('make')?.trim() || '';
    const model = params.get('model')?.trim() || '';
    const year = params.get('year');
    if (
      !valid(make) ||
      !valid(model) ||
      !/^\d{4}$/.test(year) ||
      +year < 1900 ||
      +year > new Date().getFullYear() + 1
    )
      return send(400);
    // Checking availability must never implicitly authorize a different provider.
    if (!check && +year >= 2020 && req.headers['x-garage-provider'] !== 'CarImagery')
      return send(409, { reason: 'explicit_provider_required' });
    const query =
      (check ? 'check:' : '') +
      new URLSearchParams({ make, model, year, color: 'red', plate: 'none' }).toString();
    const cached = cache.get(query);
    if (cached && cached[2] > Date.now()) return send(cached[0], cached[1]);
    try {
      if (!pending.has(query)) {
        pending.set(
          query,
          lookup(query, check, { make, model, year })
            .then((result) => {
              if (result[2]) cache.set(query, result);
              return result;
            })
            .finally(() => pending.delete(query)),
        );
      }
      const [status, body] = await pending.get(query);
      send(status, body);
    } catch {
      send(502);
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = new URL('../.env.local', import.meta.url);
  if (existsSync(env)) process.loadEnvFile(env);
  if (!process.env.CARIMAGERY_KEY) throw Error('CARIMAGERY_KEY eksik');
  garageServer(process.env.CARIMAGERY_KEY).listen(8791, '127.0.0.1', () =>
    console.log('Garaj http://127.0.0.1:8791'),
  );
}
