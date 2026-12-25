import { useState } from 'react';
import { Switch, View } from 'react-native';
import { date, number, type Fill, type Reading } from './model';
import { Button, ErrorText, Field, Page, Panel, s, Txt, useTheme } from './ui';
import { dateFields, decimal, entryTime, fillError, readingError } from './validation';

type Props = { back: () => void } & (
  | { kind: 'fill'; capacity: number; onSave: (entry: Fill) => void }
  | { kind: 'reading'; history: Reading[]; onSave: (entry: Reading) => void }
);

function mask(raw: string, separator: string, length: number) {
  const digits = raw.replace(/\D/g, '').slice(0, length);
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)];
  return parts.filter(Boolean).join(separator);
}

export function EntryScreen(props: Props) {
  const c = useTheme();
  const [value, setValue] = useState('');
  const [full, setFull] = useState(false);
  const [fields, setFields] = useState<ReturnType<typeof dateFields> | null>(null);
  const [error, setError] = useState('');
  const last =
    props.kind === 'reading' ? [...props.history].sort((a, b) => b.time - a.time)[0] : undefined;

  function save() {
    const { time, error } = entryTime(fields, Date.now());
    if (error) return setError(error);
    const amount = decimal(value);
    if (props.kind === 'fill') {
      const reason = fillError(amount, props.capacity);
      if (reason) return setError(reason);
      props.onSave({ time, litres: amount, full });
    } else {
      const reason = readingError(amount, time, props.history);
      if (reason) return setError(reason);
      props.onSave({ time, km: amount });
    }
  }

  return (
    <Page title={props.kind === 'fill' ? 'Yakıt ekle' : 'Km gir'} back={props.back}>
      {props.kind === 'fill' ? (
        <>
          <Field
            label="Alınan yakıt (L)"
            placeholder="Örn. 32,5"
            keyboardType="decimal-pad"
            value={value}
            onChangeText={setValue}
          />
          <Panel>
            <View style={s.between}>
              <Txt kind="button" style={s.flex}>
                Depoyu doldurdum
              </Txt>
              <Switch accessibilityLabel="Depoyu doldurdum" value={full} onValueChange={setFull} />
            </View>
            <Txt kind="small" color={c.muted}>
              Depo tamamen dolduysa aç. Depo kapasitesi {number(props.capacity, 1)} L.
            </Txt>
          </Panel>
        </>
      ) : (
        <>
          <Field
            label="Kilometre sayacı (km)"
            placeholder="Örn. 48120"
            keyboardType="number-pad"
            value={value}
            onChangeText={setValue}
          />
          <Txt color={c.muted}>
            {last
              ? 'Son kayıt · ' + number(last.km) + ' km · ' + date(last.time)
              : 'Henüz kilometre kaydı yok. Aracın toplam kilometresini gir.'}
          </Txt>
        </>
      )}
      <Panel>
        <View style={s.between}>
          <Txt style={s.flex} kind="button">
            Şu an
          </Txt>
          <Switch
            accessibilityLabel="Şu an"
            value={!fields}
            onValueChange={(now) => setFields(now ? null : dateFields(new Date()))}
          />
        </View>
        <Txt color={c.muted} kind="small">
          {fields
            ? 'Kaydın yapıldığı yerel tarih ve saati gir.'
            : 'Geçmiş bir tarih ve saat girmek için kapat.'}
        </Txt>
      </Panel>
      {fields && (
        <View style={s.row}>
          <View style={{ flex: 1.5 }}>
            <Field
              label="Tarih"
              placeholder="GG.AA.YYYY"
              keyboardType="number-pad"
              value={fields.day}
              onChangeText={(raw) => setFields({ ...fields, day: mask(raw, '.', 8) })}
            />
          </View>
          <View style={s.flex}>
            <Field
              label="Saat"
              placeholder="SS:DD"
              keyboardType="number-pad"
              value={fields.hour}
              onChangeText={(raw) => setFields({ ...fields, hour: mask(raw, ':', 4) })}
            />
          </View>
        </View>
      )}
      <ErrorText message={error} />
      <Button title="Kaydet" onPress={save} />
    </Page>
  );
}
