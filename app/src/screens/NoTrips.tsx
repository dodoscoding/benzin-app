import { Pressable, StyleSheet, View } from 'react-native';
import { t } from '../i18n';
import { useColors } from './colors';
import { Icon } from './MainScreen';
import { googleMap } from './mapProvider';
import { EndMark, pressed, Txt } from './tripParts';

const steps = [
  ['Yola çık', 'Kayıt sürüşle birlikte kendiliğinden başlar, uygulamayı açman gerekmez.'],
  ['Park et', 'Yolculuk, durduktan birkaç dakika sonra bu sayfaya eklenir.'],
  ['Özetini gör', 'Mesafe, süre, tahmini yakıt ve gittiğin yolun çizimi hazır olur.'],
] as const;

/** What this page will show, how a trip gets here, and what is still missing for that. */
export function NoTrips({
  tracking,
  onSettings,
  onReading,
}: {
  tracking?: 'on' | 'limited' | 'off';
  onSettings?: () => void;
  onReading?: () => void;
}) {
  const c = useColors();
  const blocked = tracking === 'off' || tracking === 'limited';
  return (
    <View style={s.none}>
      <View style={s.head}>
        <Txt kind="heading" color={c.text} style={s.title}>
          {t('İlk yolculuğun burada görünecek')}
        </Txt>
        {tracking && (
          <View style={s.status}>
            <View style={[s.light, { backgroundColor: blocked ? c.amber : c.accent }]} />
            <Txt color={blocked ? c.amber : c.muted} style={s.flex}>
              {tracking === 'on'
                ? t('Takip açık, ilk sürüşünü bekliyor.')
                : tracking === 'off'
                  ? t('Takip kapalı, sürüşlerin kaydedilmiyor.')
                  : t('Konum izni sınırlı, sürüşlerin kaydedilmeyebilir.')}
            </Txt>
          </View>
        )}
        {blocked && onSettings && (
          <Pressable
            accessibilityRole="button"
            onPress={onSettings}
            style={(p) => [s.action, { backgroundColor: c.accent }, pressed(p)]}
          >
            <Txt kind="button" color={c.onAccent} style={{ textAlign: 'center' }}>
              {tracking === 'off' ? t('Takibi ayarlardan aç') : t('Konum iznini düzelt')}
            </Txt>
          </Pressable>
        )}
      </View>
      <View style={[s.steps, { backgroundColor: c.panel }]}>
        {steps.map(([title, text], i) => {
          const last = i === steps.length - 1;
          return (
            <View key={title} accessible style={s.step}>
              <View style={s.way}>
                <EndMark arrival={last} color={c.accent} />
                {!last && <View style={[s.between, { backgroundColor: c.accent }]} />}
              </View>
              <View style={[s.flex, !last && { paddingBottom: 20 }]}>
                <Txt kind="button" color={c.text}>
                  {t(title)}
                </Txt>
                <Txt kind="small" color={c.muted}>
                  {t(text)}
                </Txt>
              </View>
            </View>
          );
        })}
      </View>
      {onReading && (
        <Pressable
          accessibilityRole="button"
          onPress={onReading}
          style={(p) => [s.manual, { backgroundColor: c.panel }, pressed(p)]}
        >
          <Icon name="meter" color={c.accent} size={24} />
          <View style={s.flex}>
            <Txt kind="button" color={c.text}>
              {t('Kilometreyi elle gir')}
            </Txt>
            <Txt kind="small" color={c.muted}>
              {t('Kaydedilmeyen yol da yakıt tahminine katılır.')}
            </Txt>
          </View>
          <Icon name="next" color={c.muted} size={17} />
        </Pressable>
      )}
      <Txt kind="small" color={c.muted} style={{ textAlign: 'center', marginTop: 4 }}>
        {googleMap
          ? t('Yolculukların telefonunda kayıtlıdır. Haritayı Google gönderir.')
          : t('Yolculukların telefonunda kayıtlıdır. Haritayı Apple gönderir.')}
      </Txt>
    </View>
  );
}

const s = StyleSheet.create({
  none: { gap: 12 },
  head: { gap: 8, paddingBottom: 8 },
  title: { fontSize: 22, lineHeight: 29 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  light: { width: 8, height: 8, borderRadius: 4 },
  action: {
    borderRadius: 26,
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: 12,
    marginTop: 6,
  },
  steps: { borderRadius: 22, padding: 18 },
  step: { flexDirection: 'row', gap: 14 },
  way: { alignItems: 'center', paddingTop: 2 },
  between: {
    width: 3,
    flex: 1,
    opacity: 0.3,
    marginVertical: 2,
    borderRadius: 1.5,
  },
  manual: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 18,
    gap: 14,
  },
  flex: { flex: 1 },
});
