import { requireNativeModule } from 'expo';
import { Button, Linking, Text, TextInput, View } from 'react-native';
import { useState } from 'react';

export function KeyAccess({ volvo = false }: { volvo?: boolean }) {
  const provider = volvo ? 'Volvo' : 'Pleos';
  const keyLabel = volvo ? 'VCC API Key' : 'Client ID';
  const tokenLabel = volvo ? 'Test Access Token' : 'Client Secret';
  const [open, show] = useState(false);
  const [brand, select] = useState(volvo ? 'Volvo' : 'Hyundai');
  const [id, edit] = useState('');
  const [secret, setSecret] = useState('');
  const [message, say] = useState('');
  const [busy, wait] = useState(false);
  function clear() {
    edit('');
    setSecret('');
    say('');
  }
  async function verify() {
    if (busy) return;
    wait(true);
    clear();
    try {
      const native = requireNativeModule<{
        checkAccess(brand: string, id: string, secret: string): Promise<number>;
      }>('CarDataAccess');
      const count = await native.checkAccess(brand.toLowerCase(), id.trim(), secret.trim());
      say(provider + ' erişimi doğrulandı. Listelenen araç sayısı ' + count + '. Test tamamlandı.');
    } catch {
      say('Erişim denetlenemedi. Ağınızı ve iOS test sürümünü kontrol edin.');
    } finally {
      wait(false);
    }
  }
  if (!open)
    return (
      <Button
        title={volvo ? 'Volvo · Test erişimini dene' : 'Hyundai · Kia · Genesis erişimini dene'}
        onPress={() => show(true)}
      />
    );
  return (
    <View style={{ gap: 8, padding: 14, backgroundColor: '#eef4fa', borderRadius: 14 }}>
      <Text style={{ fontWeight: '700' }}>
        {volvo ? 'Volvo Cars · Geliştirici testi' : 'Pleos Avrupa · ' + brand}
      </Text>
      <Text>
        {volvo
          ? 'Volvo geliştirici portalından Connected Vehicle için geçici test anahtarı alın.'
          : 'Pleos kişisel anahtarınızı kullanın.'}{' '}
        Yalnızca araç sayısını gösterir. Bilgiler doğrudan {provider} sunucusuna gönderilir ve
        uygulamaya kaydedilmez.
      </Text>
      {!volvo && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {['Hyundai', 'Kia', 'Genesis'].map((b) => (
            <Button
              key={b}
              title={b}
              disabled={busy || b === brand}
              onPress={() => {
                clear();
                select(b);
              }}
            />
          ))}
        </View>
      )}
      <Button
        title={volvo ? 'Volvo test portalı' : 'Kişisel anahtar alma kılavuzu'}
        onPress={() =>
          Linking.openURL(
            volvo
              ? 'https://developer.volvocars.com/apis/docs/test-access-tokens/'
              : 'https://document.pleos.ai/en/api-reference/vehicle-data-api/getting-started/for-private-users/request-my-vehicle-api-key',
          ).catch(() => say('Tarayıcı açılamadı.'))
        }
      />
      <TextInput
        accessibilityLabel={provider + ' ' + keyLabel}
        placeholder={keyLabel}
        secureTextEntry={volvo}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
        value={id}
        onChangeText={edit}
      />
      <TextInput
        accessibilityLabel={provider + ' ' + tokenLabel}
        placeholder={tokenLabel}
        secureTextEntry
        autoComplete="off"
        autoCorrect={false}
        autoCapitalize="none"
        editable={!busy}
        value={secret}
        onChangeText={setSecret}
      />
      <Button
        title={busy ? 'Denetleniyor…' : 'Erişimi doğrula'}
        disabled={busy || !id.trim() || !secret.trim()}
        onPress={verify}
      />
      {!!message && <Text>{message}</Text>}
      <Button
        disabled={busy}
        title="Testi kapat"
        onPress={() => {
          clear();
          show(false);
        }}
      />
    </View>
  );
}
