import { Asset } from 'expo-asset';
import { Directory, File } from 'expo-file-system';
import { widgetsDirectory } from 'expo-widgets';
import type { BodyType } from '../db/rules';

/** Made by scripts/widget-cars.mjs from the main screen's pictures. */
const pictures = {
  sedan: {
    emptyDark: require('./cars/sedan-empty-dark.png'),
    emptyLight: require('./cars/sedan-empty-light.png'),
    fullDark: require('./cars/sedan-full-dark.png'),
    fullLight: require('./cars/sedan-full-light.png'),
    low: require('./cars/sedan-low.png'),
  },
  hatchback: {
    emptyDark: require('./cars/hatchback-empty-dark.png'),
    emptyLight: require('./cars/hatchback-empty-light.png'),
    fullDark: require('./cars/hatchback-full-dark.png'),
    fullLight: require('./cars/hatchback-full-light.png'),
    low: require('./cars/hatchback-low.png'),
  },
  suv: {
    emptyDark: require('./cars/suv-empty-dark.png'),
    emptyLight: require('./cars/suv-empty-light.png'),
    fullDark: require('./cars/suv-full-dark.png'),
    fullLight: require('./cars/suv-full-light.png'),
    low: require('./cars/suv-low.png'),
  },
};

export type CarImages = Record<keyof (typeof pictures)['sedan'], string> & {
  /** Height divided by width. */
  aspect: number;
};

/** Copies a body type's car images to the folder the widget can read, and returns where they are. */
export async function copyCarImages(body: BodyType): Promise<CarImages> {
  const copied: Record<string, string> = {};
  let aspect = 0;
  for (const [look, module] of Object.entries(pictures[body])) {
    const asset = await Asset.fromModule(module).downloadAsync();
    // Named by its content, so that a picture changed by a new app version gets a new file. The
    // old one stays, as the widget may still point at it.
    const file = new File(widgetsDirectory, `car-${asset.hash}.png`);
    if (!file.exists) new File(asset.localUri!).copySync(file);
    copied[look] = file.uri;
    aspect = asset.height! / asset.width!;
  }
  return { ...(copied as Omit<CarImages, 'aspect'>), aspect };
}

/** Removes the copies. They show only the body type, but that is part of the driver's car. */
export function deleteCarImages(): void {
  const folder = new Directory(widgetsDirectory);
  if (!folder.exists) return;
  for (const file of folder.list()) {
    if (file instanceof File && /^car-.*\.png$/.test(file.name)) file.delete();
  }
}
