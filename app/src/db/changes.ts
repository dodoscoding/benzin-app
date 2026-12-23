const listeners = new Set<() => void>();

/** Calls the listener after every change to the stored history. Returns a function that stops this. */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** A listener that fails is only logged, so that it can never stop the tracker from recording. */
export function changed(): void {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch (error) {
      console.error('History listener failed', error);
    }
  });
}
