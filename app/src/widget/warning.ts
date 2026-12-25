import Storage from 'expo-sqlite/kv-store';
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
  if (warning === keptWarning()) return;
  try {
    if (warning) Storage.setItemSync(WARNING_KEY, warning);
    else Storage.removeItemSync(WARNING_KEY);
  } catch (error) {
    console.warn('Widget warning not kept', error);
  }
}

/**
 * The location warning for the widget now. Right after a launch iOS has not answered about location
 * yet. Until it has, this is the warning the widget was last sent with, so that an update time
 * doesn't take its place for a moment.
 */
export function currentWarning(): string | undefined {
  const problem = currentLocationProblem();
  return problem === undefined ? keptWarning() : locationWarning(problem);
}
