import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { EVENT_PROP_CATALOG, type EventPropLibraryItem } from './src/lib/eventPropCatalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT ?? 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function fetchExternalPolyModels(query: string): Promise<EventPropLibraryItem[]> {
  const apiKey = process.env.POLY_PIZZA_API_KEY;
  if (!apiKey || !query.trim()) return [];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(
      `https://api.poly.pizza/v1.1/search/${encodeURIComponent(query.trim())}?Limit=8`,
      {
        headers: { 'x-auth-token': apiKey },
        signal: controller.signal,
      },
    );
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{
        ID?: string;
        Title?: string;
        Category?: string;
        Download?: string;
      }>;
    };
    const results = Array.isArray(data.results) ? data.results : [];
    return results
      .filter((r) => Boolean(r.Download && r.Title))
      .slice(0, 6)
      .map((r, idx) => ({
        id: `poly-${r.ID ?? idx}`,
        nameId: r.Title ?? '3D Model',
        nameEn: r.Title ?? '3D Model',
        category: 'furniture' as const,
        descriptionId: `Model 3D eksternal (${r.Category ?? 'Poly Pizza'}) siap drag & drop.`,
        descriptionEn: `External 3D model (${r.Category ?? 'Poly Pizza'}) ready to drag & drop.`,
        defaultWidthM: 2.6,
        defaultDepthM: 2.6,
        defaultHeightScale: 1,
        accentColor: '#38BDF8',
        tags: [query.toLowerCase(), (r.Category ?? 'model').toLowerCase()],
        source: 'api-glb' as const,
        modelUrl: r.Download,
      }));
  } catch {
    return [];
  }
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  app.get('/api/3d-library', async (req: Request, res: Response) => {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    const category = String(req.query.category ?? 'all').trim().toLowerCase();

    const filteredLocal = EVENT_PROP_CATALOG.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.nameId.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.descriptionId.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    const externalModels = q.length >= 2 ? await fetchExternalPolyModels(q) : [];
    const items = [...filteredLocal, ...externalModels];

    res.json({
      source: externalModels.length > 0 ? 'hybrid-api' : 'tixfly-3d-api',
      count: items.length,
      items,
    });
  });

  app.get('/api/3d-library/proxy-glb', async (req: Request, res: Response) => {
    const rawUrl = String(req.query.url ?? '').trim();
    if (!rawUrl) {
      res.status(400).json({ error: 'Missing url query parameter' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Invalid URL' });
      return;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      res.status(400).json({ error: 'Unsupported protocol' });
      return;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.')
    ) {
      res.status(403).json({ error: 'Private network hosts are blocked' });
      return;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const upstream = await fetch(parsed.toString(), { signal: controller.signal });
      clearTimeout(timer);
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: 'Failed to fetch upstream GLB' });
        return;
      }
      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength > 25 * 1024 * 1024) {
        res.status(413).json({ error: 'GLB exceeds 25 MB limit' });
        return;
      }
      res.setHeader('Content-Type', 'model/gltf-binary');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(Buffer.from(arrayBuf));
    } catch {
      res.status(502).json({ error: 'Failed to proxy external 3D asset' });
    }
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true' ? { server: httpServer } : false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`TixFly server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
