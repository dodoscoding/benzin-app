import { StyleSheet, Text, TextInput, View } from 'react-native';
import { carProblem } from '../db/rules';
import { CAR_MESSAGES, typedCar, type CarFields } from '../screens/carFields';
import { useColors } from '../screens/colors';
import { LevelGauge } from '../screens/LevelGauge';
import { BodyTypes, Card } from './ui';
import { t } from '../i18n';

export function LastStep({
  manual,
  fields,
  note,
  level,
  km,
  onText,
  onBody,
  onLevel,
  onHold,
}: {
  /** The driver describes a car that isn't in the list, so the body type is asked too. */
  manual: boolean;
  fields: CarFields;
  /** Where the tank size and the consumption came from. */
  note: string;
  level: number | null;
  km: number | null;
  onText: (field: 'name' | 'tank' | 'average', text: string) => void;
  onBody: (bodyType: CarFields['bodyType']) => void;
  onLevel: (level: number | null) => void;
  /** Tells the page to stop scrolling while a finger sets the level. */
  onHold: (active: boolean) => void;
}) {
  const c = useColors();
  // Said once there is something in every field, not while the driver is still getting there.
  const problem =
    fields.name && fields.tank && fields.average ? carProblem(typedCar(fields), []) : null;
  const field = (key: 'name' | 'tank' | 'average', label: string) => (
    <View style={key === 'name' ? s.field : [s.field, s.half]}>
      <Text style={{ color: c.muted }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={fields[key]}
        onChangeText={(text) => onText(key, text)}
        selectTextOnFocus={key === 'name'}
        placeholder={key === 'name' ? t('Örn. Kara Şimşek') : undefined}
        placeholderTextColor={c.muted}
        keyboardType={key === 'name' ? 'default' : 'decimal-pad'}
        style={[s.input, { color: c.text, backgroundColor: c.bg, borderColor: c.line }]}
      />
    </View>
  );
  return (
    <View style={{ gap: 14 }}>
      {manual && <BodyTypes chosen={fields.bodyType} onChange={onBody} />}
      <Card>
        {field('name', t('Araca verdiğin isim'))}
        <View style={s.two}>
          {field('tank', t('Depo (L)'))}
          {field('average', t('Tüketim (L/100 km)'))}
        </View>
        <Text style={{ color: c.muted }}>{note}</Text>
        {problem && (
          <Text accessibilityRole="alert" style={{ color: c.amber }}>
            {t(CAR_MESSAGES[problem])}
          </Text>
        )}
      </Card>
      <Card>
        <LevelGauge
          level={level}
          onChange={onLevel}
          onHold={onHold}
          tankLitres={typedCar(fields).tankLitres || undefined}
        />
        <Text style={{ color: c.muted, fontSize: 15 }}>
          {km === null ? (
            t('Depo göstergen nerede duruyorsa orayı seç. Menzilin hemen görünür.')
          ) : (
            <>
              {t('Bu yakıtla yaklaşık')} <Text style={[s.km, { color: c.text }]}>{km} km</Text>
              {t(' gidersin.')}
            </>
          )}
        </Text>
      </Card>
    </View>
  );
}

const s = StyleSheet.create({
  two: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  field: { gap: 5 },
  half: { flexGrow: 1, flexBasis: 130 },
  input: { fontSize: 17, padding: 12, borderRadius: 14, borderWidth: 1, minHeight: 50 },
  km: { fontWeight: '700' },
});
