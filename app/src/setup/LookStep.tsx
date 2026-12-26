import { useState } from 'react';
import { Text, View } from 'react-native';
import type { BodyType } from '../db/rules';
import { ColourPicker } from '../garage/ColourPicker';
import { ColourRow } from '../garage/ColourRow';
import { useColors } from '../screens/colors';
import type { Picture } from './carFinder';
import { CarPicture } from './Stage';
import { BodyTypes, Card, Link } from './ui';
import { t } from '../i18n';

/** The colour of the photo, or the body type that is drawn. */
export function LookStep({
  name,
  year,
  picture,
  older,
  color,
  bodyType,
  photo,
  drawn,
  onColour,
  onOlder,
  onBody,
}: {
  name: string;
  year: number;
  picture: Picture;
  /** The driver took the photo of another time. */
  older: boolean;
  color: string;
  bodyType: BodyType;
  /** The photo that is shown, if any. */
  photo?: string;
  /** The car is drawn, also when its photo can't be loaded. */
  drawn: boolean;
  onColour: (color: string) => void;
  onOlder: (use: boolean) => void;
  onBody: (bodyType: BodyType) => void;
}) {
  const c = useColors();
  const [picking, setPicking] = useState(false);
  const offered = picture.older;
  return (
    <View style={{ gap: 14 }}>
      {photo && <ColourRow color={color} onChange={onColour} onOther={() => setPicking(true)} />}
      {photo && drawn && (
        <Text style={{ color: c.muted, textAlign: 'center' }}>
          {t('Fotoğraf şu an yüklenemedi. Yüklenince aracın bu renkte görünecek.')}
        </Text>
      )}
      {offered && (
        <Card>
          <View>
            <Text style={{ color: c.text }}>
              {older
                ? t('Fotoğraf {year} modeline ait.', { year: offered.year })
                : t('{year} modelinin fotoğrafı yok.', { year })}
            </Text>
            <Link
              label={
                older
                  ? t('Çizime dön')
                  : t('{year} modelinin fotoğrafını kullan', { year: offered.year })
              }
              onPress={() => onOlder(!older)}
            />
          </View>
        </Card>
      )}
      {drawn && (
        <>
          <Text style={{ color: c.muted }}>{t('Kasa tipi')}</Text>
          <BodyTypes chosen={bodyType} onChange={onBody} />
        </>
      )}
      {picking && photo && (
        <ColourPicker
          color={color}
          car={(painted) => (
            <CarPicture
              finish={{ id: photo, color: painted }}
              bodyType={bodyType}
              name={name}
              height={230}
            />
          )}
          onCancel={() => setPicking(false)}
          onDone={(chosen) => {
            onColour(chosen);
            setPicking(false);
          }}
        />
      )}
    </View>
  );
}
