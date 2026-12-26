const express = require('express');
const multer = require('multer');
const { uploadMenuImage } = require('../services/blobStorage');
const db = require('../db');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/httpError');
const v = require('../utils/validate');

const router = express.Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } });

function receivePhoto(req, res, next) {
  upload.single('photo')(req, res, (err) => {
    if (!err) return next();
    const tooBig = err.code === 'LIMIT_FILE_SIZE';
    next(new HttpError(tooBig ? 413 : 400, tooBig ? 'Ukuran foto maksimal 2 MB' : 'Unggahan tidak valid', 'INVALID_IMAGE'));
  });
}


// Katalog untuk pelanggan: semua menu aktif dari tenant yang buka.
router.get('/', asyncHandler(async (req, res) => {
  const rows = await db('menus')
    .join('tenants', 'tenants.id', 'menus.tenant_id')
    .where('menus.is_active', true)
    .andWhere('tenants.is_open', true)
    .orderBy(['tenants.id', 'menus.id'])
    .select('menus.*', 'tenants.name as tenant_name', 'tenants.booth as tenant_booth');
  res.json({ data: rows });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const row = await db('menus').where('id', v.parseId(req.params.id)).first();
  if (!row) throw new HttpError(404, 'Menu tidak ditemukan', 'NOT_FOUND');
  res.json({ data: row });
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = v.parseId(req.params.id);
  const b = req.body || {};
  const patch = { updated_at: db.fn.now() };
  if (b.name !== undefined) patch.name = v.requireString(b.name, 'name');
  if (b.description !== undefined) patch.description = v.optionalString(b.description, 'description');
  if (b.price !== undefined) patch.price = v.nonNegativeInt(b.price, 'price');
  if (b.daily_stock !== undefined) patch.daily_stock = v.nonNegativeInt(b.daily_stock, 'daily_stock');
  if (b.is_active !== undefined) patch.is_active = v.optionalBool(b.is_active, 'is_active');
  const [row] = await db('menus').where('id', id).update(patch).returning('*');
  if (!row) throw new HttpError(404, 'Menu tidak ditemukan', 'NOT_FOUND');
  res.json({ data: row });
}));

// Reset / set stok harian
router.patch('/:id/stock', asyncHandler(async (req, res) => {
  const id = v.parseId(req.params.id);
  const stock = v.nonNegativeInt(req.body && req.body.daily_stock, 'daily_stock');
  const [row] = await db('menus').where('id', id).update({ daily_stock: stock, updated_at: db.fn.now() }).returning('*');
  if (!row) throw new HttpError(404, 'Menu tidak ditemukan', 'NOT_FOUND');
  res.json({ data: row });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const n = await db('menus').where('id', v.parseId(req.params.id)).del();
  if (!n) throw new HttpError(404, 'Menu tidak ditemukan', 'NOT_FOUND');
  res.status(204).end();
}));

// Unggah foto menu ke Azure Blob Storage, URL-nya disimpan di database
router.post('/:id/image', receivePhoto, asyncHandler(async (req, res) => {
  const id = v.parseId(req.params.id);
  if (!req.file) throw new HttpError(400, 'File foto wajib diisi', 'INVALID_IMAGE');
  if (!await db('menus').where('id', id).first()) throw new HttpError(404, 'Menu tidak ditemukan', 'NOT_FOUND');
  const imageUrl = await uploadMenuImage(id, req.file.buffer);
  const [row] = await db('menus').where('id', id)
    .update({ image_url: imageUrl, updated_at: db.fn.now() }).returning('*');
  res.json({ data: row });
}));

module.exports = router;
