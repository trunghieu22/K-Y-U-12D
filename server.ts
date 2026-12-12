import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const UPLOAD_ROOT = path.resolve(__dirname, 'uploads');
const PHOTOS_DIR = path.join(UPLOAD_ROOT, 'photos');
const AVATARS_DIR = path.join(UPLOAD_ROOT, 'avatars');
const HERO_DIR = path.join(UPLOAD_ROOT, 'hero');
const MEMBER_GALLERY_DIR = path.join(UPLOAD_ROOT, 'member-gallery');

fs.mkdirSync(PHOTOS_DIR, { recursive: true });
fs.mkdirSync(AVATARS_DIR, { recursive: true });
fs.mkdirSync(HERO_DIR, { recursive: true });
fs.mkdirSync(MEMBER_GALLERY_DIR, { recursive: true });

function detectImageExt(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (!buf || buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function isValidImageBuffer(buf: Buffer): boolean {
  return detectImageExt(buf) !== null;
}

function safeId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(raw)) return null;
  return raw;
}

async function startServer() {
  const app = express();

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Upload photo binary (JPEG/PNG/WebP)
  app.post(
    '/api/photos',
    express.raw({ type: ['image/*', 'application/octet-stream'], limit: '10mb' }),
    (req: Request, res: Response) => {
      const buf = req.body as Buffer;
      if (!Buffer.isBuffer(buf) || !isValidImageBuffer(buf)) {
        res.status(400).json({ error: 'Tệp ảnh không hợp lệ (chỉ hỗ trợ JPG, PNG, WebP).' });
        return;
      }
      const requestedId = safeId(req.query.id);
      const id = requestedId || `u${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const filename = `${id}.jpg`;
      const dest = path.join(PHOTOS_DIR, filename);
      fs.writeFileSync(dest, buf);
      res.status(201).json({
        ok: true,
        id,
        url: `/api/photos/file/${filename}`,
      });
    },
  );

  // Serve uploaded photo file
  app.get('/api/photos/file/:filename', (req: Request, res: Response) => {
    const filename = req.params.filename;
    if (!/^[a-zA-Z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$/.test(filename)) {
      res.status(400).end();
      return;
    }
    const target = path.join(PHOTOS_DIR, filename);
    if (!fs.existsSync(target)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.type(path.extname(filename)).sendFile(target);
  });

  // Delete uploaded photo file
  app.delete('/api/photos/:id', (req: Request, res: Response) => {
    const id = safeId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID không hợp lệ.' });
      return;
    }
    const target = path.join(PHOTOS_DIR, `${id}.jpg`);
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
    res.json({ ok: true });
  });

  // Upload member avatar binary
  app.post(
    '/api/members/avatars',
    express.raw({ type: ['image/*', 'application/octet-stream'], limit: '5mb' }),
    (req: Request, res: Response) => {
      const memberId = typeof req.query.id === 'string' ? req.query.id : '';
      if (!/^m([0-9]|[12][0-9]|3[0-6])$/.test(memberId)) {
        res.status(400).json({ error: 'Mã thành viên không hợp lệ (m0-m36).' });
        return;
      }
      const buf = req.body as Buffer;
      if (!Buffer.isBuffer(buf) || !isValidImageBuffer(buf)) {
        res.status(400).json({ error: 'Ảnh đại diện không hợp lệ.' });
        return;
      }
      const filename = `${memberId}-${Date.now()}.jpg`;
      const dest = path.join(AVATARS_DIR, filename);
      fs.writeFileSync(dest, buf);
      res.status(201).json({
        ok: true,
        url: `/api/members/avatars/${filename}`,
      });
    },
  );

  // Serve member avatar file
  app.get('/api/members/avatars/:filename', (req: Request, res: Response) => {
    const filename = req.params.filename;
    if (!/^m([0-9]|[12][0-9]|3[0-6])(-[0-9]+)?\.(jpg|jpeg|png|webp)$/.test(filename)) {
      res.status(400).end();
      return;
    }
    const target = path.join(AVATARS_DIR, filename);
    if (!fs.existsSync(target)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.type(path.extname(filename)).sendFile(target);
  });

  // Upload signed-in user account avatar binary
  app.post(
    '/api/users/avatars',
    express.raw({ type: ['image/*', 'application/octet-stream'], limit: '5mb' }),
    (req: Request, res: Response) => {
      const uid = safeId(req.query.uid);
      if (!uid) {
        res.status(400).json({ error: 'Mã tài khoản không hợp lệ.' });
        return;
      }
      const buf = req.body as Buffer;
      if (!Buffer.isBuffer(buf) || !isValidImageBuffer(buf)) {
        res.status(400).json({ error: 'Ảnh đại diện không hợp lệ.' });
        return;
      }
      const filename = `u-${uid}-${Date.now()}.jpg`;
      const dest = path.join(AVATARS_DIR, filename);
      fs.writeFileSync(dest, buf);
      res.status(201).json({
        ok: true,
        url: `/api/users/avatars/${filename}`,
      });
    },
  );

  // Serve signed-in user account avatar file
  app.get('/api/users/avatars/:filename', (req: Request, res: Response) => {
    const filename = req.params.filename;
    if (!/^u-[a-zA-Z0-9_-]{1,80}-[0-9]+\.(jpg|jpeg|png|webp)$/.test(filename)) {
      res.status(400).end();
      return;
    }
    const target = path.join(AVATARS_DIR, filename);
    if (!fs.existsSync(target)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.type(path.extname(filename)).sendFile(target);
  });

  // Upload high-res Page 1 hero cover photo (admin-managed)
  app.post(
    '/api/hero/photos',
    express.raw({ type: ['image/*', 'application/octet-stream'], limit: '12mb' }),
    (req: Request, res: Response) => {
      const buf = req.body as Buffer;
      const ext = Buffer.isBuffer(buf) ? detectImageExt(buf) : null;
      if (!ext) {
        res.status(400).json({ error: 'Tệp ảnh không hợp lệ (chỉ hỗ trợ JPG, PNG, WebP).' });
        return;
      }
      const requestedId = safeId(req.query.id);
      const id = requestedId || `hero-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const cleanId = id.startsWith('hero-') ? id : `hero-${id}`;
      const filename = `${cleanId}.${ext}`;
      const dest = path.join(HERO_DIR, filename);
      fs.writeFileSync(dest, buf);
      res.status(201).json({
        ok: true,
        id: cleanId,
        url: `/api/hero/photos/${filename}`,
      });
    },
  );

  app.get('/api/hero/photos/:filename', (req: Request, res: Response) => {
    const filename = req.params.filename;
    if (!/^hero-[a-zA-Z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$/.test(filename)) {
      res.status(400).end();
      return;
    }
    const target = path.join(HERO_DIR, filename);
    if (!fs.existsSync(target)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.type(path.extname(filename)).sendFile(target);
  });

  app.delete('/api/hero/photos/:filename', (req: Request, res: Response) => {
    const filename = req.params.filename;
    if (!/^hero-[a-zA-Z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$/.test(filename)) {
      res.status(400).json({ error: 'Tên tệp không hợp lệ.' });
      return;
    }
    const target = path.join(HERO_DIR, filename);
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
    res.json({ ok: true });
  });

  // Upload member personal gallery photo (up to 10MB)
  app.post(
    '/api/members/gallery',
    express.raw({ type: ['image/*', 'application/octet-stream'], limit: '10mb' }),
    (req: Request, res: Response) => {
      const memberId = typeof req.query.memberId === 'string' ? req.query.memberId : '';
      if (!/^m([0-9]|[12][0-9]|3[0-6])$/.test(memberId)) {
        res.status(400).json({ error: 'Mã thành viên không hợp lệ (m0-m36).' });
        return;
      }
      const buf = req.body as Buffer;
      const ext = Buffer.isBuffer(buf) ? detectImageExt(buf) : null;
      if (!ext) {
        res.status(400).json({ error: 'Tệp ảnh không hợp lệ (chỉ hỗ trợ JPG, PNG, WebP).' });
        return;
      }
      const requestedId = safeId(req.query.id) || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const id = `mg-${memberId}-${requestedId}`.slice(0, 80);
      const filename = `${id}.${ext}`;
      const dest = path.join(MEMBER_GALLERY_DIR, filename);
      fs.writeFileSync(dest, buf);
      res.status(201).json({
        ok: true,
        id,
        url: `/api/members/gallery/${filename}`,
      });
    },
  );

  app.get('/api/members/gallery/:filename', (req: Request, res: Response) => {
    const filename = req.params.filename;
    if (!/^mg-m([0-9]|[12][0-9]|3[0-6])-[a-zA-Z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$/.test(filename)) {
      res.status(400).end();
      return;
    }
    const target = path.join(MEMBER_GALLERY_DIR, filename);
    if (!fs.existsSync(target)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.type(path.extname(filename)).sendFile(target);
  });

  app.delete('/api/members/gallery/:filename', (req: Request, res: Response) => {
    const filename = req.params.filename;
    if (!/^mg-m([0-9]|[12][0-9]|3[0-6])-[a-zA-Z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$/.test(filename)) {
      res.status(400).json({ error: 'Tên tệp không hợp lệ.' });
      return;
    }
    const target = path.join(MEMBER_GALLERY_DIR, filename);
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`12D Yearbook server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
