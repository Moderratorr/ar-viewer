// api/upload.js
// Використовує Vercel Blob put() з прямим stream — без busboy, без ліміту 4.5MB
// Клієнт надсилає файл як raw binary (Content-Type = mime типу файлу)
// Ім'я файлу передається в заголовку X-Filename

import { put } from '@vercel/blob';

export const config = {
  api: {
    bodyParser: false,        // вимикаємо — читаємо stream напряму
    responseLimit: false,
  },
};

const MIME = {
  glb:  'model/gltf-binary',
  gltf: 'model/gltf+json',
  usdz: 'model/vnd.usdz+zip',
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Filename');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST')   return res.status(405).json({ error: 'Method not allowed' });

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(500).json({
      error: 'BLOB_READ_WRITE_TOKEN не налаштований. Зайди vercel.com → Storage → Blob → Connect.'
    });
  }

  try {
    const fileName = decodeURIComponent(req.headers['x-filename'] || 'model.glb');
    const ext      = fileName.split('.').pop().toLowerCase();

    if (!['glb', 'gltf', 'usdz'].includes(ext)) {
      return res.status(400).json({ error: 'Дозволені тільки GLB, GLTF, USDZ' });
    }

    const contentType = MIME[ext] || 'application/octet-stream';
    const blobPath    = `models/${Date.now()}-${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

    // put() приймає ReadableStream напряму — файл іде stream'ом, не буферизується
    const blob = await put(blobPath, req, {
      access:      'public',
      contentType,
    });

    const proto     = req.headers['x-forwarded-proto'] || 'https';
    const host      = req.headers['x-forwarded-host']  || req.headers['host'];
    const viewerUrl = `${proto}://${host}/api/view?src=${encodeURIComponent(blob.url)}&name=${encodeURIComponent(fileName)}`;

    return res.status(200).json({ success: true, url: blob.url, viewerUrl });

  } catch (err) {
    console.error('[upload]', err);
    return res.status(500).json({ error: err.message || 'Помилка сервера' });
  }
}
