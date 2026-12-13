/**
 * Compresses an uploaded image File using an offscreen HTML5 <canvas>
 * so localStorage remains well below mobile browser quota limits.
 */
export async function compressImageToDataUrl(
  file: File,
  maxDimension = 760,
  initialQuality = 0.72
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const { width, height } = fitDimensions(
    img.naturalWidth || img.width,
    img.naturalHeight || img.height,
    maxDimension
  );

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is not supported in this browser.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let compressed = canvas.toDataURL('image/jpeg', initialQuality);

  // If still large (> ~160KB base64), step down quality once more for localStorage safety
  if (compressed.length > 220_000) {
    compressed = canvas.toDataURL('image/jpeg', 0.52);
  }

  return compressed;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not decode the selected image.'));
    image.src = src;
  });
}

function fitDimensions(
  originalWidth: number,
  originalHeight: number,
  maxDimension: number
): { width: number; height: number } {
  if (originalWidth <= 0 || originalHeight <= 0) {
    return { width: maxDimension, height: maxDimension };
  }
  if (originalWidth <= maxDimension && originalHeight <= maxDimension) {
    return { width: originalWidth, height: originalHeight };
  }
  if (originalWidth >= originalHeight) {
    const ratio = maxDimension / originalWidth;
    return {
      width: maxDimension,
      height: Math.max(1, Math.round(originalHeight * ratio)),
    };
  }
  const ratio = maxDimension / originalHeight;
  return {
    width: Math.max(1, Math.round(originalWidth * ratio)),
    height: maxDimension,
  };
}
