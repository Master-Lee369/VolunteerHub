const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SOURCE_BYTES = 10 * 1024 * 1024; // 10 MB upload guard before resizing
export const MAX_AVATAR_BYTES = 200 * 1024; // 200 KB encoded payload limit
const TARGET_SIZE = 256;

function estimateBase64Bytes(dataUrl: string): number {
  const commaIndex = dataUrl.indexOf(',');
  if (commaIndex === -1) return dataUrl.length;
  const base64 = dataUrl.slice(commaIndex + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read this image file.'));
    img.src = src;
  });
}

/**
 * Resizes and center-crops an uploaded image to a 256x256 square base64 data URL,
 * stepping down JPEG/WebP quality until the decoded size is <= 200 KB.
 */
export async function resizeImageToAvatarDataUrl(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Please choose a JPEG, PNG, or WebP image.');
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('Please choose an image smaller than 10 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const canvas = document.createElement('canvas');
    canvas.width = TARGET_SIZE;
    canvas.height = TARGET_SIZE;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not process image in this browser.');
    }

    // Center-crop to square so avatars stay crisp without distortion
    const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = Math.max(0, ((img.naturalWidth || img.width) - side) / 2);
    const sy = Math.max(0, ((img.naturalHeight || img.height) - side) / 2);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, TARGET_SIZE, TARGET_SIZE);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, TARGET_SIZE, TARGET_SIZE);

    const qualities = [0.85, 0.72, 0.6, 0.48, 0.36];
    for (const mime of ['image/webp', 'image/jpeg'] as const) {
      for (const quality of qualities) {
        const candidate = canvas.toDataURL(mime, quality);
        if (
          candidate.startsWith(`data:${mime};base64,`) &&
          estimateBase64Bytes(candidate) <= MAX_AVATAR_BYTES
        ) {
          return candidate;
        }
      }
    }

    throw new Error('Could not compress this image under 200 KB. Please try another photo.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
