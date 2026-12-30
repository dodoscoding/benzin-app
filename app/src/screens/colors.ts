import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import type { Tone } from '../due/due';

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
  onRed: '#ffffff',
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
  onRed: '#2b0503',
};

/** The popup's solid colours, with white on them. The same in both themes. */
export const popup = {
  success: '#1a7f45',
  info: '#0a63d6',
  warning: '#a85a00',
  error: '#c8102e',
  on: '#fff',
  button: '#fff',
  onButton: '#121a24',
};

/** For the tutorial, which ends at night and is dark in both themes. */
export const DarkOnly = createContext(false);

export function useDark() {
  const scheme = useColorScheme();
  return useContext(DarkOnly) || scheme === 'dark';
}

export function useColors() {
  return useDark() ? dark : light;
}

/**
 * The colour of a due date, and of what lies on it where it fills a surface: only one that is near
 * or over does. Without a date it invites to enter one.
 */
export function toneColors(c: typeof light, tone?: Tone): { color: string; on?: string } {
  if (tone === 'near') return { color: c.amber, on: c.onAmber };
  if (tone === 'over') return { color: c.red, on: c.onRed };
  return { color: tone ? c.text : c.accent };
}
