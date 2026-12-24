import { type ComponentRef, type ComponentType, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useColors } from './colors';
import { tutorialButtons } from './pages';
import { drivePage } from './TutorialDrive';
import { fillPage } from './TutorialFill';
import { widgetPage } from './TutorialWidget';

export type TutorialPage = {
  title: string;
  text: string;
  Example: ComponentType<ExampleProps>;
};

export type ExampleProps = {
  /** Call it once the example was tried. */
  onTried: () => void;
  /** Tells the frame to stop scrolling while a sideways drag moves the example. */
  onSideways: (active: boolean) => void;
};

// In the order they are read.
const PAGES: TutorialPage[] = [drivePage, fillPage, widgetPage];

/** What all pages share: the dots, "Örnek", "Geç", scrolling and the button at the bottom. */
export function Tutorial({
  reopened = false,
  covered = false,
  onLeave,
}: {
  /** Opened again by a driver who has a car. */
  reopened?: boolean;
  /** Something still lies over the page. */
  covered?: boolean;
  onLeave: () => void;
}) {
  const c = useColors();
  const [index, setIndex] = useState(0);
  const [tried, setTried] = useState<number[]>([]);
  const [held, setHeld] = useState(false);
  const title = useRef<ComponentRef<typeof Text>>(null);
  const { title: heading, text, Example } = PAGES[index];
  const { skip, button, next } = tutorialButtons(index, PAGES.length, reopened);
  const done = tried.includes(index);
  const show = (page: number) => {
    setHeld(false);
    setIndex(page);
  };

  useEffect(() => {
    if (covered) return;
    // VoiceOver picks its own first element when a page appears, so this comes just after.
    const timer = setTimeout(() => {
      if (title.current) AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus');
    }, 100);
    return () => clearTimeout(timer);
  }, [index, covered]);

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: c.bg }]} accessibilityElementsHidden={covered}>
      <StatusBar style="auto" />
      <View style={s.top}>
        <View style={s.dots}>
          {PAGES.map((page, i) => (
            <Pressable
              key={page.title}
              accessibilityRole="button"
              accessibilityLabel={'Sayfa ' + (i + 1)}
              accessibilityState={{ selected: i === index }}
              onPress={() => show(i)}
              style={s.dot}
            >
              <View
                style={{
                  width: i === index ? 26 : 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: i === index ? c.text : c.line,
                }}
              />
            </Pressable>
          ))}
        </View>
        <Text maxFontSizeMultiplier={1.7} style={[s.mark, { color: c.muted, borderColor: c.line }]}>
          Örnek
        </Text>
        <Pressable accessibilityRole="button" onPress={onLeave} style={s.skip}>
          <Text maxFontSizeMultiplier={1.7} style={[s.strong, { color: c.muted }]}>
            {skip}
          </Text>
        </Pressable>
      </View>
      <ScrollView
        key={index}
        alwaysBounceVertical={false}
        scrollEnabled={!held}
        contentContainerStyle={s.page}
      >
        <Text
          ref={title}
          accessibilityRole="header"
          maxFontSizeMultiplier={1.7}
          style={[s.title, { color: c.text }]}
        >
          {heading}
        </Text>
        {/* Larger than this, the longest words of the pages break on a narrow iPhone. */}
        <Text maxFontSizeMultiplier={2.3} style={[s.text, { color: c.muted }]}>
          {text}
        </Text>
        <Example
          onTried={() => setTried((all) => (all.includes(index) ? all : [...all, index]))}
          onSideways={setHeld}
        />
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        onPress={() => (next === undefined ? onLeave() : show(next))}
        style={({ pressed }) => [
          s.button,
          { backgroundColor: done ? c.accent : c.panel, opacity: pressed ? 0.65 : 1 },
        ]}
      >
        <Text style={[s.strong, { color: done ? c.onAccent : c.text }]}>{button}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  dots: { flexDirection: 'row', minWidth: 44 },
  dot: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  mark: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 3,
    fontSize: 13,
  },
  skip: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' },
  page: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 12 },
  title: { fontSize: 31, fontWeight: '700', letterSpacing: -1 },
  text: { fontSize: 17, lineHeight: 24, marginTop: 10 },
  strong: { fontSize: 15, lineHeight: 21, fontWeight: '600', textAlign: 'center' },
  button: {
    minHeight: 52,
    borderRadius: 26,
    marginHorizontal: 22,
    marginVertical: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
