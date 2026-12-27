import { useState } from 'react';
import { fleet } from '../db/fleet';
import { retrySlot } from './retry';

/** A form's slot for "Tekrar dene". The form keeps its save in it after every draw. */
export function useRetry<What = void>() {
  const [slot] = useState(() => retrySlot<What>(() => fleet().active));
  return slot;
}
