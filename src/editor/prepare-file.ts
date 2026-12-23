import { MAX_UPLOAD_BYTES, MAX_UPLOAD_TEXT, uploadPath } from '@/content/uploads';

export interface PreparedFile {
  path: string;
  file: Blob;
}

const LONGEST_SIDE = 1600;
/** Phone photos are often larger than the upload limit. They shrink a lot below it. */
const LARGEST_ORIGINAL = 40 * 1024 * 1024;

/**
 * Shrinks an image and saves it again. Saving again also drops hidden data such as where a photo was taken.
 * A share image is cut to an exact size and saved as JPEG, which every social site can read.
 */
export async function prepareImage(original: File, exact?: { width: number; height: number }) {
  if (original.size > LARGEST_ORIGINAL)
    throw new Error('This image is larger than 40 MB. Choose a smaller one.');
  const image = await createImageBitmap(original).catch(() => {
    throw new Error('This file cannot be read as an image. Try a PNG, JPEG or WebP.');
  });
  const scale = exact
    ? Math.max(exact.width / image.width, exact.height / image.height)
    : Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height));
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = exact?.width ?? width;
  canvas.height = exact?.height ?? height;
  const context = canvas.getContext('2d')!;
  const save = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.86));
  const draw = () =>
    context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);

  draw();
  let file = exact ? null : await save('image/webp');
  if (file?.type !== 'image/webp') {
    // Safari cannot save WebP, and JPEG has no transparency, so clear areas become white.
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    file = await save('image/jpeg');
  }
  image.close();
  if (!file) throw new Error('This image could not be prepared. Try a different one.');
  return prepared(original.name, file.type === 'image/webp' ? 'webp' : 'jpg', file);
}

export async function preparePdf(original: File) {
  const start = new TextDecoder().decode(await original.slice(0, 5).arrayBuffer());
  if (start !== '%PDF-') throw new Error('This file is not a PDF. Export your résumé as a PDF first.');
  return prepared(original.name, 'pdf', original);
}

async function prepared(name: string, extension: string, file: Blob): Promise<PreparedFile> {
  if (file.size > MAX_UPLOAD_BYTES)
    throw new Error(`This file is larger than ${MAX_UPLOAD_TEXT}. Choose a smaller one.`);
  return { path: await uploadPath(name, extension, await file.arrayBuffer()), file };
}
