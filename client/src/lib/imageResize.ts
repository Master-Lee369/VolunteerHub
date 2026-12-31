const ALLOWED_RASTER_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const MAX_SOURCE_BYTES = 12 * 1024 * 1024; // 12 MB upload guard before client-side compression

export const COVER_IMAGE_MAX_BYTES = 295 * 1024; // safely under server 300 KB UTF-8 limit
export const ORG_LOGO_MAX_BYTES = 195 * 1024; // safely under server 200 KB UTF-8 limit

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read this image file.'));
    img.src = src;
  });
}

function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength;
}

export interface ResizeImageOptions {
  /** Maximum width/height in pixels for the resized output. */
  maxDimension: number;
  /** Maximum allowed UTF-8 byte length of the resulting data URL string. */
  maxBytes: number;
  /** If true, center-crops the image to a 1:1 square (ideal for covers & logos). */
  cropSquare?: boolean;
  /** Friendly label used in validation errors. */
  label?: string;
}

/**
 * Resizes and compresses a raster image file client-side via <canvas>, returning
 * a base64 JPEG/WebP data URL whose total UTF-8 byte length is strictly <= maxBytes.
 * Matches server validator requirements (PNG/JPEG/WebP/GIF data URL only).
 */
export async function resizeImageToDataUrl(
  file: File,
  options: ResizeImageOptions,
): Promise<string> {
  const {maxDimension, maxBytes, cropSquare = true, label = 'Image'} = options;

  if (!ALLOWED_RASTER_TYPES.has(file.type)) {
    throw new Error(`${label} must be a JPEG, PNG, WebP, or GIF image.`);
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error(`${label} must be smaller than 12 MB before compression.`);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const naturalWidth = img.naturalWidth || img.width;
    const naturalHeight = img.naturalHeight || img.height;
    if (!naturalWidth || !naturalHeight) {
      throw new Error('Could not determine image dimensions.');
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processing is not supported in this browser.');
    }

    // Try progressively smaller dimensions and lower compression quality until under maxBytes
    const dimensionCandidates = Array.from(
      new Set([
        maxDimension,
        Math.round(maxDimension * 0.8),
        Math.round(maxDimension * 0.6),
        Math.round(maxDimension * 0.45),
        256,
      ]),
    ).filter((d) => d > 0);

    const qualities = [0.86, 0.74, 0.62, 0.5, 0.38, 0.28];

    for (const dim of dimensionCandidates) {
      let sx = 0;
      let sy = 0;
      let sw = naturalWidth;
      let sh = naturalHeight;
      let targetW = dim;
      let targetH = dim;

      if (cropSquare) {
        const side = Math.min(naturalWidth, naturalHeight);
        sx = Math.max(0, (naturalWidth - side) / 2);
        sy = Math.max(0, (naturalHeight - side) / 2);
        sw = side;
        sh = side;
        targetW = Math.min(dim, side);
        targetH = targetW;
      } else {
        const scale = Math.min(1, dim / Math.max(naturalWidth, naturalHeight));
        targetW = Math.max(1, Math.round(naturalWidth * scale));
        targetH = Math.max(1, Math.round(naturalHeight * scale));
      }

      canvas.width = targetW;
      canvas.height = targetH;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

      for (const mime of ['image/jpeg', 'image/webp'] as const) {
        for (const quality of qualities) {
          const dataUrl = canvas.toDataURL(mime, quality);
          if (
            dataUrl.startsWith(`data:${mime};base64,`) &&
            getUtf8ByteLength(dataUrl) <= maxBytes
          ) {
            return dataUrl;
          }
        }
      }
    }

    const kbLimit = Math.round(maxBytes / 1024);
    throw new Error(
      `Could not compress this ${label.toLowerCase()} under ${kbLimit} KB. Please try a smaller photo.`,
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatDataUrlSizeKb(value: string): string {
  if (!value.startsWith('data:')) return '';
  const kb = getUtf8ByteLength(value) / 1024;
  return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
}
