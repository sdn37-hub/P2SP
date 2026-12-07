import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  DEFAULT_ALAT_DIGUNAKAN,
  DEFAULT_CUACA,
  DEFAULT_MATERIAL_ONSITE,
  DEFAULT_TENAGA_KERJA,
  PROJECT_METADATA,
} from './src/data/rabData.ts';
import { createInitialSeedData, type StoreData } from './src/data/seedData.ts';
import type { ActivityLogEntry, DailyReport, SpreadsheetConfig, TeamUser } from './src/types/p2sp.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const STORE_PATH = path.join(DATA_DIR, 'p2sp-store.json');

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function loadStore(): StoreData {
  ensureDirectories();
  if (!fs.existsSync(STORE_PATH)) {
    const initial = createInitialSeedData();
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as StoreData;
    return {
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      spreadsheetConfig: parsed.spreadsheetConfig ?? null,
    };
  } catch {
    const initial = createInitialSeedData();
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
}

function saveStore(data: StoreData) {
  ensureDirectories();
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

async function startServer() {
  ensureDirectories();
  let store = loadStore();

  const app = express();
  app.use(express.json({ limit: '12mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const clientUsers = new Map<WebSocket, TeamUser>();

  function getOnlineUsers(): TeamUser[] {
    const unique = new Map<string, TeamUser>();
    for (const u of clientUsers.values()) {
      unique.set(`${u.name}::${u.role}`, u);
    }
    return Array.from(unique.values());
  }

  function broadcast(payload: unknown) {
    const raw = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(raw);
      }
    }
  }

  function broadcastFullState() {
    broadcast({
      type: 'state:sync',
      payload: {
        reports: store.reports,
        logs: store.logs.slice(0, 40),
        onlineUsers: getOnlineUsers(),
        spreadsheetConfig: store.spreadsheetConfig,
      },
    });
  }

  wss.on('connection', (ws) => {
    const defaultUser: TeamUser = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: 'Anggota Tim P2SP',
      role: 'Monitoring Lapangan',
    };
    clientUsers.set(ws, defaultUser);

    ws.send(
      JSON.stringify({
        type: 'state:sync',
        payload: {
          reports: store.reports,
          logs: store.logs.slice(0, 40),
          onlineUsers: getOnlineUsers(),
          spreadsheetConfig: store.spreadsheetConfig,
        },
      })
    );

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'presence:identify' && msg.payload) {
          const name = String(msg.payload.name || '').trim().slice(0, 80);
          const role = String(msg.payload.role || '').trim().slice(0, 80);
          if (name) {
            clientUsers.set(ws, {
              id: msg.payload.id || defaultUser.id,
              name,
              role: role || 'Tim P2SP',
            });
            broadcast({
              type: 'presence:update',
              payload: { onlineUsers: getOnlineUsers() },
            });
          }
        }
      } catch {
        // ignore malformed ws message
      }
    });

    ws.on('close', () => {
      clientUsers.delete(ws);
      broadcast({
        type: 'presence:update',
        payload: { onlineUsers: getOnlineUsers() },
      });
    });
  });

  // REST API Endpoints
  app.get('/api/state', (_req, res) => {
    res.json({
      reports: store.reports,
      logs: store.logs.slice(0, 40),
      onlineUsers: getOnlineUsers(),
      spreadsheetConfig: store.spreadsheetConfig,
    });
  });

  app.post('/api/spreadsheet-config', (req, res) => {
    const { config, actorName, actorRole } = req.body as {
      config: SpreadsheetConfig | null;
      actorName?: string;
      actorRole?: string;
    };
    if (config && (!config.spreadsheetId || !config.spreadsheetUrl)) {
      res.status(400).json({ error: 'Konfigurasi spreadsheet tidak valid.' });
      return;
    }

    store.spreadsheetConfig = config
      ? {
          spreadsheetId: String(config.spreadsheetId).trim().slice(0, 120),
          title: String(config.title || 'P2SP Monitoring Spreadsheet').trim().slice(0, 200),
          spreadsheetUrl: String(config.spreadsheetUrl).trim().slice(0, 400),
          lastSyncedAt: config.lastSyncedAt || new Date().toISOString(),
          lastSyncedBy: String(config.lastSyncedBy || actorName || 'Tim P2SP').slice(0, 100),
        }
      : null;

    store.logs.unshift({
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actorName: String(actorName || 'Tim P2SP').slice(0, 100),
      actorRole: String(actorRole || 'Tim P2SP').slice(0, 80),
      action: config ? 'Sinkronisasi Google Sheets' : 'Tautan Spreadsheet Diputus',
      detail: config ? `${store.spreadsheetConfig?.title}` : 'Tautan Google Sheets dihapus',
    });
    store.logs = store.logs.slice(0, 100);

    saveStore(store);
    broadcastFullState();
    res.json({ spreadsheetConfig: store.spreadsheetConfig });
  });

  app.post('/api/reports/import', (req, res) => {
    const { reports: incoming, actorName, actorRole } = req.body as {
      reports?: DailyReport[];
      actorName?: string;
      actorRole?: string;
    };
    if (!Array.isArray(incoming) || incoming.length === 0) {
      res.status(400).json({ error: 'Tidak ada data laporan untuk diimpor.' });
      return;
    }

    let upserted = 0;
    for (const r of incoming) {
      if (!r.id || !r.tanggal || !Array.isArray(r.kegiatan)) continue;
      const idx = store.reports.findIndex((existing) => existing.id === r.id);
      if (idx >= 0) {
        store.reports[idx] = r;
      } else {
        store.reports.push(r);
      }
      upserted++;
    }

    store.reports.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
    store.logs.unshift({
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actorName: String(actorName || 'Tim P2SP').slice(0, 100),
      actorRole: String(actorRole || 'Tim P2SP').slice(0, 80),
      action: 'Muat Ulang dari Google Sheets',
      detail: `${upserted} laporan harian disinkronkan dari spreadsheet`,
    });
    store.logs = store.logs.slice(0, 100);

    saveStore(store);
    broadcastFullState();
    res.json({ importedCount: upserted });
  });

  app.post('/api/upload', (req, res) => {
    try {
      const { dataUrl, filename } = req.body as { dataUrl?: string; filename?: string };
      if (!dataUrl || typeof dataUrl !== 'string') {
        res.status(400).json({ error: 'Data gambar tidak valid.' });
        return;
      }
      const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
      if (!match) {
        res.status(400).json({ error: 'Format gambar harus PNG, JPG, atau WEBP.' });
        return;
      }
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 6 * 1024 * 1024) {
        res.status(400).json({ error: 'Ukuran gambar maksimal 6 MB.' });
        return;
      }
      const safeBase = (filename || 'foto')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 32);
      const savedName = `${Date.now()}_${safeBase}.${ext}`;
      const targetPath = path.join(UPLOADS_DIR, savedName);
      fs.writeFileSync(targetPath, buffer);
      res.json({ url: `/uploads/${savedName}` });
    } catch (err) {
      res.status(500).json({ error: 'Gagal menyimpan foto ke server.' });
    }
  });

  app.post('/api/reports', (req, res) => {
    try {
      const body = req.body as Partial<DailyReport>;
      if (!body.tanggal || !Array.isArray(body.kegiatan)) {
        res.status(400).json({ error: 'Tanggal dan daftar kegiatan wajib diisi.' });
        return;
      }

      const now = new Date().toISOString();
      const id = body.id || `rep-${body.tanggal}-${Date.now().toString(36)}`;
      const existingIdx = store.reports.findIndex((r) => r.id === id);

      const newReport: DailyReport = {
        id,
        hari: String(body.hari || 'Senin').slice(0, 30),
        tanggal: String(body.tanggal).slice(0, 20),
        mingguKe: Math.max(1, Number(body.mingguKe) || 1),
        bulanKe: Math.max(1, Number(body.bulanKe) || 1),
        tenagaKerja: Array.isArray(body.tenagaKerja) ? body.tenagaKerja : DEFAULT_TENAGA_KERJA,
        alatDigunakan: Array.isArray(body.alatDigunakan) ? body.alatDigunakan : DEFAULT_ALAT_DIGUNAKAN,
        materialOnsite: Array.isArray(body.materialOnsite) ? body.materialOnsite : DEFAULT_MATERIAL_ONSITE,
        cuaca: Array.isArray(body.cuaca) ? body.cuaca : DEFAULT_CUACA,
        kegiatan: body.kegiatan.map((k, idx) => ({
          id: k.id || `act-${Date.now()}-${idx}`,
          no: idx + 1,
          scopeId: String(k.scopeId || 'uks'),
          rabItemId: String(k.rabItemId || ''),
          uraian: String(k.uraian || '').slice(0, 300),
          vol: Math.max(0, Number(k.vol) || 0),
          sat: String(k.sat || 'Ls').slice(0, 20),
          kendalaSolusi: String(k.kendalaSolusi || '').slice(0, 400),
        })),
        sitePlanUrl: String(body.sitePlanUrl || ''),
        dokumentasi: Array.isArray(body.dokumentasi) ? body.dokumentasi.slice(0, 8) : [],
        timTeknisNama: String(body.timTeknisNama || PROJECT_METADATA.pejabat.timTeknisDefault).slice(0, 100),
        kepalaPelaksanaNama: String(
          body.kepalaPelaksanaNama || PROJECT_METADATA.pejabat.kepalaPelaksanaDefault
        ).slice(0, 100),
        createdBy: String(body.createdBy || 'Anggota Tim P2SP').slice(0, 100),
        createdByRole: String(body.createdByRole || 'Tim P2SP').slice(0, 80),
        createdAt: existingIdx >= 0 ? store.reports[existingIdx].createdAt : now,
        updatedAt: now,
      };

      if (existingIdx >= 0) {
        store.reports[existingIdx] = newReport;
      } else {
        store.reports.push(newReport);
      }

      store.reports.sort((a, b) => a.tanggal.localeCompare(b.tanggal));

      const logEntry: ActivityLogEntry = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: now,
        actorName: newReport.createdBy,
        actorRole: newReport.createdByRole,
        action: existingIdx >= 0 ? 'Laporan Harian Diperbarui' : 'Laporan Harian Baru',
        detail: `${newReport.hari}, ${newReport.tanggal} · ${newReport.kegiatan.length} item pekerjaan`,
      };
      store.logs.unshift(logEntry);
      store.logs = store.logs.slice(0, 100);

      saveStore(store);
      broadcastFullState();
      res.json({ report: newReport });
    } catch {
      res.status(500).json({ error: 'Gagal menyimpan laporan harian.' });
    }
  });

  app.delete('/api/reports/:id', (req, res) => {
    const { id } = req.params;
    const actorName = String(req.query.actorName || 'Anggota Tim P2SP');
    const actorRole = String(req.query.actorRole || 'Tim P2SP');

    const target = store.reports.find((r) => r.id === id);
    if (!target) {
      res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      return;
    }

    store.reports = store.reports.filter((r) => r.id !== id);
    store.logs.unshift({
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorName,
      actorRole,
      action: 'Laporan Harian Dihapus',
      detail: `${target.hari}, ${target.tanggal}`,
    });
    store.logs = store.logs.slice(0, 100);

    saveStore(store);
    broadcastFullState();
    res.json({ deletedId: id });
  });

  // Vite / Static Serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`P2SP Monitoring Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
