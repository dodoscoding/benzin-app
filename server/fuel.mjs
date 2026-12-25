// Local simulator only. The short-lived session is synthetic, never an OEM credential.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { initial, models, step } from '../app/src/simulation/fuel.ts';

export function fuelServer({ log = () => {} } = {}) {
  let cars = models.map(initial);
  let revision = randomUUID();
  const sessions = new Map();
  let limitedUntil = 0;
  return createServer(async (req, res) => {
    const path = req.url;
    function send(status, body) {
      log(req.method, path, status);
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    }
    if (
      req.headers.origin ||
      req.headers['x-benzin-test'] !== '1' ||
      !/^127\.0\.0\.1:\d+$/.test(req.headers.host || '')
    )
      return send(403, {});
    if (path === '/session' && req.method === 'POST') {
      const now = Date.now();
      for (const [key, expiry] of sessions) if (expiry <= now) sessions.delete(key);
      const token = randomUUID();
      sessions.set(token, now + 300000);
      return send(201, { token });
    }
    const token = req.headers.authorization?.replace(/^Bearer /, '');
    if (!(sessions.get(token) > Date.now())) return send(401, {});
    if (path === '/session' && req.method === 'DELETE') {
      sessions.delete(token);
      return send(200, {});
    }
    if (Date.now() < limitedUntil) {
      res.setHeader('Retry-After', String(Math.ceil((limitedUntil - Date.now()) / 1000)));
      return send(429, {});
    }
    if (req.method === 'GET' && path === '/vehicles') {
      const fault = req.headers['x-test-fault'];
      if (fault === 'expired') {
        sessions.delete(token);
        return send(401, {});
      }
      if (fault === 'offline') {
        req.socket.destroy();
        return;
      }
      if (fault === 'quota') {
        limitedUntil = Date.now() + 5000;
        res.setHeader('Retry-After', '5');
        return send(429, {});
      }
      if (fault === 'invalid')
        return send(200, { revision, cars: [{ ...cars[0], ml: -1 }, ...cars.slice(1)] });
      return send(200, { revision, cars });
    }
    const match = path.match(/^\/vehicles\/(bmw|mercedes|mazda)$/);
    if (!match || req.method !== 'POST') return send(404, {});
    if (req.headers['if-match'] !== revision) return send(409, {});
    let data = '';
    try {
      for await (const chunk of req) {
        data += chunk;
        if (data.length > 512) return send(413, {});
      }
      const { action } = JSON.parse(data);
      if (![10, 50, 'start', 'stop', 'fill', 'add10', 'reset'].includes(action))
        return send(400, {});
      if (req.headers['if-match'] !== revision) return send(409, {});
      const i = models.findIndex((m) => m.name.toLowerCase().startsWith(match[1] + ' '));
      cars[i] = step(cars[i], action);
      revision = randomUUID();
      return send(200, { revision, cars });
    } catch {
      return send(400, {});
    }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  fuelServer({ log: console.log }).listen(8792, '127.0.0.1', () =>
    console.log('Benzin test API http://127.0.0.1:8792'),
  );
