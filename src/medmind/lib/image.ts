/** Shrinks a picture on the device before upload so it uses very little free storage. Returns a JPEG. */
export async function shrinkImage(file: File, maxSide = 1280, quality = 0.85): Promise<Blob> {
  if (file.size > 20 * 1024 * 1024) throw new Error('That image is too large. Choose one under 20 MB.');
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('That image could not be read. Use a JPEG or PNG.'); });
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(bmp, 0, 0, w, h);
  return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('That image could not be processed.'))), 'image/jpeg', quality));
}
