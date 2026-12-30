import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from './types';
import { decodeSyncCode, encodeSyncCode } from './syncCode';
import type { ExportBundleV2 } from '../db/store';

describe('syncCode', () => {
  it('round-trips ExportBundleV2 cleanly', async () => {
    const bundle: ExportBundleV2 = {
      version: 2,
      exportedAt: '2026-12-30T10:00:00.000Z',
      settings: { ...DEFAULT_SETTINGS, levels: ['N3', 'N2'] },
      progress: [],
      daily: [{ date: '2026-12-30', newCount: 10, reviewCount: 20, correct: 28, wrong: 2, seconds: 320 }],
      grammar: [],
      exams: [],
    };
    const code = await encodeSyncCode(bundle);
    expect(code.startsWith('KOTOBA1G:') || code.startsWith('KOTOBA1R:')).toBe(true);
    const decoded = await decodeSyncCode(`  ${code.slice(0, 20)}\n${code.slice(20)}  `);
    expect(decoded).toEqual(bundle);
  });

  it('rejects malformed codes', async () => {
    await expect(decodeSyncCode('NOT_A_CODE')).rejects.toThrow();
  });
});
