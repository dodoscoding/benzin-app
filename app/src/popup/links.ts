import { Linking } from 'react-native';
import { t, type Text } from '../i18n';
import { showPopup } from './popup';

// Leaving the app for iOS or a page, with a popup where it doesn't work.
const failed = (title: Text) => () => void showPopup({ kind: 'error', title: t(title) });

export const openSettings = () =>
  void Linking.openSettings().catch(failed('Ayarlar açılamadı'));

export const openPage = (url: string) =>
  void Linking.openURL(url).catch(failed('Sayfa açılamadı'));

export const openMap = (url: string) =>
  void Linking.openURL(url).catch(failed('Harita açılamadı'));
