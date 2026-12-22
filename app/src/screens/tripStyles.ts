import { useColorScheme } from 'react-native';

// Local to the trips preview until the shared theme lands in #7.
const light = {
  bg: '#e8edf3', panel: '#fafcfe', line: '#c5cfdb',
  text: '#121a24', muted: '#4e5c6d', accent: '#0a63d6',
};
const dark = {
  bg: '#12171f', panel: '#1f2733', line: '#323d4c',
  text: '#f1f5fa', muted: '#a3b0c1', accent: '#3fa4ff',
};

export function useTripColors() {
  return useColorScheme() === 'dark' ? dark : light;
}
