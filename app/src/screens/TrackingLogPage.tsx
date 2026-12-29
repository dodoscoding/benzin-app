import { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { trackingLog } from '../tracking/trackingLog';
import { useColors } from './colors';
import { Group, s } from './rows';
import { noteText } from './trackingLogText';
import { clock, date } from './trips';
import { t } from '../i18n';

/** What tracking did last, to see where a drive that is missing was lost. */
export function TrackingLogPage() {
  const c = useColors();
  const [log, read] = useState(trackingLog);
  useEffect(() => {
    const state = AppState.addEventListener('change', () => read(trackingLog()));
    return () => state.remove();
  }, []);
  return (
    <Group
      title={t('Takip günlüğü')}
      note={t('Bir yolculuk eksikse bu sayfanın ekran görüntüsü nedenini gösterir. Konum içermez.')}
    >
      {log.length === 0 && (
        <View style={s.row}>
          <Text style={[s.label, { color: c.muted }]}>{t('Henüz kayıt yok')}</Text>
        </View>
      )}
      {log.map((item, i) => (
        <View
          key={i}
          accessible
          style={[
            own.item,
            i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line },
          ]}
        >
          <Text style={[s.label, { color: c.text }]}>{noteText(item)}</Text>
          <Text style={[s.state, { color: c.muted }]}>
            {date(item.at)}, {clock(item.at)}
          </Text>
        </View>
      ))}
    </Group>
  );
}

const own = StyleSheet.create({ item: { paddingVertical: 8 } });
