type Proof = { verifier: string; challenge: string };
const oauth = 'https://customer.bmwgroup.com/gcdm/oauth/';
const expired = 'Kodun süresi doldu. Tekrar başlatın.';
export class ConnectionError extends Error {}

async function post(path: string, fields: Record<string, string>, signal: AbortSignal) {
  const response = await fetch(oauth + path, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: Object.entries(fields)
      .map(([k, v]) => k + '=' + encodeURIComponent(v))
      .join('&'),
  });
  const data = await response.json();
  if (!response.ok && !data.error) throw new ConnectionError('BMW isteği reddetti.');
  return data;
}

// Single-use personal access check. No stored tokens, refreshes or telemetry.
export async function connect(id: string, proof: Proof, signal: AbortSignal) {
  const client_id = id.trim();
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(client_id))
    throw new ConnectionError('Client ID biçimini kontrol edin.');
  const d = await post(
    'device/code',
    {
      client_id,
      response_type: 'device_code',
      scope: 'authenticate_user openid cardata:api:read',
      code_challenge: proof.challenge,
      code_challenge_method: 'S256',
    },
    signal,
  );
  if (
    d.error ||
    !d.device_code ||
    !d.user_code ||
    !Number.isFinite(d.expires_in) ||
    !/^https:\/\/(?:[a-z0-9-]+\.)*bmw(?:group)?\.com\//i.test(d.verification_uri)
  )
    throw new ConnectionError('BMW bağlantıyı başlatamadı. Client ID ve API iznini kontrol edin.');
  const deadline = Date.now() + d.expires_in * 1000;
  let delay = Math.max(5, Number(d.interval) || 5) * 1000;
  let next = Date.now() + delay;
  let used = false;
  return {
    url: d.verification_uri as string,
    code: d.user_code as string,
    async check(checkSignal = signal) {
      if (used || signal.aborted || checkSignal.aborted)
        throw new ConnectionError('Testi tekrar başlatın.');
      if (Date.now() >= deadline) throw new ConnectionError(expired);
      if (Date.now() < next) return null;
      next = Date.now() + delay;
      const t = await post(
        'token',
        {
          client_id,
          device_code: d.device_code,
          code_verifier: proof.verifier,
          grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
        },
        checkSignal,
      );
      if (t.error === 'slow_down') delay += 5000;
      next = Date.now() + delay;
      if (t.error === 'authorization_pending' || t.error === 'slow_down') return null;
      if (t.error === 'expired_token') throw new ConnectionError(expired);
      if (t.error || !t.access_token) throw new ConnectionError('BMW yetki vermedi.');
      used = true;
      if (checkSignal.aborted) throw new ConnectionError('Test iptal edildi.');
      const response = await fetch('https://api-cardata.bmwgroup.com/customers/vehicles/mappings', {
        signal: checkSignal,
        headers: {
          Authorization: 'Bearer ' + t.access_token,
          'x-version': 'v1',
          Accept: 'application/json',
        },
      });
      if (!response.ok)
        throw new ConnectionError('Araç listesi alınamadı. API iznini ve kotayı kontrol edin.');
      const body = await response.json();
      const vehicles = Array.isArray(body) ? body : [body];
      if (vehicles.some((v) => !['PRIMARY', 'SECONDARY'].includes(v?.mappingType)))
        throw new ConnectionError('BMW araç listesinin biçimi tanınmadı.');
      return vehicles.filter((v) => v.mappingType === 'PRIMARY').length;
    },
  };
}
