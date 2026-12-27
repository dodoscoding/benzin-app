import Storage from 'expo-sqlite/kv-store';
import { t } from '../i18n';
import { shownPaused } from '../tracking/pause';
import { currentLocationProblem } from '../tracking/tracker';
import { locationWarning } from './widgetContent';

/** The location warning the widget was last sent with, kept for the next launch. */
const WARNING_KEY = 'widgetWarning';

// Keeping the warning is only a convenience, so a store that fails is never in the widget's way.
function keptWarning(): string | undefined {
  try {
    return Storage.getItemSync(WARNING_KEY) ?? undefined;
  } catch (error) {
    console.warn('Widget warning not read', error);
  }
}

export function keepWarning(warning: string | undefined) {
  // The pause is no location warning: kept, it would come back after tracking was switched on.
  if (warning === t('Takip kapalı') || warning === keptWarning()) return;
  try {
    if (warning) Storage.setItemSync(WARNING_KEY, warning);
    else Storage.removeItemSync(WARNING_KEY);
  } catch (error) {
    console.warn('Widget warning not kept', error);
  }
}

/**
 * The warning for the widget now: that the driver switched tracking off, or else a location
 * problem. Right after a launch iOS has not answered about location yet. Until it has, this is the
 * warning the widget was last sent with, so that an update time doesn't take its place for a moment.
 */
export function currentWarning(): string | undefined {
  if (shownPaused()) return t('Takip kapalı');
  const problem = currentLocationProblem();
  return problem === undefined ? keptWarning() : locationWarning(problem);
}
