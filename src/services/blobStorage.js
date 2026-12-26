const crypto = require('crypto');
const { BlobServiceClient } = require('@azure/storage-blob');
const { HttpError } = require('../utils/httpError');

// Jenis file dikenali dari byte awalnya, bukan dari nama atau label kiriman browser.
function detectImage(buf) {
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { ext: 'jpg', mime: 'image/jpeg' };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: 'png', mime: 'image/png' };
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return { ext: 'webp', mime: 'image/webp' };
  return null;
}

async function uploadMenuImage(menuId, buffer) {
  const type = detectImage(buffer);
  if (!type) throw new HttpError(400, 'Foto harus JPG, PNG, atau WEBP', 'INVALID_IMAGE');

  const conn = process.env.AZURE_STORAGE_CONNECTION_STRING;
  if (!conn) throw new Error('AZURE_STORAGE_CONNECTION_STRING belum diisi');

  const container = BlobServiceClient.fromConnectionString(conn)
    .getContainerClient(process.env.AZURE_STORAGE_CONTAINER || 'menu-images');
  const blob = container.getBlockBlobClient(`menu-${menuId}-${crypto.randomUUID()}.${type.ext}`);
  await blob.uploadData(buffer, { blobHTTPHeaders: { blobContentType: type.mime } });
  return blob.url;
}

module.exports = { uploadMenuImage, detectImage };
