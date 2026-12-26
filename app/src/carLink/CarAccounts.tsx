import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { cars, fleet } from '../db/fleet';
import { t, type Text as Words } from '../i18n';
import { rememberedAdapter } from '../liveFuel/store';
import { useColors } from '../screens/colors';
import { Back, Row, s } from '../screens/rows';
import { readSensors } from '../tyreSensors/store';
import { hasAccount } from './accounts';
import { AccountSection } from './AccountSection';
import { BRANDS, type Api, type Brand } from './brands';
import { CarPage } from './CarPage';
import { garageBrands } from './garageBrands';

const NEEDS: Record<Api, Words> = {
  bmw: 'Client ID',
  ford: 'Client ID',
  genesis: 'Client ID',
  hyundai: 'Client ID',
  jlr: 'Client ID',
  kia: 'Client ID',
  skoda: 'API anahtarı',
  volvo: 'API anahtarı',
  none: 'Henüz yok|hesap',
};

type Open = { carId: number; carName: string; brand?: Brand };

/**
 * A place of its own for each car in the garage, under its own maker's name, also where makers
 * share a service. With `all`, every maker, for the developer: those save to the active car.
 */
export function CarAccounts({ all = false, back }: { all?: boolean; back: () => void }) {
  const c = useColors();
  const [open, setOpen] = useState<Open>();
  const title = all ? t('Tüm markalar') : t('Yakıt ve lastik verisi');
  const detail = { color: c.muted, fontSize: 15, lineHeight: 21 };
  const header = (text: string) => (
    <Text accessibilityRole="header" style={[s.title, { color: c.text }]}>
      {text}
    </Text>
  );

  const close = () => setOpen(undefined);
  if (open && !all) return <CarPage {...open} back={close} />;
  if (open) {
    const { brand, carId, carName } = open;
    return (
      <ScrollView
        key="maker"
        style={{ backgroundColor: c.bg }}
        contentContainerStyle={s.page}
        automaticallyAdjustKeyboardInsets
        onAccessibilityEscape={close}
      >
        <Back label={title} onPress={close} />
        {header(brand?.name ?? carName)}
        {brand && <Text style={detail}>{carName}</Text>}
        {brand && brand.api !== 'none' ? (
          <AccountSection api={brand.api} maker={brand.name} carId={carId} any={false} />
        ) : (
          <View style={{ backgroundColor: c.panel, borderRadius: 18, padding: 16 }}>
            <Text style={detail}>{brand?.note && t(brand.note)}</Text>
          </View>
        )}
      </ScrollView>
    );
  }

  const active = cars().find(({ id }) => id === fleet().active);
  return (
    <ScrollView
      key="list"
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={s.page}
      onAccessibilityEscape={back}
    >
      <Back label={t('Ayarlar')} onPress={back} />
      {header(title)}
      <Text style={detail}>
        {all
          ? t('Değerler aktif araca ({car}) kaydedilir.', { car: active?.name ?? t('yok') })
          : t('Yakıtını ve lastik basıncını görmek için aracını seç.')}
      </Text>
      {all ? (
        <View style={[s.group, { backgroundColor: c.panel }]}>
          {active &&
            [...BRANDS]
              .sort((a, b) => a.name.localeCompare(b.name, 'tr'))
              .map((brand, i) => (
                <Row
                  key={brand.name}
                  first={i === 0}
                  label={brand.name}
                  value={t(NEEDS[brand.api])}
                  onPress={() => setOpen({ brand, carId: active.id, carName: active.name })}
                />
              ))}
        </View>
      ) : (
        garageBrands().map(({ id, name, brand }) => (
          <View key={id} style={[s.group, { backgroundColor: c.panel }]}>
            <Row
              first
              label={brand?.name ?? name}
              detail={brand && name}
              value={
                hasAccount(id) || rememberedAdapter()?.carId === id || readSensors(id)
                  ? t('Bağlı')
                  : undefined
              }
              onPress={() => setOpen({ brand, carId: id, carName: name })}
            />
          </View>
        ))
      )}
    </ScrollView>
  );
}
