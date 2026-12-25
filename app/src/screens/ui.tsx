import { createContext, useContext, type ReactNode } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import type { EntryActions } from './model';

// Screen preview palette from the Pano prototype.
export const light = {
  bg: '#E3EBE8',
  panel: '#F6FAF8',
  text: '#0F2424',
  muted: '#4C635E',
  soft: '#D7E4DF',
  line: '#C2D0CB',
  accent: '#0B6E62',
  danger: '#AF281E',
  primary: '#0B6E62',
  onPrimary: '#F2FBF8',
  amber: '#A85A00',
  onAmber: '#FFF8EE',
};
export const dark = {
  bg: '#0F2424',
  panel: '#1A3533',
  text: '#EFF6F3',
  muted: '#A3BAB5',
  soft: '#25433F',
  line: '#2C4B48',
  accent: '#54CCB1',
  danger: '#FF978E',
  primary: '#54CCB1',
  onPrimary: '#07211D',
  amber: '#F5AB3D',
  onAmber: '#2B1900',
};
export const Theme = createContext(light);
export const useTheme = () => useContext(Theme);

export const cars = {
  sedan: require('./cars/sedan.png'),
  suv: require('./cars/suv.png'),
  hatchback: require('./cars/hatchback.png'),
};
const icons = {
  pump: require('./icons/pump.png'),
  gauge: require('./icons/gauge.png'),
  home: require('./icons/home.png'),
  trips: require('./icons/trips.png'),
  city: require('./icons/city.png'),
  road: require('./icons/road.png'),
  back: require('./icons/back.png'),
  next: require('./icons/next.png'),
  settings: require('./icons/settings.png'),
  open: require('./icons/open.png'),
  location: require('./icons/location.png'),
};
export function Icon({
  name,
  size = 22,
  color,
}: {
  name: keyof typeof icons;
  size?: number;
  color?: string;
}) {
  const c = useTheme();
  return (
    <Image
      accessible={false}
      source={icons[name]}
      style={{ width: size, height: size, tintColor: color ?? c.text }}
    />
  );
}

const type = StyleSheet.create({
  title: { fontSize: 30, letterSpacing: -1, fontWeight: '800' },
  big: { fontSize: 36, letterSpacing: -1.4, fontWeight: '800', fontVariant: ['tabular-nums'] },
  heading: { fontSize: 19, fontWeight: '700', letterSpacing: -0.4 },
  body: { fontSize: 16, lineHeight: 23 },
  button: { fontSize: 16, fontWeight: '600' },
  small: { fontSize: 14, lineHeight: 20 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
});
export function Txt({
  kind = 'body',
  color,
  style,
  ...props
}: TextProps & {
  kind?: keyof typeof type;
  color?: string;
}) {
  const c = useTheme();
  return <Text {...props} style={[type[kind], { color: color ?? c.text }, style]} />;
}

export const s = StyleSheet.create({
  page: { padding: 20, paddingTop: 12, paddingBottom: 38, gap: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  stack: { gap: 10 },
  flex: { flex: 1 },
  panel: { padding: 18, gap: 14, borderRadius: 22 },
  button: {
    minHeight: 54,
    borderRadius: 17,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  circle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 56,
    fontSize: 19,
    fontWeight: '600',
  },
});
export const pressed = ({ pressed }: { pressed: boolean }) => ({ opacity: pressed ? 0.62 : 1 });

export function Header({ title, back }: { title: string; back?: () => void }) {
  const c = useTheme();
  return (
    <View style={s.row}>
      {back && (
        <Pressable
          accessibilityLabel="Geri"
          accessibilityRole="button"
          onPress={back}
          style={(p) => [s.circle, { backgroundColor: c.panel }, pressed(p)]}
        >
          <Icon name="back" />
        </Pressable>
      )}
      <Txt accessibilityRole="header" style={s.flex} kind="title">
        {title}
      </Txt>
    </View>
  );
}

export function Page({
  children,
  title,
  back,
}: {
  children: ReactNode;
  title?: string;
  back?: () => void;
}) {
  const c = useTheme();
  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={s.page}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {title && <Header title={title} back={back} />}
      {children}
    </ScrollView>
  );
}

export function Panel({ children }: { children: ReactNode }) {
  const c = useTheme();
  return <View style={[s.panel, { backgroundColor: c.panel }]}>{children}</View>;
}

export function Button({
  title,
  onPress,
  secondary,
  danger,
  icon,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  danger?: boolean;
  icon?: keyof typeof icons;
}) {
  const c = useTheme();
  const color = danger ? c.danger : secondary ? c.text : c.onPrimary;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={(p) => [
        s.button,
        { backgroundColor: secondary || danger ? c.panel : c.primary },
        pressed(p),
      ]}
    >
      {icon && <Icon name={icon} color={color} />}
      <Txt kind="button" color={color} style={{ flexShrink: 1, textAlign: 'center' }}>
        {title}
      </Txt>
    </Pressable>
  );
}

export function Entries({ onFill, onReading }: EntryActions) {
  return (
    <View style={s.row}>
      <View style={s.flex}>
        <Button title="Yakıt ekle" icon="pump" onPress={onFill} />
      </View>
      <View style={s.flex}>
        <Button secondary title="Km gir" icon="gauge" onPress={onReading} />
      </View>
    </View>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const c = useTheme();
  return (
    <View style={s.stack}>
      <Txt kind="button">{label}</Txt>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        {...props}
        style={[s.input, { backgroundColor: c.panel, color: c.text }]}
      />
    </View>
  );
}

export function ErrorText({ message }: { message: string }) {
  const c = useTheme();
  return message ? (
    <Txt accessibilityRole="alert" color={c.danger}>
      {message}
    </Txt>
  ) : null;
}
