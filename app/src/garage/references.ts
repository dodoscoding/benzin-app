import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';

// Static paths let Metro bundle each reference.
const images: Record<string, () => number> = {
  'nissan-micra-2008': () => require('./references/nissan-micra-2008.png'),
  'toyota-vitz-2018': () => require('./references/toyota-vitz-2018.png'),
  'honda-fit-2019': () => require('./references/honda-fit-2019.png'),
  'mazda-demio-2017': () => require('./references/mazda-demio-2017.png'),
  // The Demio's photo: the same car under its other name.
  'mazda-2-2021': () => require('./references/mazda-2-2021.png'),
  'toyota-aqua-2018': () => require('./references/toyota-aqua-2018.png'),
  'honda-vezel-2019': () => require('./references/honda-vezel-2019.png'),
  'nissan-march-2019': () => require('./references/nissan-march-2019.png'),
  'toyota-corolla-axio-2018': () => require('./references/toyota-corolla-axio-2018.png'),
  'toyota-corolla-fielder-2018': () => require('./references/toyota-corolla-fielder-2018.png'),
  'toyota-raize-2022': () => require('./references/toyota-raize-2022.png'),
  'toyota-yaris-cross-2022': () => require('./references/toyota-yaris-cross-2022.png'),
  'toyota-passo-2018': () => require('./references/toyota-passo-2018.png'),
  'toyota-harrier-2018': () => require('./references/toyota-harrier-2018.png'),
  'toyota-prius-alpha-2017': () => require('./references/toyota-prius-alpha-2017.png'),
  'toyota-sienta-2018': () => require('./references/toyota-sienta-2018.png'),
  'toyota-noah-2019': () => require('./references/toyota-noah-2019.png'),
  'toyota-voxy-2019': () => require('./references/toyota-voxy-2019.png'),
  'toyota-alphard-2018': () => require('./references/toyota-alphard-2018.png'),
  'mazda-axela-2018': () => require('./references/mazda-axela-2018.png'),
  'nissan-serena-2018': () => require('./references/nissan-serena-2018.png'),
  'nissan-ad-2019': () => require('./references/nissan-ad-2019.png'),
  'honda-freed-2018': () => require('./references/honda-freed-2018.png'),
  'honda-insight-2019': () => require('./references/honda-insight-2019.png'),
  'honda-hr-v-2019': () => require('./references/honda-hr-v-2019.png'),
  'suzuki-hustler-2018': () => require('./references/suzuki-hustler-2018.png'),
  'suzuki-wagon-r-2018': () => require('./references/suzuki-wagon-r-2018.png'),
  'suzuki-spacia-2018': () => require('./references/suzuki-spacia-2018.png'),
  'daihatsu-mira-2016': () => require('./references/daihatsu-mira-2016.png'),
  'mitsubishi-mirage-2019': () => require('./references/mitsubishi-mirage-2019.png'),
  'lexus-ct-2018': () => require('./references/lexus-ct-2018.png'),
  'lexus-nx-2019': () => require('./references/lexus-nx-2019.png'),
  'toyota-camry-2025': () => require('./references/toyota-camry-2025.png'),
  'toyota-corolla-cross-2024': () => require('./references/toyota-corolla-cross-2024.png'),
  'honda-accord-2024': () => require('./references/honda-accord-2024.png'),
  'ford-f-150-2024': () => require('./references/ford-f-150-2024.png'),
  'chevrolet-silverado-1500-2024': () => require('./references/chevrolet-silverado-1500-2024.png'),
  'chevrolet-equinox-2025': () => require('./references/chevrolet-equinox-2025.png'),
  'nissan-rogue-2024': () => require('./references/nissan-rogue-2024.png'),
  'toyota-tacoma-2024': () => require('./references/toyota-tacoma-2024.png'),
  'toyota-highlander-2023': () => require('./references/toyota-highlander-2023.png'),
  'toyota-fortuner-2019': () => require('./references/toyota-fortuner-2019.png'),
  'nissan-sentra-2024': () => require('./references/nissan-sentra-2024.png'),
  'nissan-altima-2024': () => require('./references/nissan-altima-2024.png'),
  'ford-explorer-2024': () => require('./references/ford-explorer-2024.png'),
  'ford-escape-2024': () => require('./references/ford-escape-2024.png'),
  'kia-sorento-2024': () => require('./references/kia-sorento-2024.png'),
  'kia-rio-2019': () => require('./references/kia-rio-2019.png'),
  'kia-ev6-2024': () => require('./references/kia-ev6-2024.png'),
  'hyundai-ioniq-5-2024': () => require('./references/hyundai-ioniq-5-2024.png'),
  'byd-atto-3-2024': () => require('./references/byd-atto-3-2024.png'),
  'byd-seal-2024': () => require('./references/byd-seal-2024.png'),
  'byd-dolphin-2024': () => require('./references/byd-dolphin-2024.png'),
  'byd-song-plus-2024': () => require('./references/byd-song-plus-2024.png'),
  'byd-qin-plus-2024': () => require('./references/byd-qin-plus-2024.png'),
  'byd-seagull-2025': () => require('./references/byd-seagull-2025.png'),
  'volkswagen-id-4-2024': () => require('./references/volkswagen-id-4-2024.png'),
  'lexus-rx-2024': () => require('./references/lexus-rx-2024.png'),
  'subaru-crosstrek-2024': () => require('./references/subaru-crosstrek-2024.png'),
  'ram-1500-2024': () => require('./references/ram-1500-2024.png'),
  'toyota-4runner-2024': () => require('./references/toyota-4runner-2024.png'),
  'jeep-grand-cherokee-2024': () => require('./references/jeep-grand-cherokee-2024.png'),
};

/** The PNG of a bundled photo as base64. */
export async function bundledPhoto(id: string): Promise<string> {
  const image = images[id];
  if (!image) throw Error('Unknown bundled image');
  const { localUri } = await Asset.fromModule(image()).downloadAsync();
  if (!localUri) throw Error('Missing bundled image');
  return new File(localUri).base64();
}
