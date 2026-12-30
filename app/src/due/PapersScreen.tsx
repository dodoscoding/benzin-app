import { type ComponentRef, useEffect, useRef } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { cars } from '../db/fleet';
import { useColors } from '../screens/colors';
import { carsFirst } from './due';
import { DueDates } from './DueDates';
import { t } from '../i18n';

/**
 * The seyrüsefer and insurance dates of every car, the one of a tapped reminder first, else the one
 * on the main screen.
 */
export function PapersScreen({
  carId,
  tapped,
  back,
}: {
  carId: number;
  tapped?: number;
  back: () => void;
}) {
  const c = useColors();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // The page may be open and scrolled down already when a reminder is tapped.
  useEffect(() => {
    if (tapped !== undefined) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [tapped]);
  const all = carsFirst(cars(), tapped, carId);
  return (
    <ScrollView
      ref={scroll}
      onAccessibilityEscape={back}
      contentContainerStyle={{ paddingHorizontal: 20, gap: 13, paddingBottom: 36 }}
    >
      <Pressable
        accessibilityRole="button"
        onPress={back}
        style={({ pressed }) => ({
          minHeight: 44,
          justifyContent: 'center',
          opacity: pressed ? 0.55 : 1,
        })}
      >
        <Text style={{ color: c.accent, fontSize: 15, fontWeight: '600' }}>
          ‹{'  '}
          {t('Ana ekran')}
        </Text>
      </Pressable>
      <Text accessibilityRole="header" style={{ color: c.text, fontSize: 23, fontWeight: '700' }}>
        {t('Seyrüsefer ve sigorta')}
      </Text>
      <Text style={{ color: c.muted, fontSize: 14, lineHeight: 20 }}>
        {t('Son günlerini gir, süre bitmeden bildirimle hatırlatalım.')}
      </Text>
      {all.map(({ id, name }) => (
        <View
          key={id}
          style={{ backgroundColor: c.panel, padding: 15, borderRadius: 18, gap: 6 }}
        >
          <Text style={{ color: c.text, fontSize: 17, fontWeight: '600' }}>{name}</Text>
          <DueDates carId={id} />
        </View>
      ))}
    </ScrollView>
  );
}
