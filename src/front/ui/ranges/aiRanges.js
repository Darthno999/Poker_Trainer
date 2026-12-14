/**
 * aiRanges.js — The AI's preflop ranges for the range chart, loaded once
 *
 * The server computes the three ranges and equities for Explorer. Offline
 * builds bundle the same data with the app.
 *
 *   loadAiRanges()  → Promise, resolves once loaded (or failed)
 *   aiRangesNow()   → { ranges, equity } · undefined while loading · null if unavailable
 */

import { aiApi } from '../../net/aiApi.js';
import { offlineMode } from '../../net/backend.js';

let loading = null;
let data;

async function readRanges() {
  if (offlineMode) {
    const response = await fetch('/ai/preflop.json');
    return response.ok ? response.json() : null;
  }
  const res = await aiApi.preflop();
  return res.ok ? res.data : null;
}

/** @returns {Promise<void>} */
export function loadAiRanges() {
  if (!loading) {
    data = undefined;
    loading = readRanges().catch(() => null).then((result) => {
      data = result;
      if (!data) loading = null; // a later opening tries again
    });
  }
  return loading;
}

/** @returns {{ ranges: object, equity: Record<string, number> } | null | undefined} */
export function aiRangesNow() {
  return data;
}
