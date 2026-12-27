import { useEffect, type RefObject } from 'react';
import { fleet } from '../db/fleet';
import { retryButton, type Save } from './retry';

type Latest<What> = RefObject<((what: What) => ReturnType<Save>) | undefined>;

/** Keeps a form's save as it is now in the ref, and takes it out when the form is gone. */
export function useRetry<What = void>(latestRef: Latest<What>, save: (what: What) => ReturnType<Save>) {
  useEffect(() => {
    latestRef.current = save;
    return () => {
      latestRef.current = undefined;
    };
  });
}

/** The error popup's button. `what` names what failed, where one component holds several forms. */
export const retry = <What = void>(latestRef: Latest<What>, what?: What) =>
  retryButton(
    () => {
      const save = latestRef.current;
      return save && (() => save(what as What));
    },
    () => fleet().active,
  );
