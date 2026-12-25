import { initial, models, type Action } from './fuel';

export type Snapshot = { revision: string; cars: ReturnType<typeof initial>[] };
export type Fault = 'expired' | 'quota' | 'invalid' | 'offline';
export class BadData extends Error {}
export class Quota extends Error {}
export class Stale extends Error {}
export function validate(value: Snapshot): Snapshot {
  if (
    typeof value?.revision !== 'string' ||
    !value.revision ||
    !Array.isArray(value.cars) ||
    value.cars.length !== models.length
  )
    throw new BadData();
  models.forEach((model, i) => {
    const t = value.cars[i];
    if (
      t?.model?.name !== model.name ||
      typeof t.engineRunning !== 'boolean' ||
      (t.engineRunning && t.ml === 0) ||
      t.model.capacity !== model.capacity ||
      t.model.average !== model.average ||
      t.model.percent !== model.percent ||
      ![t.ml, t.used, t.added, t.last].every(Number.isSafeInteger) ||
      t.ml < 0 ||
      t.ml > model.capacity * 1000 ||
      t.used < 0 ||
      t.added < 0 ||
      t.ml + t.used !== initial(model).ml + t.added ||
      t.last > t.added ||
      -t.last > t.used
    )
      throw new BadData();
  });
  return value;
}
export function createClient() {
  const base = 'http://127.0.0.1:8792';
  let token = '';
  let resume = 0;
  async function request(
    path: string,
    method: string,
    signal: AbortSignal,
    headers: Record<string, string> = {},
    body?: string,
  ) {
    return fetch(base + path, {
      method,
      signal,
      headers: { 'X-Benzin-Test': '1', ...headers },
      body,
    });
  }
  async function sync(
    signal: AbortSignal,
    change?: { index: number; action: Action; revision: string },
    fault?: Fault,
  ) {
    if (Date.now() < resume) throw new Quota();
    let renewed = false;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!token) {
        const session = await request('/session', 'POST', signal);
        if (!session.ok) throw new Error();
        const result = await session.json();
        if (!result.token || typeof result.token !== 'string') throw new BadData();
        token = result.token;
      }
      const headers: Record<string, string> = { Authorization: 'Bearer ' + token };
      if (fault && !attempt) headers['X-Test-Fault'] = fault;
      if (change) {
        headers['If-Match'] = change.revision;
        headers['Content-Type'] = 'application/json';
      }
      const path = change ? '/vehicles/' + ['bmw', 'mercedes', 'mazda'][change.index] : '/vehicles';
      const res = await request(
        path,
        change ? 'POST' : 'GET',
        signal,
        headers,
        change ? JSON.stringify({ action: change.action }) : undefined,
      );
      if (res.status === 401) {
        token = '';
        renewed = true;
        continue;
      }
      if (res.status === 429) {
        resume = Date.now() + 1000 * (Number(res.headers.get('Retry-After')) || 5);
        throw new Quota();
      }
      if (res.status === 409) throw new Stale();
      if (!res.ok) throw new Error();
      let snapshot;
      try {
        snapshot = validate(await res.json());
      } catch {
        throw new BadData();
      }
      return { snapshot, renewed };
    }
    throw new Error();
  }
  return {
    sync,
    disconnect(signal: AbortSignal) {
      const old = token;
      token = '';
      if (old) return request('/session', 'DELETE', signal, { Authorization: 'Bearer ' + old });
    },
  };
}
