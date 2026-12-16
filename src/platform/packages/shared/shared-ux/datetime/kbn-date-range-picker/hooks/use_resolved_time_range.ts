/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the "Elastic License
 * 2.0", the "GNU Affero General Public License v3.0 only", and the "Server Side
 * Public License v 1"; you may not use this file except in compliance with, at
 * your election, the "Elastic License 2.0", the "GNU Affero General Public
 * License v3.0 only", or the "Server Side Public License, v 1".
 */

import { useState } from 'react';

import { resolveDateLimits, textToTimeRange } from '../parse';
import type { ResolvedDateLimits, TimeRange, TimeRangeTransformOptions } from '../types';

interface Resolution {
  text: string;
  transformOptions: TimeRangeTransformOptions;
  resolveKey: string;
  now?: number;
  timeRange: TimeRange;
  dateLimits: ResolvedDateLimits;
}

const resolve = (
  text: string,
  transformOptions: TimeRangeTransformOptions,
  resolveKey: string,
  now?: number
): Resolution => {
  // One time for both, so a bound that sits on a limit equals it exactly
  const forceNow = new Date(now ?? Date.now());
  return {
    text,
    transformOptions,
    resolveKey,
    now,
    timeRange: textToTimeRange(text, transformOptions, forceNow),
    dateLimits: resolveDateLimits(transformOptions, forceNow),
  };
};

/**
 * Parses `text` into a `TimeRange` and resolves the `minDate` / `maxDate` limits from
 * `transformOptions`, re-resolving both whenever `text`, `transformOptions`, `resolveKey`
 * or `now` change.
 *
 * Relative bounds (e.g. `now-15m`) and limits (e.g. `now-3d`) resolve against the clock, so
 * they go stale over time. `resolveKey` lets the caller force a re-resolution (e.g. after a
 * refresh). Because resolving is impure (reads the clock), the last resolution is kept in
 * state and replaced during render when any input changes — React's adjust-state-while-
 * rendering pattern — rather than caching an impure result in `useMemo`.
 *
 * Pass `now` (epoch milliseconds) to resolve against that time instead of the clock.
 */
export function useResolvedTimeRange(
  text: string,
  transformOptions: TimeRangeTransformOptions,
  resolveKey: string,
  now?: number
): Pick<Resolution, 'timeRange' | 'dateLimits'> {
  const [resolution, setResolution] = useState(() =>
    resolve(text, transformOptions, resolveKey, now)
  );

  if (
    resolution.text !== text ||
    resolution.transformOptions !== transformOptions ||
    resolution.resolveKey !== resolveKey ||
    resolution.now !== now
  ) {
    const nextResolution = resolve(text, transformOptions, resolveKey, now);
    setResolution(nextResolution);
    return nextResolution;
  }

  return resolution;
}
