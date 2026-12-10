import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyText } from './clipboard';

afterEach(() => vi.unstubAllGlobals());

describe('copyText', () => {
  it('클립보드에 쓰면 true', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    expect(await copyText('K7M2QX')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('K7M2QX');
  });

  it('거부되거나 클립보드가 없으면 false(던지지 않는다)', async () => {
    vi.stubGlobal('navigator', {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error('no')) },
    });
    expect(await copyText('x')).toBe(false);

    vi.stubGlobal('navigator', {});
    expect(await copyText('x')).toBe(false);
  });
});
