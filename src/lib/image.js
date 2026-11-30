/**
 * Resize + compress a photo in the browser so phone camera shots (often 5–12 MB)
 * upload fast and stay well under the 5 MB / serverless body limits.
 */
export async function compressImage(file, maxDim = 1600, quality = 0.84) {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.');
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/webp', quality));
    if (!blob || blob.type !== 'image/webp') throw new Error('webp unsupported');
    const base = file.name.replace(/\.[^.]+$/, '') || 'photo';
    return new File([blob], `${base}.webp`, { type: 'image/webp' });
  } catch {
    if (file.size > 5 * 1024 * 1024) throw new Error('That image is too large and could not be compressed.');
    return file; // fall back to the original
  }
}
