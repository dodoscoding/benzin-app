import type { TripRecorder } from './recorder';

/** The sound system of the car being driven is connected, that of another car, or neither. */
export type Connection = 'same' | 'other' | 'none';

/** Starting the engine can interrupt the connection for a moment. */
const AWAY_MS = 2 * 60_000;
/** A car that stays connected in the garage must not keep the phone awake for the whole night. */
const LONGEST_STOP_MS = 3 * 60 * 60_000;

/**
 * Keeps a trip going through a stop for as long as the phone stays connected to the car, and ends it
 * once the phone has left. Meanwhile iOS must not suspend the app, or it would hear of neither.
 */
export class CarStay {
  private awake = false;
  private seenAt = 0;
  private awaySince: number | undefined;
  private waitingSince: number | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly recorder: TripRecorder,
    private readonly connection: () => Connection,
    private readonly keepAwake: (on: boolean) => void,
  ) {}

  /**
   * Call when anything may have changed. `heard` when the app was running at that time, as with the
   * report of a lost connection. A new position can come after iOS had suspended the app: then a
   * connection that is gone was lost at a time nobody knows.
   */
  check(heard = false): void {
    const now = Date.now();
    const connection = this.connection();
    if (connection === 'same') {
      this.seenAt = now;
      this.awaySince = undefined;
    } else if (heard) this.awaySince ??= now;
    if (!this.recorder.waiting) this.waitingSince = undefined;
    else {
      this.waitingSince ??= now;
      const away = connection !== 'same' && now - (this.awaySince ?? this.seenAt) >= AWAY_MS;
      const tooLong = now - this.waitingSince >= LONGEST_STOP_MS;
      if (away || tooLong || connection === 'other') this.recorder.close();
      else if (connection === 'none' && !this.timer)
        this.timer = setTimeout(() => {
          this.timer = undefined;
          this.check(true);
        }, AWAY_MS);
    }
    const awake = this.recorder.waiting || (this.recorder.recording && connection === 'same');
    if (awake === this.awake) return;
    this.awake = awake;
    this.keepAwake(awake);
  }
}
