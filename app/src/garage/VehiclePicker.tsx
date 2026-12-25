import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Button, Field, Panel, Txt, s, useTheme } from '../screens/ui';
import { garageUrl, suggestions, vehicle } from './dynamic';
import type { ModelChoice } from './browse';
import { catalogMatch } from './garage';

export function VehiclePicker({
  initial,
  query,
  select,
}: {
  initial?: ModelChoice;
  query: string;
  select: (id: string) => void;
}) {
  const c = useTheme();
  const [make, setMake] = useState(initial?.make ?? '');
  const [model, setModel] = useState(initial?.model ?? '');
  const initialYear = suggestions(query).length
    ? ''
    : (query.match(/\b(?:19|20)\d{2}\b/)?.[0] ?? '');
  const [year, setYear] = useState(initial?.year ?? initialYear);
  const [term, setTerm] = useState(initial ? '' : query.replace(initialYear, '').trim());
  const [periods, setPeriods] = useState<number[][]>(() =>
    initial
      ? (suggestions(make + ' ' + model).find(
          (m) =>
            m.make.toLowerCase() === make.toLowerCase() &&
            m.model.toLowerCase() === model.toLowerCase(),
        )?.periods ?? [])
      : [],
  );
  const [range, setRange] = useState<number[]>();
  const lastYear = new Date().getFullYear() + 1;
  const years = range
    ? Array.from(
        { length: Math.min(range[1] || lastYear, lastYear) - range[0] + 1 },
        (_, i) => range[0] + i,
      )
    : [];
  const car = vehicle(make, model, Number(year));
  const local = car && catalogMatch(car);
  return (
    <Panel>
      <Field label="Model ara" placeholder="Örn. Mazda Demio" value={term} onChangeText={setTerm} />
      {suggestions(term).map((item, i) => (
        <Pressable
          key={item.key + i}
          accessibilityRole="button"
          style={{ minHeight: 44 }}
          onPress={() => {
            setMake(item.make);
            setModel(item.model);
            setRange(undefined);
            setPeriods(item.periods);
            setTerm('');
          }}
        >
          <Txt kind="button" color={c.accent}>
            {item.make} {item.model}
          </Txt>
        </Pressable>
      ))}
      <Field
        label="Marka"
        value={make}
        maxLength={80}
        onChangeText={(v) => {
          setMake(v);
          setPeriods([]);
          setRange(undefined);
        }}
      />
      <Field
        label="Model"
        value={model}
        maxLength={80}
        onChangeText={(v) => {
          setModel(v);
          setPeriods([]);
          setRange(undefined);
        }}
      />
      {periods.length > 0 && (
        <View style={[s.row, { flexWrap: 'wrap' }]}>
          {periods.map(([start, end], i) => (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={start + ' ve sonrası'}
              onPress={() => {
                setRange([start, end]);
                if (start === end) setYear(String(start));
              }}
              style={{ paddingVertical: 10 }}
            >
              <Txt kind="button" color={c.accent}>
                {start}
                {start !== end && '–' + (end || '…')}
              </Txt>
            </Pressable>
          ))}
        </View>
      )}
      {years.length > 0 && (
        <View style={[s.row, { flexWrap: 'wrap' }]}>
          {years.map((y) => (
            <Pressable
              key={y}
              accessibilityRole="button"
              onPress={() => setYear(String(y))}
              style={{ paddingVertical: 10 }}
            >
              <Txt kind="button" color={year === String(y) ? c.accent : c.text}>
                {y}
              </Txt>
            </Pressable>
          ))}
        </View>
      )}
      <Field
        label="Model yılı"
        placeholder="Örn. 2017"
        keyboardType="number-pad"
        maxLength={4}
        value={year}
        onChangeText={(v) => setYear(v.replace(/\D/g, ''))}
      />
      {car && <Sources key={car.id} car={car} />}
      <Txt kind="small" color={c.muted}>
        {local
          ? 'Hazır görsel kullanılacak.'
          : 'CarImagery tek açı sunar ve ücretsiz kotayı kullanır. Renk değişimi cihazda yapılır.'}
      </Txt>
      {car && (
        <Button
          title={local ? 'Aracı göster' : 'CarImagery ile tek açı göster'}
          onPress={() => select(local?.id ?? car.id)}
        />
      )}
    </Panel>
  );
}

type SourceResult = { name: string; message: string; links: { title: string; url: string }[] };
function Sources({ car }: { car: NonNullable<ReturnType<typeof vehicle>> }) {
  const c = useTheme();
  const [result, setResult] = useState<SourceResult>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  async function check() {
    if (loading) return;
    setLoading(true);
    setError('');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 22000);
    try {
      const r = await fetch(garageUrl(car, 'check'), {
        headers: { 'X-Garage': '1' },
        signal: controller.signal,
      });
      if (!r.ok) throw Error();
      setResult(await r.json());
    } catch {
      setError('Kaynak kontrol edilemedi.');
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  }
  return (
    <>
      {!result && (
        <Button
          secondary
          title={loading ? 'Kontrol ediliyor…' : 'Yıla göre görsel kaynağını kontrol et'}
          onPress={check}
        />
      )}
      {result && (
        <Txt kind="small">
          {result.name} · {result.message}
        </Txt>
      )}
      {result?.links.map(
        ({ url, title }, i) =>
          url.startsWith('https://') && (
            <Txt
              key={i}
              color={c.accent}
              accessibilityRole="link"
              onPress={() => Linking.openURL(url).catch(() => setError('Bağlantı açılamadı.'))}
            >
              {title}
            </Txt>
          ),
      )}
      {!!error && <Txt kind="small">{error}</Txt>}
    </>
  );
}
