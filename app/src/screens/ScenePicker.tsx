import { useEffect, useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PopupHost } from '../popup/PopupHost';
import { startedAgain, weatherAnswerNotKept } from '../popup/results';
import { useRetry } from '../popup/useRetry';
import { useColors } from './colors';
import { sceneImages } from './SceneBackground';
import { savedChoice, onSceneChanged } from './savedScene';
import { CHOICES, SCENE_NAMES, type Choice, type Road } from './scenes';
import { t } from '../i18n';
import { selected } from '../haptics';
import {
  agreeToSceneWeather,
  chooseScene,
  followOnlyTheTime,
  sceneNote,
} from '../weather/autoScene';

/** What stands for the choice that changes by itself. */
const CHANGING: Road[] = ['sunny', 'rain', 'night'];

export function ScenePicker({ close }: { close: () => void }) {
  const c = useColors();
  const [scene, setScene] = useState(savedChoice);
  const [note, setNote] = useState(sceneNote);
  useEffect(
    () =>
      onSceneChanged(() => {
        setScene(savedChoice());
        setNote(sceneNote());
      }),
    [],
  );
  const agreeing = useRetry();
  const agree = () => {
    startedAgain();
    try {
      void agreeToSceneWeather().then(() => setNote(sceneNote()));
    } catch (error) {
      console.error('Weather answer not saved', error);
      weatherAnswerNotKept(agreeing.button());
    }
  };
  const refuse = () => {
    try {
      followOnlyTheTime();
    } catch (error) {
      console.error('Weather answer not saved', error);
      weatherAnswerNotKept(agreeing.button());
    }
  };
  useEffect(() => agreeing.keep(agree));
  const choose = (next: Choice) => {
    startedAgain();
    if (next !== scene) selected();
    if (!chooseScene(next)) return;
    Alert.alert(
      t('Tema bulunduğun yerin havasına göre değişsin mi?'),
      t(
        'Bunun için bulunduğun yer 10 km kadar yuvarlanarak Open-Meteo’ya gönderilir: uygulama açıkken en çok saatte bir. Ana ekranındaki widget da, uygulama kapalıyken bile, en çok yarım saatte bir son gönderilen yerin havasını sorar. Lastik sayfası da bu havayı kullanır ve oradan kapatabilirsin. Göndermezsen tema yalnızca saate göre değişir.',
      ),
      [
        { text: t('Yalnızca saate göre'), onPress: refuse },
        { text: t('Gönder'), onPress: agree },
      ],
    );
  };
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
            {CHOICES.map((item) => {
              const chosen = item === scene;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="radio"
                  accessibilityLabel={t(SCENE_NAMES[item])}
                  accessibilityState={{ checked: chosen }}
                  onPress={() => choose(item)}
                  style={{ gap: 8 }}
                >
                  <View style={[s.ring, { borderColor: chosen ? c.accent : 'transparent' }]}>
                    <View style={[s.picture, { backgroundColor: c.panel }]}>
                      {item === 'auto'
                        ? CHANGING.map((road, i) => (
                            <View key={road} style={[s.strip, { left: i * STRIP }]}>
                              <Image
                                accessible={false}
                                source={sceneImages[road]}
                                style={[s.image, { marginLeft: -i * STRIP }]}
                              />
                            </View>
                          ))
                        : item !== 'plain' && (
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
          {note && <Text style={[s.note, { color: c.muted }]}>{t(note)}</Text>}
        </View>
      </View>
      <PopupHost />
    </Modal>
  );
}

const STRIP = 116 / CHANGING.length;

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
  strip: { position: 'absolute', top: 0, width: STRIP, height: 144, overflow: 'hidden' },
  note: { fontSize: 13, lineHeight: 18, paddingHorizontal: 22, paddingTop: 12 },
  image: { width: 116, height: 144 },
  name: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
});
