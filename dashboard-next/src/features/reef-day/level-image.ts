import { MAGMA_LUT } from '@/features/instrument';

/**
 * Loads one of the builder's greyscale level images (0 = -120 dB, 255 = -50 dB) and paints it with the
 * instrument's magma table, so every picture shares the spectrograms' one colour scale.
 */
export async function loadLevelImage(src: string): Promise<HTMLCanvasElement> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('This browser cannot draw the picture.');
  ctx.drawImage(img, 0, 0);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = image.data;
  for (let i = 0; i < px.length; i += 4) {
    const level = px[i]! * 4;
    px[i] = MAGMA_LUT[level]!;
    px[i + 1] = MAGMA_LUT[level + 1]!;
    px[i + 2] = MAGMA_LUT[level + 2]!;
    px[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
