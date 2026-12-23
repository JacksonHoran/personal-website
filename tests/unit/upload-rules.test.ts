import { expect, test } from 'vitest';
import { uploadPath } from '@/content/uploads';
import { checkUpload, isReceipt, isUploadPath, signReceipt } from '@/server/upload-rules';

const bytes = (start: string, encoding: BufferEncoding = 'latin1') =>
  new Uint8Array(Buffer.concat([Buffer.from(start, encoding), Buffer.alloc(32)]));
const real = {
  pdf: bytes('%PDF-1.7'),
  png: bytes('89504e470d0a1a0a', 'hex'),
  jpg: bytes('ffd8ffe0', 'hex'),
  webp: bytes('RIFF\0\0\0\0WEBPVP8 '),
};

test.each(Object.entries(real))('accepts a real %s', async (type, data) => {
  await expect(checkUpload(await uploadPath('file', type, data.buffer), data)).resolves.toBeUndefined();
});

test('refuses a file that only pretends to be an image', async () => {
  const page = bytes('<script>alert(1)</script>');
  await expect(checkUpload(await uploadPath('x', 'png', page.buffer), page)).rejects.toThrow(
    'not a real PNG',
  );
  const swapped = await uploadPath('x', 'pdf', real.png.buffer);
  await expect(checkUpload(swapped, real.png)).rejects.toThrow('not a real PDF');
});

test.each([
  '/content/site.json',
  '/uploads/../../package.json',
  '/uploads/page.html',
  '/uploads/drawing.svg',
  '/uploads/a/b.png',
  'uploads/a.png',
  '/uploads/A.png',
  '/uploads/a.png\n',
  '',
])('refuses to write to %j', async (path) => {
  expect(isUploadPath(path)).toBe(false);
  await expect(checkUpload(path, real.png)).rejects.toThrow('uploads folder');
});

test('refuses a name that does not match the bytes, so nothing can be replaced', async () => {
  await expect(checkUpload('/uploads/photo-0000000000.png', real.png)).rejects.toThrow('damaged');
});

test('a receipt only fits the file it was made for', () => {
  const receipt = signReceipt('/uploads/a.png', 'abc');
  expect(isReceipt('/uploads/a.png', 'abc', receipt)).toBe(true);
  expect(isReceipt('/uploads/a.png', 'abd', receipt)).toBe(false);
  expect(isReceipt('/uploads/b.png', 'abc', receipt)).toBe(false);
  expect(isReceipt('/uploads/a.png', 'abc', '')).toBe(false);
});
