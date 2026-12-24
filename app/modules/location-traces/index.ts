import { requireNativeModule } from 'expo';

/**
 * Removes what stays after the location library has deleted its positions: their text in the freed
 * pages of its own databases, and the positions and distance driven in its settings. Rejects if something may be
 * left. The library goes on working. iOS only.
 */
export async function removeLocationTraces(): Promise<void> {
  // Looked up on the call, so that a build without the module only fails to delete.
  await requireNativeModule<{ remove(): Promise<void> }>('LocationTraces').remove();
}
