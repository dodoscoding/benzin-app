export function provider(year) {
  return year >= 2020
    ? 'Car Image API'
    : year >= 2010
      ? 'CarImagery'
      : year >= 2000
        ? 'RevCarData'
        : 'Openverse';
}

export async function checkSource({ make, model, year }, env = process.env, request = fetch) {
  const name = provider(year);
  const result = (message, links = []) => ({ name, message, links });
  const link = (title, url) =>
    typeof url === 'string' && /^https:\/\//.test(url) ? [{ title, url }] : [];
  async function json(url, options = {}) {
    const response = await request(url, {
      ...options,
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw Error('Source unavailable');
    return response.json();
  }
  if (year >= 2020) {
    if (!env.CARIMAGE_API_KEY?.trim())
      return result(
        'Car Image API anahtarı yok. Hazır görsel varsa kullanabilirsin. Başka servise istek gönderilmedi.',
      );
    const post = (path, body) =>
      json('https://carimage.dev/api/v1/' + path, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + env.CARIMAGE_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    const match = (await post('vehicles/check', { vehicles: [{ make, model, year: +year }] })).data
      .results[0];
    const car = match?.vehicle;
    if (match?.status !== 'match' || car?.match !== 'exact' || +car.year !== +year || !car.id)
      return result('Tam eşleşme bulunamadı.');
    const views = ['front-3-4', 'side', 'rear-3-4'];
    const { data } = await post('images/availability', {
      images: views.map((view) => ({ vehicle: car.id, view, color: 'red' })),
    });
    const count = views.filter((view) =>
      data.images.some((i) => i.vehicle?.id === car.id && i.view === view && i.prepared === true),
    ).length;
    return result(count + '/3 açı hazır. Görsel indirilmedi.');
  }
  if (year >= 2010) return result('Tek açı destekleniyor. Yeni görseller plakasız istenir.');
  if (year >= 2000) {
    if (!env.REVCARDATA_KEY) return result('RevCarData anahtarı eksik.');
    const base = 'https://api.revcardata.com/api/v1/vehicles';
    const headers = { 'X-API-Key': env.REVCARDATA_KEY };
    const { data } = await json(
      base + '?' + new URLSearchParams({ make, model, year, limit: '10' }),
      { headers },
    );
    const car = data.find(
      (v) =>
        +v.year === +year &&
        v.make.toLowerCase() === make.toLowerCase() &&
        v.model.toLowerCase() === model.toLowerCase(),
    );
    if (!car?.id) return result('Tam eşleşme bulunamadı.');
    const photos = await json(
      base + '/' + encodeURIComponent(car.id) + '/images?size=thumb&limit=3',
      { headers },
    );
    const items = photos.images ?? photos.data?.images ?? photos.data ?? [];
    const links = items
      .filter((x) => !/(wikimedia|wikipedia)/i.test(JSON.stringify(x)))
      .flatMap((x) => link(x.license || 'Kaynak', x.source_page));
    return result(links.length + ' temsili kaynak. Açı ve şeffaflık doğrulanmadı.', links);
  }
  const base = 'https://api.openverse.org/v1/';
  const headers = {};
  if (env.OPENVERSE_CLIENT_ID && env.OPENVERSE_CLIENT_SECRET) {
    const token = await json(base + 'auth_tokens/token/', {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: env.OPENVERSE_CLIENT_ID,
        client_secret: env.OPENVERSE_CLIENT_SECRET,
      }),
    });
    if (!token.access_token) throw Error('Authentication failed');
    headers.Authorization = 'Bearer ' + token.access_token;
  }
  const { results } = await json(
    base +
      'images/?' +
      new URLSearchParams({
        q: [year, make, model].join(' '),
        license: 'by,by-sa,cc0,pdm',
        excluded_source: 'wikimedia',
        page_size: '15',
      }),
    { headers },
  );
  const links = results
    .filter((x) => !x.mature && !/(wikimedia|wikipedia)/i.test(JSON.stringify(x)))
    .flatMap((x) =>
      link([x.title, x.creator, x.license].filter(Boolean).join(' · '), x.foreign_landing_url),
    )
    .slice(0, 3);
  return result(links.length + ' arşiv adayı. Model, açı ve lisans kontrolü gerekiyor.', links);
}
