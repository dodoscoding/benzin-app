import { Share } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { exportData } from './exportData';

/** No personal data in the name: the other side sees it. */
const FILE_NAME = 'fuellog-verileri.json';

/** The only place export files are written to, so that deleting this folder leaves none. */
const folder = () => new Directory(Paths.cache, 'export');

/** Also removes what an earlier crash left behind. */
export function deleteExportFiles(): void {
  const dir = folder();
  if (dir.exists) dir.delete();
}

/** For a launch: the app may have been killed while the share sheet was open. */
export function deleteLeftoverExports(): void {
  try {
    deleteExportFiles();
  } catch (error) {
    // The next launch or export tries again.
    console.error('Export file not deleted', error);
  }
}

/** Two taps this close together open one sheet. */
const DOUBLE_TAP_MS = 1000;
/**
 * When the share that is under way began. Not a flag: React Native never answers when an activity is
 * cancelled inside the sheet, and that share must not block every later one.
 */
let sharingSince: number | undefined;

/** Shares the whole history. */
export const shareExport = (withLocations: boolean) =>
  shareFile(FILE_NAME, () => exportData(withLocations));

/**
 * Writes the data to a file, hands it to the iOS share sheet and deletes it, however that ends.
 * Does nothing right after another call whose sheet is still opening. Resolves to 'noCar' when there
 * is nothing to share.
 */
export async function shareFile(name: string, read: () => object | null): Promise<'noCar' | void> {
  const now = Date.now();
  if (sharingSince !== undefined && Math.abs(now - sharingSince) < DOUBLE_TAP_MS) return;
  sharingSince = now;
  try {
    deleteExportFiles();
    const data = read();
    if (!data) return 'noCar';
    folder().create();
    const file = new File(folder(), name);
    file.write(JSON.stringify(data));
    await Share.share({ url: file.uri });
  } finally {
    // An older share that answers late leaves the newer one's file alone.
    if (sharingSince === now) {
      sharingSince = undefined;
      deleteLeftoverExports(); // the driver's sharing didn't fail
    }
  }
}
