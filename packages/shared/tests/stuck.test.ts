import { describe, expect, it } from 'vitest';
import {
  DAY_IN_MS,
  HOUR_IN_MS,
  STAGES,
  formatStageDuration,
  getDaysInStage,
  isVendorStuck,
} from '../src/index.js';

describe('stuck vendor detection & duration formatting', () => {
  const fixedNow = new Date('2026-12-12T12:00:00.000Z');

  it('does NOT mark a vendor stuck below the 7-day threshold', () => {
    const enteredAt = new Date(fixedNow.getTime() - (7 * DAY_IN_MS - 1));
    expect(isVendorStuck('KYC_DOCS_RECEIVED', enteredAt, fixedNow, 7)).toBe(false);
    expect(getDaysInStage(enteredAt, fixedNow)).toBe(6);
  });

  it('does NOT mark a vendor stuck at EXACTLY 7 days ("more than 7 days")', () => {
    const enteredAt = new Date(fixedNow.getTime() - 7 * DAY_IN_MS);
    expect(isVendorStuck('KYC_DOCS_RECEIVED', enteredAt, fixedNow, 7)).toBe(false);
    expect(getDaysInStage(enteredAt, fixedNow)).toBe(7);
    expect(formatStageDuration(enteredAt, fixedNow)).toBe('7d');
  });

  it('marks non-Active stages stuck at 7 days + 1 millisecond', () => {
    const enteredAt = new Date(fixedNow.getTime() - (7 * DAY_IN_MS + 1));
    for (const stage of STAGES) {
      if (stage === 'ACTIVE') continue;
      expect(isVendorStuck(stage, enteredAt, fixedNow, 7)).toBe(true);
    }
    expect(formatStageDuration(enteredAt, fixedNow)).toBe('> 7d');
  });

  it('NEVER marks an ACTIVE vendor as stuck regardless of elapsed days', () => {
    const enteredFortyDaysAgo = new Date(fixedNow.getTime() - 40 * DAY_IN_MS);
    expect(isVendorStuck('ACTIVE', enteredFortyDaysAgo, fixedNow, 7)).toBe(false);
    expect(getDaysInStage(enteredFortyDaysAgo, fixedNow)).toBe(40);
  });

  it('respects a custom thresholdDays value', () => {
    const enteredFourDaysAgo = new Date(fixedNow.getTime() - 4 * DAY_IN_MS);
    expect(isVendorStuck('CONTRACT_SENT', enteredFourDaysAgo, fixedNow, 3)).toBe(true);
    expect(isVendorStuck('CONTRACT_SENT', enteredFourDaysAgo, fixedNow, 5)).toBe(false);
  });

  it('formats durations clearly across minutes, hours, exact days, and days + hours', () => {
    expect(formatStageDuration(fixedNow, fixedNow)).toBe('Just now');
    expect(formatStageDuration(new Date(fixedNow.getTime() - 6 * HOUR_IN_MS), fixedNow)).toBe('6h');
    expect(
      formatStageDuration(
        new Date(fixedNow.getTime() - (7 * DAY_IN_MS + 3 * HOUR_IN_MS)),
        fixedNow,
      ),
    ).toBe('7d 3h');
  });
});
