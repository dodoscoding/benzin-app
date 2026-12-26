import { useColorScheme } from 'react-native';

// Local to the previews until the shared theme lands in #7.
// The widget (widget/FuelWidget.tsx) can't import these and has copies of them: change both.
const light = {
  bg: '#e8edf3',
  panel: '#fafcfe',
  line: '#c5cfdb',
  text: '#121a24',
  muted: '#4e5c6d',
  accent: '#0a63d6',
  onAccent: '#f4f9ff',
  amber: '#a85a00',
  onAmber: '#fff8ee',
  red: '#c8102e',
};
/** Also for the screens that are black in both themes. */
export const dark = {
  bg: '#12171f',
  panel: '#1f2733',
  line: '#323d4c',
  text: '#f1f5fa',
  muted: '#a3b0c1',
  accent: '#3fa4ff',
  onAccent: '#03172c',
  amber: '#f5ab3d',
  onAmber: '#2b1900',
  red: '#ff6961',
};

export function useColors() {
  return useColorScheme() === 'dark' ? dark : light;
}

// The road and the home screen of the tutorial.
const scenery = {
  light: {
    sky: '#cfe0f0',
    far: '#b3c6d6',
    near: '#93aa9f',
    road: '#55606d',
    dash: '#dfe6ee',
    wallpaper: '#cfd8e2',
  },
  dark: {
    sky: '#1a2740',
    far: '#22324b',
    near: '#1b2a33',
    road: '#2b333f',
    dash: '#8b98a8',
    wallpaper: '#080b10',
  },
};

export function useScenery() {
  return useColorScheme() === 'dark' ? scenery.dark : scenery.light;
}
