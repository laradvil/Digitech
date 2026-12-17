import jsQR from 'jsqr';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { decodeQrisImage } from './qris-image-decoder';

vi.mock('jsqr', () => ({ default: vi.fn() }));

describe('decodeQrisImage', () => {
  const createBitmap = vi.fn();
  const closeBitmap = vi.fn();
  const drawImage = vi.fn();
  const getImageData = vi.fn(() => ({
    data: new Uint8ClampedArray(4),
  }));
  const context = { drawImage, getImageData };
  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => context),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(jsQR).mockReturnValue(null);
    createBitmap.mockResolvedValue({
      width: 3000,
      height: 1000,
      close: closeBitmap,
    });
    vi.stubGlobal('createImageBitmap', createBitmap);
    vi.spyOn(document, 'createElement').mockReturnValue(canvas);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('rejects unsupported, empty, and oversized files before decoding', async () => {
    await expect(
      decodeQrisImage(new File(['x'], 'qr.gif', { type: 'image/gif' })),
    ).rejects.toThrow('Choose a JPG, PNG, or WebP');
    await expect(
      decodeQrisImage(new File([], 'empty.png', { type: 'image/png' })),
    ).rejects.toThrow('smaller than 10 MB');
    await expect(
      decodeQrisImage(
        new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'large.png', {
          type: 'image/png',
        }),
      ),
    ).rejects.toThrow('smaller than 10 MB');

    expect(createBitmap).not.toHaveBeenCalled();
  });

  it('scales large images for decoding and releases the bitmap', async () => {
    vi.mocked(jsQR).mockReturnValue({ data: 'decoded payload' } as ReturnType<
      typeof jsQR
    >);

    await expect(
      decodeQrisImage(new File(['image'], 'qr.png', { type: 'image/png' })),
    ).resolves.toBe('decoded payload');

    expect(canvas.width).toBe(2048);
    expect(canvas.height).toBe(683);
    expect(drawImage).toHaveBeenCalledWith(
      expect.objectContaining({ width: 3000, height: 1000 }),
      0,
      0,
      2048,
      683,
    );
    expect(closeBitmap).toHaveBeenCalledOnce();
  });

  it('rejects undecodable images and still releases the bitmap', async () => {
    await expect(
      decodeQrisImage(new File(['image'], 'qr.png', { type: 'image/png' })),
    ).rejects.toThrow('No readable QR code');

    expect(closeBitmap).toHaveBeenCalledOnce();
  });
});
