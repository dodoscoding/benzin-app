import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { TrackingNotice } from './MainScreen';
import type { Tracking } from './model';
import { Button, ErrorText, Field, Page, Panel, s, Txt, useTheme } from './ui';
import { decimal, levelError } from './validation';

type Props = {
  back: () => void;
  percent: number;
  tracking: Tracking;
  onSystemSettings: () => void;
  onCorrect: (percent: number) => void;
  onExport: () => void;
  onDelete: () => void;
  children?: ReactNode;
};

export function SettingsScreen(props: Props) {
  const c = useTheme();
  const [level, setLevel] = useState(String(props.percent).replace('.', ','));
  const [action, setAction] = useState<'delete' | 'export' | 'correct'>();
  const [error, setError] = useState('');

  if (action === 'correct')
    return (
      <Page title="Yakıtı düzelt" back={() => setAction(undefined)}>
        <Txt>
          Aracının göstergesinde gördüğün yakıt seviyesini gir. Tahmin bu seviyeden devam eder.
        </Txt>
        <Field
          label="Yakıt seviyesi (%)"
          keyboardType="decimal-pad"
          value={level}
          onChangeText={setLevel}
        />
        <ErrorText message={error} />
        <Button
          title="Düzeltmeyi kaydet"
          onPress={() => {
            const reason = levelError(level);
            if (reason) return setError(reason);
            props.onCorrect(decimal(level));
            setAction(undefined);
          }}
        />
      </Page>
    );

  if (action) {
    const deleting = action === 'delete';
    return (
      <Page
        title={deleting ? 'Tüm veriler silinsin mi?' : 'Yolculukları paylaş'}
        back={() => setAction(undefined)}
      >
        <Txt>
          {deleting
            ? 'Araç, yolculuklar, konumlar, yakıt ve kilometre kayıtları silinecek. Bu işlem geri alınamaz.'
            : 'Dosya, yolculuklarının konumlarını ve saatlerini içerir. Yalnızca güvendiğin kişilerle paylaş.'}
        </Txt>
        <Button
          danger={deleting}
          title={deleting ? 'Evet, tüm verileri sil' : 'Paylaşmaya devam et'}
          onPress={() => {
            setAction(undefined);
            if (deleting) props.onDelete();
            else props.onExport();
          }}
        />
        <Button secondary title="Vazgeç" onPress={() => setAction(undefined)} />
      </Page>
    );
  }

  return (
    <Page title="Ayarlar" back={props.back}>
      {props.tracking === 'on' ? (
        <Panel>
          <View style={s.row}>
            <IconStatus />
            <Txt kind="button">Otomatik takip açık</Txt>
          </View>
          <Txt kind="small" color={c.muted}>
            Yolculukların bu telefonda saklanır.
          </Txt>
        </Panel>
      ) : (
        <TrackingNotice tracking={props.tracking} onSettings={props.onSystemSettings} />
      )}
      <Button
        secondary
        title="Yakıt seviyesini düzelt"
        onPress={() => {
          setLevel(String(props.percent).replace('.', ','));
          setError('');
          setAction('correct');
        }}
      />
      <View style={s.stack}>
        <Txt kind="heading">Verilerim</Txt>
        <Button secondary title="Yolculukları dışa aktar" onPress={() => setAction('export')} />
        <Button danger title="Tüm verileri sil" onPress={() => setAction('delete')} />
      </View>
      {props.children}
    </Page>
  );
}

function IconStatus() {
  const c = useTheme();
  return <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.accent }} />;
}
