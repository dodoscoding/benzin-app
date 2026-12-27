import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PopupHost } from '../popup/PopupHost';
import { useColors } from './colors';
import { sceneImages } from './SceneBackground';
import { SCENE_NAMES, SCENES, type Scene } from './scenes';
import { t } from '../i18n';

export function ScenePicker({
  scene,
  onChange,
  close,
}: {
  scene: Scene;
  onChange: (scene: Scene) => void;
  close: () => void;
}) {
  const c = useColors();
  return (
    <Modal transparent animationType="slide" onRequestClose={close}>
      {/* Kept as a view, so that the sheet's VoiceOver modality doesn't hide the popup. */}
      <View collapsable={false} style={s.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Kapat')}
          onPress={close}
          style={StyleSheet.absoluteFill}
        />
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={close}
          style={[s.sheet, { backgroundColor: c.bg }]}
        >
          <View style={s.head}>
            <Text accessibilityRole="header" style={[s.title, { color: c.text }]}>
              {t('Tema seç')}
            </Text>
            <Pressable accessibilityRole="button" onPress={close} style={s.done}>
              <Text style={[s.name, { color: c.accent }]}>{t('Bitti')}</Text>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.cards}
          >
            {SCENES.map((item) => {
              const chosen = item === scene;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="radio"
                  accessibilityLabel={t(SCENE_NAMES[item])}
                  accessibilityState={{ checked: chosen }}
                  onPress={() => onChange(item)}
                  style={{ gap: 8 }}
                >
                  <View style={[s.ring, { borderColor: chosen ? c.accent : 'transparent' }]}>
                    <View style={[s.picture, { backgroundColor: c.panel }]}>
                      {item !== 'plain' && (
                        <Image accessible={false} source={sceneImages[item]} style={s.image} />
                      )}
                    </View>
                  </View>
                  <Text style={[s.name, { color: chosen ? c.accent : c.text }]}>
                    {t(SCENE_NAMES[item])}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
      <PopupHost />
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 14,
    paddingBottom: 44,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 24,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
  },
  title: { fontSize: 20, fontWeight: '700' },
  done: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' },
  cards: { gap: 10, paddingHorizontal: 19, paddingTop: 8 },
  ring: { borderWidth: 3, borderRadius: 23, padding: 3 },
  picture: { width: 116, height: 144, borderRadius: 17, overflow: 'hidden' },
  image: { width: 116, height: 144 },
  name: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
});
