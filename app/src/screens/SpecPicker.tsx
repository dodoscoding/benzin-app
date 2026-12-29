import { useState, useMemo } from 'react';
import { SafeAreaView, FlatList, Pressable, View, Text, TextInput } from 'react-native';
import { useColors } from './colors';
import { findSpecs, type Spec } from './specs';
import { decimalSign, t } from '../i18n';

export function SpecPicker({
  initial,
  choose,
  close,
}: {
  initial: string;
  choose: (s: Spec) => void;
  close: () => void;
}) {
  const c = useColors();
  const [query, set] = useState(initial);
  const matches = useMemo(() => findSpecs(query), [query]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} onAccessibilityEscape={close}>
      <View style={{ flex: 1, paddingHorizontal: 20, gap: 12 }}>
        <Pressable
          accessibilityRole="button"
          onPress={close}
          style={{ minHeight: 44, justifyContent: 'center' }}
        >
          <Text style={{ color: c.accent, fontSize: 16 }}>‹ {t('Araç bilgileri')}</Text>
        </Pressable>
        <Text accessibilityRole="header" style={{ fontSize: 23, fontWeight: '700', color: c.text }}>
          {t('Yakıt bilgilerini doldur')}
        </Text>
        <Text style={{ color: c.muted, lineHeight: 20 }}>
          {t(
            'Modelini ve motorunu seç. Depo kapasitesi ve tahmini karma tüketim forma aktarılır. Gerçek tüketimin farklı olabilir.',
          )}
        </Text>
        <TextInput
          accessibilityLabel={t('Model ara')}
          value={query}
          onChangeText={set}
          clearButtonMode="always"
          autoCorrect={false}
          placeholder={t('Örn. C180 Coupé 2012')}
          placeholderTextColor={c.muted}
          style={{
            fontSize: 17,
            padding: 14,
            backgroundColor: c.panel,
            color: c.text,
            borderRadius: 14,
          }}
        />
        <Text style={{ color: c.muted }}>
          {matches.length
            ? t('{n} seçenek · Yıl ve motoru kontrol et', { n: matches.length })
            : query
              ? t('Eşleşme bulunamadı. Model adını kısalt veya yılı kaldır.')
              : t('Marka ve model yaz.')}
        </Text>
        <FlatList
          data={matches}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(s) => JSON.stringify(s)}
          renderItem={({ item: s }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => choose(s)}
              style={{
                padding: 16,
                borderRadius: 16,
                backgroundColor: c.panel,
                gap: 8,
                marginBottom: 10,
              }}
            >
              <Text style={{ color: c.text, fontWeight: '600', lineHeight: 21 }}>{s.label}</Text>
              <Text style={{ color: c.muted }}>
                {s.from}
                {s.to ? '–' + s.to : t(' · başlangıç yılı')}
                {s.range ? t(' · Karma {range} L/100 km', { range: decimalSign(s.range) }) : ''}
              </Text>
              <Text style={{ color: c.accent, fontWeight: '600' }}>
                {decimalSign(s.tank)} L · ~{decimalSign(s.average)} L/100 km ›
              </Text>
            </Pressable>
          )}
        />
      </View>
    </SafeAreaView>
  );
}
