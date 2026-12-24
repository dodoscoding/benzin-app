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

let sharing = false;

/**
 * Writes the history to a file, hands it to the iOS share sheet and deletes it, however that ends.
 * Does nothing while a sheet is already open. Resolves to 'noCar' when there is nothing to share.
 */
export async function shareExport(withLocations: boolean): Promise<'noCar' | void> {
  if (sharing) return;
  sharing = true;
  try {
    deleteExportFiles();
    const data = exportData(withLocations);
    if (!data) return 'noCar';
    folder().create();
    const file = new File(folder(), FILE_NAME);
    file.write(JSON.stringify(data));
    await Share.share({ url: file.uri });
  } finally {
    sharing = false;
    try {
      deleteExportFiles();
    } catch (e) {
      // The next export removes it. The driver's sharing didn't fail.
      console.error('Export file not deleted', e);
    }
  }
}
