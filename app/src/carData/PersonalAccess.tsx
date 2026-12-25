import { requireNativeModule } from 'expo';
import { useEffect, useRef, useState } from 'react';
import { Button, Linking, Text, TextInput, View } from 'react-native';
import { connect, ConnectionError } from './bmw';

export function PersonalAccess() {
  const [open, show] = useState(false);
  const [id, edit] = useState('');
  const [message, say] = useState('');
  const [session, setSession] = useState<Awaited<ReturnType<typeof connect>>>();
  const [busy, wait] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  function reset() {
    request.current?.abort();
    setSession(undefined);
    edit('');
    wait(false);
    say('');
  }
  async function run() {
    if (busy) return;
    const controller = (request.current = new AbortController());
    wait(true);
    try {
      if (!session) {
        const pkce = requireNativeModule<{ create(): { challenge: string; verifier: string } }>(
          'CarDataAccess',
        );
        const result = await connect(id, pkce.create(), controller.signal);
        if (!controller.signal.aborted) {
          setSession(result);
          edit('');
          say('');
        }
      } else {
        const count = await session.check(controller.signal);
        if (controller.signal.aborted) return;
        if (count === null) say('BMW onayını bekliyoruz. Biraz sonra tekrar kontrol edin.');
        else {
          setSession(undefined);
          say(
            'Bağlantı doğrulandı. Birincil kullanıcı olduğunuz araç sayısı ' +
              count +
              '. Test oturumu kapatıldı.',
          );
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setSession(undefined);
        say(
          error instanceof ConnectionError
            ? error.message
            : 'Bağlantı kurulamadı. Ağınızı ve iOS test sürümünü kontrol edin.',
        );
      }
    } finally {
      if (!controller.signal.aborted) wait(false);
    }
  }
  function browse(url: string) {
    Linking.openURL(url).catch(() => say('Tarayıcı açılamadı.'));
  }
  if (!open)
    return <Button title="BMW · MINI · Rolls-Royce bağlantısını dene" onPress={() => show(true)} />;
  return (
    <View style={{ gap: 8, padding: 14, backgroundColor: '#eef4fa', borderRadius: 14 }}>
      <Text style={{ fontWeight: '700' }}>BMW Group CarData · Tek seferlik bağlantı testi</Text>
      <Text>
        Yalnızca araç eşleşmelerini kontrol eder. Yakıt verisi almaz. BMW şifrenizi yalnızca BMW
        sitesine girin.
      </Text>
      {session ? (
        <>
          <Text selectable>BMW onay kodunuz {session.code}</Text>
          <Button title="BMW’de onayla" onPress={() => browse(session.url)} />
        </>
      ) : (
        <>
          <Text>
            Markanızın Connected hesabıyla CarData portalında Client ID oluşturun ve API erişimini
            etkinleştirin.
          </Text>
          <Button
            title="BMW CarData portalını aç"
            onPress={() => browse('https://bmw-cardata.bmwgroup.com/customer/public/')}
          />
          <TextInput
            accessibilityLabel="CarData Client ID"
            style={{ padding: 12, backgroundColor: 'white', color: '#122233' }}
            autoCorrect={false}
            autoCapitalize="none"
            maxLength={128}
            editable={!busy}
            placeholder="Client ID"
            value={id}
            onChangeText={edit}
          />
        </>
      )}
      <Button
        disabled={busy || (!session && !id.trim())}
        title={busy ? 'Bekleyin…' : session ? 'Onayı kontrol et' : 'BMW’den kod al'}
        onPress={run}
      />
      {!!message && <Text accessibilityLiveRegion="polite">{message}</Text>}
      <Button
        title="Testi kapat"
        onPress={() => {
          reset();
          show(false);
        }}
      />
    </View>
  );
}
