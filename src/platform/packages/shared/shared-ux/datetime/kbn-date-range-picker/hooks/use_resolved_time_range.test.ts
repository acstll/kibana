/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the "Elastic License
 * 2.0", the "GNU Affero General Public License v3.0 only", and the "Server Side
 * Public License v 1"; you may not use this file except in compliance with, at
 * your election, the "Elastic License 2.0", the "GNU Affero General Public
 * License v3.0 only", or the "Server Side Public License, v 1".
 */

import { renderHook } from '@testing-library/react';

import type { TimeRangeTransformOptions } from '../types';
import { useResolvedTimeRange } from './use_resolved_time_range';

describe('useResolvedTimeRange', () => {
  const initialNow = new Date('2026-06-04T12:00:00.000Z');
  const laterNow = new Date('2026-06-04T12:05:00.000Z');
  const transformOptions: TimeRangeTransformOptions = { roundRelativeTime: false };

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(initialNow);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  interface HookProps {
    text: string;
    resolveKey: string;
    options?: TimeRangeTransformOptions;
    now?: number;
  }

  const renderResolvedTimeRange = (initialProps: HookProps) =>
    renderHook(
      ({ text, resolveKey, options = transformOptions, now }: HookProps) =>
        useResolvedTimeRange(text, options, resolveKey, now),
      { initialProps }
    );

  it('keeps the same resolution while the inputs are unchanged', () => {
    const { result, rerender } = renderResolvedTimeRange({
      text: 'last 15 minutes',
      resolveKey: 'a',
    });
    const initial = result.current.timeRange;

    jest.setSystemTime(laterNow);
    rerender({ text: 'last 15 minutes', resolveKey: 'a' });

    expect(result.current.timeRange).toBe(initial);
    expect(result.current.timeRange.endDate).toEqual(initialNow);
  });

  it('re-resolves relative bounds when the resolve key changes and keeps the new resolution', () => {
    const { result, rerender } = renderResolvedTimeRange({
      text: 'last 15 minutes',
      resolveKey: 'a',
    });
    expect(result.current.timeRange.endDate).toEqual(initialNow);

    jest.setSystemTime(laterNow);
    rerender({ text: 'last 15 minutes', resolveKey: 'b' });

    expect(result.current.timeRange.endDate).toEqual(laterNow);
    expect(result.current.timeRange.startDate).toEqual(new Date('2026-06-04T11:50:00.000Z'));

    // The resolution is stored: a later render with the same key does not hit the clock again.
    const resolved = result.current.timeRange;
    jest.setSystemTime(new Date('2026-06-04T12:10:00.000Z'));
    rerender({ text: 'last 15 minutes', resolveKey: 'b' });

    expect(result.current.timeRange).toBe(resolved);
    expect(result.current.timeRange.endDate).toEqual(laterNow);
  });

  it('re-resolves against the current time when the text changes', () => {
    const { result, rerender } = renderResolvedTimeRange({
      text: 'last 15 minutes',
      resolveKey: 'a',
    });
    expect(result.current.timeRange.endDate).toEqual(initialNow);

    jest.setSystemTime(laterNow);
    rerender({ text: 'last 30 minutes', resolveKey: 'a' });

    expect(result.current.timeRange.endDate).toEqual(laterNow);
    expect(result.current.timeRange.startDate).toEqual(new Date('2026-06-04T11:35:00.000Z'));
  });

  it('re-resolves when the transform options change', () => {
    const { result, rerender } = renderResolvedTimeRange({
      text: 'last 15 minutes',
      resolveKey: 'a',
    });
    expect(result.current.timeRange.start).toBe('now-15m');

    jest.setSystemTime(laterNow);
    rerender({ text: 'last 15 minutes', resolveKey: 'a', options: { roundRelativeTime: true } });

    expect(result.current.timeRange.start).toBe('now-15m/s');
    expect(result.current.timeRange.endDate).toEqual(laterNow);
  });

  describe('with `now`', () => {
    const options: TimeRangeTransformOptions = { minDate: 'now-15m', maxDate: 'now' };
    const props = { text: 'last 15 minutes', resolveKey: 'a', options };

    it('resolves the range and its limits against it instead of the clock', () => {
      jest.setSystemTime(laterNow);
      const { result } = renderResolvedTimeRange({ ...props, now: initialNow.getTime() });

      expect(result.current.timeRange.endDate).toEqual(initialNow);
      expect(result.current.timeRange.isInvalid).toBe(false);
      expect(result.current.dateLimits).toEqual({
        minDate: new Date('2026-06-04T11:45:00.000Z'),
        maxDate: initialNow,
      });
    });

    it('re-resolves against the clock once it is cleared', () => {
      jest.setSystemTime(laterNow);
      const { result, rerender } = renderResolvedTimeRange({ ...props, now: initialNow.getTime() });

      rerender(props);

      expect(result.current.timeRange.endDate).toEqual(laterNow);
      expect(result.current.dateLimits.maxDate).toEqual(laterNow);
    });

    it('re-resolves when it changes', () => {
      const { result, rerender } = renderResolvedTimeRange({ ...props, now: initialNow.getTime() });

      rerender({ ...props, now: laterNow.getTime() });

      expect(result.current.timeRange.endDate).toEqual(laterNow);
    });
  });
});
