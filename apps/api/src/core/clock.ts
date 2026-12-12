export interface Clock {
  now(): Date;
}

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}

export class FixedClock implements Clock {
  private current: Date;

  constructor(initial: Date | string) {
    const parsed = typeof initial === 'string' ? new Date(initial) : new Date(initial.getTime());
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Invalid FixedClock timestamp: ${String(initial)}`);
    }
    this.current = parsed;
  }

  now(): Date {
    return new Date(this.current.getTime());
  }

  advanceByMs(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }

  set(next: Date | string): void {
    const parsed = typeof next === 'string' ? new Date(next) : new Date(next.getTime());
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Invalid FixedClock timestamp: ${String(next)}`);
    }
    this.current = parsed;
  }
}

export function createClock(fixedNowIso?: string): Clock {
  if (fixedNowIso && fixedNowIso.trim().length > 0) {
    return new FixedClock(fixedNowIso.trim());
  }
  return new SystemClock();
}
