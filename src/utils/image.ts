import { VALIDATION_LIMITS } from '../types';

const MAX_DIMENSION = 320;
const INITIAL_QUALITY = 0.72;
const FALLBACK_QUALITY = 0.5;
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8MB raw input cap

/**
 * Compresses a user-selected image file into a lightweight JPEG data URL thumbnail
 * guaranteed to stay under Firestore's blueprint imageUrl limit (120,000 chars).
 */
export async function compressImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Image is too large. Please select a photo under 8 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not read the selected image.'));
      image.src = objectUrl;
    });

    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
    const targetWidth = Math.max(1, Math.round(img.width * scale));
    const targetHeight = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Your browser could not process this image.');
    }

    // Fill white background so transparent PNGs compress cleanly to JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    let dataUrl = canvas.toDataURL('image/jpeg', INITIAL_QUALITY);
    if (dataUrl.length > VALIDATION_LIMITS.ITEM_IMAGE_MAX) {
      dataUrl = canvas.toDataURL('image/jpeg', FALLBACK_QUALITY);
    }
    if (dataUrl.length > VALIDATION_LIMITS.ITEM_IMAGE_MAX) {
      throw new Error('Compressed photo is still too large. Please try a simpler image.');
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
