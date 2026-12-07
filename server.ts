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
import type { ActivityLogEntry, DailyReport, SpreadsheetConfig, TeamUser } from './src/types/p2sp.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const STORE_PATH = path.join(DATA_DIR, 'p2sp-store.json');

interface StoreData {
  reports: DailyReport[];
  logs: ActivityLogEntry[];
  spreadsheetConfig: SpreadsheetConfig | null;
}

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function createInitialSeedData(): StoreData {
  const reports: DailyReport[] = [
    {
      id: 'rep-2026-07-27',
      hari: 'Senin',
      tanggal: '2026-07-27',
      mingguKe: 1,
      bulanKe: 1,
      tenagaKerja: [
        { no: 1, role: 'Kepala Tukang', count: 1 },
        { no: 2, role: 'Tukang', count: 3 },
        { no: 3, role: 'Pekerja', count: 4 },
        ...DEFAULT_TENAGA_KERJA.slice(3),
      ],
      alatDigunakan: DEFAULT_ALAT_DIGUNAKAN.map((t, idx) =>
        idx < 3 ? { ...t, checked: true } : { ...t }
      ),
      materialOnsite: DEFAULT_MATERIAL_ONSITE.map((m) =>
        ['Semen', 'Pasir', 'Batu Belah'].includes(m.name)
          ? { ...m, checked: true }
          : { ...m }
      ),
      cuaca: DEFAULT_CUACA.map((c) => ({ ...c, state: 'Cerah' })),
      kegiatan: [
        {
          id: 'act-1-1',
          no: 1,
          scopeId: 'uks',
          rabItemId: 'uks-1',
          uraian: 'Pek. Persiapan (Pembersihan & Mobilisasi Awal Ruang UKS)',
          vol: 1.0,
          sat: 'Ls',
          kendalaSolusi: 'Area kerja bersih dan siap pengukuran as bangunan.',
        },
        {
          id: 'act-1-2',
          no: 2,
          scopeId: 'uks',
          rabItemId: 'uks-2',
          uraian: 'Pek. Pas Bowplank Ruang UKS (6,0 x 5,0 m + Selasar)',
          vol: 34.0,
          sat: 'Ls',
          kendalaSolusi: 'Elevasi peil lantai sudah diverifikasi Tim Teknis.',
        },
        {
          id: 'act-1-3',
          no: 3,
          scopeId: 'kelas2',
          rabItemId: 'k2-1',
          uraian: 'Pek. Bongkaran Atap & Plafon Lama (Kelas 2)',
          vol: 1.0,
          sat: 'Ls',
          kendalaSolusi: 'Material bongkaran diamankan di sisi utara halaman.',
        },
        {
          id: 'act-1-4',
          no: 4,
          scopeId: 'pagar',
          rabItemId: 'pg-1',
          uraian: 'Pembersihan Lokasi Jalur Pagar Sekolah',
          vol: 1.0,
          sat: 'Ls',
          kendalaSolusi: 'Tidak ada kendala.',
        },
      ],
      sitePlanUrl: '',
      dokumentasi: [],
      timTeknisNama: PROJECT_METADATA.pejabat.timTeknisDefault,
      kepalaPelaksanaNama: PROJECT_METADATA.pejabat.kepalaPelaksanaDefault,
      createdBy: 'Dodi Wijaya',
      createdByRole: 'Ketua P2SP',
      createdAt: '2026-07-27T17:05:00.000Z',
      updatedAt: '2026-07-27T17:05:00.000Z',
    },
    {
      id: 'rep-2026-07-28',
      hari: 'Selasa',
      tanggal: '2026-07-28',
      mingguKe: 1,
      bulanKe: 1,
      tenagaKerja: [
        { no: 1, role: 'Kepala Tukang', count: 1 },
        { no: 2, role: 'Tukang', count: 4 },
        { no: 3, role: 'Pekerja', count: 5 },
        ...DEFAULT_TENAGA_KERJA.slice(3),
      ],
      alatDigunakan: DEFAULT_ALAT_DIGUNAKAN.map((t) =>
        ['Pacul', 'Palu', 'Skop', 'Mesin Gerinda'].includes(t.name)
          ? { ...t, checked: true }
          : { ...t }
      ),
      materialOnsite: DEFAULT_MATERIAL_ONSITE.map((m) =>
        ['Semen', 'Pasir', 'Batu Belah', 'Besi Tulangan'].includes(m.name)
          ? { ...m, checked: true }
          : { ...m }
      ),
      cuaca: [
        { slot: '07.00-10.00', state: 'Cerah' },
        { slot: '10.00-12.00', state: 'Cerah' },
        { slot: '12.00-13.00', state: 'Cerah' },
        { slot: '13.00-15.00', state: 'Gerimis' },
        { slot: '15.00-17.00', state: 'Cerah' },
      ],
      kegiatan: [
        {
          id: 'act-2-1',
          no: 1,
          scopeId: 'uks',
          rabItemId: 'uks-3',
          uraian: 'Pek. Galian Tanah Pondasi Ruang UKS',
          vol: 3.24,
          sat: 'm3',
          kendalaSolusi: 'Gerimis pukul 13.30; galian ditutup terpal sementara.',
        },
        {
          id: 'act-2-2',
          no: 2,
          scopeId: 'uks',
          rabItemId: 'uks-5',
          uraian: 'Pek. Urugan Pasir Bawah Pondasi Ruang UKS',
          vol: 0.64,
          sat: 'm3',
          kendalaSolusi: 'Pemadatan manual menggunakan air dan stamper ringan.',
        },
        {
          id: 'act-2-3',
          no: 3,
          scopeId: 'pagar',
          rabItemId: 'pg-2',
          uraian: 'Galian Tanah Pondasi Pagar Sekolah (Tahap 1)',
          vol: 9.5,
          sat: 'm3',
          kendalaSolusi: 'Pengangkutan tanah galian dirapikan di zona urugan.',
        },
        {
          id: 'act-2-4',
          no: 4,
          scopeId: 'kelas3',
          rabItemId: 'k3-1',
          uraian: 'Pek. Bongkaran Atap & Kusen Lama (Kelas 3)',
          vol: 1.0,
          sat: 'Ls',
          kendalaSolusi: 'Area kelas disterilkan dari aktivitas siswa.',
        },
      ],
      sitePlanUrl: '',
      dokumentasi: [],
      timTeknisNama: PROJECT_METADATA.pejabat.timTeknisDefault,
      kepalaPelaksanaNama: PROJECT_METADATA.pejabat.kepalaPelaksanaDefault,
      createdBy: 'Fadli Aziz, ST',
      createdByRole: 'Tim Teknis / Perencana',
      createdAt: '2026-07-28T17:12:00.000Z',
      updatedAt: '2026-07-28T17:12:00.000Z',
    },
    {
      id: 'rep-2026-07-29',
      hari: 'Rabu',
      tanggal: '2026-07-29',
      mingguKe: 1,
      bulanKe: 1,
      tenagaKerja: [
        { no: 1, role: 'Kepala Tukang', count: 1 },
        { no: 2, role: 'Tukang', count: 5 },
        { no: 3, role: 'Pekerja', count: 5 },
        ...DEFAULT_TENAGA_KERJA.slice(3),
      ],
      alatDigunakan: DEFAULT_ALAT_DIGUNAKAN.map((t) =>
        ['Pacul', 'Palu', 'Skop', 'Concrete Mixer', 'Mesin Gerinda'].includes(t.name)
          ? { ...t, checked: true }
          : { ...t }
      ),
      materialOnsite: DEFAULT_MATERIAL_ONSITE.map((m) =>
        ['Semen', 'Split / Kerikil', 'Pasir', 'Batu Belah', 'Besi Tulangan', 'Bekisting'].includes(
          m.name
        )
          ? { ...m, checked: true }
          : { ...m }
      ),
      cuaca: [
        { slot: '07.00-10.00', state: 'Cerah' },
        { slot: '10.00-12.00', state: 'Cerah' },
        { slot: '12.00-13.00', state: 'Cerah' },
        { slot: '13.00-15.00', state: 'Cerah' },
        { slot: '15.00-17.00', state: 'Gerimis' },
      ],
      kegiatan: [
        {
          id: 'act-3-1',
          no: 1,
          scopeId: 'uks',
          rabItemId: 'uks-8',
          uraian: 'Pas. Pondasi Batu Kosong / Aanstamping Ruang UKS',
          vol: 2.21,
          sat: 'm3',
          kendalaSolusi: 'Terpasang penuh sesuai gambar kerja.',
        },
        {
          id: 'act-3-2',
          no: 2,
          scopeId: 'uks',
          rabItemId: 'uks-9',
          uraian: 'Pas. Pondasi Batu Kali 1 Pc : 4 Ps Ruang UKS',
          vol: 3.8,
          sat: 'm3',
          kendalaSolusi: 'Lanjut sisa 2,45 m3 besok pagi.',
        },
        {
          id: 'act-3-3',
          no: 3,
          scopeId: 'uks',
          rabItemId: 'uks-7',
          uraian: 'Perakitan & Pembesian Tapak Pondasi (60x60 cm)',
          vol: 48.7,
          sat: 'kg',
          kendalaSolusi: 'Selimut beton disiapkan menggunakan beton decking.',
        },
        {
          id: 'act-3-4',
          no: 4,
          scopeId: 'paving',
          rabItemId: 'pv-1',
          uraian: 'Pembersihan Area Pemasangan Paving Blok Halaman',
          vol: 1.0,
          sat: 'Ls',
          kendalaSolusi: 'Penandaan batas elevasi halaman selesai.',
        },
      ],
      sitePlanUrl: '',
      dokumentasi: [],
      timTeknisNama: PROJECT_METADATA.pejabat.timTeknisDefault,
      kepalaPelaksanaNama: PROJECT_METADATA.pejabat.kepalaPelaksanaDefault,
      createdBy: 'Dodi Wijaya',
      createdByRole: 'Ketua P2SP',
      createdAt: '2026-07-29T17:20:00.000Z',
      updatedAt: '2026-07-29T17:20:00.000Z',
    },
  ];

  const logs: ActivityLogEntry[] = [
    {
      id: 'log-3',
      timestamp: '2026-07-29T17:20:00.000Z',
      actorName: 'Dodi Wijaya',
      actorRole: 'Ketua P2SP',
      action: 'Laporan Harian Disimpan',
      detail: 'Laporan Rabu, 29 Juli 2026 (4 item pekerjaan dicatat)',
    },
    {
      id: 'log-2',
      timestamp: '2026-07-28T17:12:00.000Z',
      actorName: 'Fadli Aziz, ST',
      actorRole: 'Tim Teknis / Perencana',
      action: 'Laporan Harian Disimpan',
      detail: 'Laporan Selasa, 28 Juli 2026 (4 item pekerjaan dicatat)',
    },
    {
      id: 'log-1',
      timestamp: '2026-07-27T17:05:00.000Z',
      actorName: 'Dodi Wijaya',
      actorRole: 'Ketua P2SP',
      action: 'Laporan Harian Disimpan',
      detail: 'Laporan Senin, 27 Juli 2026 (4 item pekerjaan dicatat)',
    },
  ];

  return { reports, logs, spreadsheetConfig: null };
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
