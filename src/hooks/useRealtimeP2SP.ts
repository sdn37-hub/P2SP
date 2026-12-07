import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_ALAT_DIGUNAKAN,
  DEFAULT_CUACA,
  DEFAULT_MATERIAL_ONSITE,
  DEFAULT_TENAGA_KERJA,
  PROJECT_METADATA,
} from '../data/rabData.ts';
import { createInitialSeedData, type StoreData } from '../data/seedData.ts';
import type {
  ActivityLogEntry,
  AppStatePayload,
  DailyReport,
  SpreadsheetConfig,
  TeamUser,
} from '../types/p2sp.ts';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'local';

const LOCAL_STORE_KEY = 'p2sp_local_store_v1';
const BROADCAST_CHANNEL_NAME = 'p2sp_local_sync_v1';

function readLocalStore(): StoreData {
  try {
    const raw = localStorage.getItem(LOCAL_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoreData>;
      if (Array.isArray(parsed.reports)) {
        return {
          reports: parsed.reports,
          logs: Array.isArray(parsed.logs) ? parsed.logs : [],
          spreadsheetConfig: parsed.spreadsheetConfig ?? null,
        };
      }
    }
  } catch {
    // ignore corrupted localStorage and re-seed
  }
  const seed = createInitialSeedData();
  writeLocalStore(seed);
  return seed;
}

function writeLocalStore(data: StoreData) {
  try {
    localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors gracefully
  }
}

export function useRealtimeP2SP(currentUser: TeamUser) {
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<TeamUser[]>([]);
  const [spreadsheetConfig, setSpreadsheetConfig] = useState<SpreadsheetConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');

  const modeRef = useRef<'server' | 'local'>('server');
  const wsRef = useRef<WebSocket | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const userRef = useRef<TeamUser>(currentUser);
  userRef.current = currentUser;

  const applyStoreState = useCallback((data: StoreData, users?: TeamUser[]) => {
    setReports(data.reports || []);
    setLogs((data.logs || []).slice(0, 40));
    setSpreadsheetConfig(data.spreadsheetConfig ?? null);
    if (users) {
      setOnlineUsers(users);
    } else if (modeRef.current === 'local') {
      setOnlineUsers([userRef.current]);
    }
  }, []);

  const broadcastLocalUpdate = useCallback((data: StoreData) => {
    writeLocalStore(data);
    try {
      channelRef.current?.postMessage({ type: 'local:sync', payload: data });
    } catch {
      // ignore broadcast error
    }
  }, []);

  const activateLocalMode = useCallback(() => {
    modeRef.current = 'local';
    setConnectionState('local');
    setError(null);
    const localData = readLocalStore();
    applyStoreState(localData, [userRef.current]);
    setLoading(false);
  }, [applyStoreState]);

  const connectWebSocket = useCallback(() => {
    if (modeRef.current !== 'server') return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnectionState('connected');
        setError(null);
        ws.send(
          JSON.stringify({
            type: 'presence:identify',
            payload: userRef.current,
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'state:sync' && msg.payload) {
            setReports(msg.payload.reports || []);
            setLogs(msg.payload.logs || []);
            setOnlineUsers(msg.payload.onlineUsers || []);
            setSpreadsheetConfig(msg.payload.spreadsheetConfig ?? null);
            setLoading(false);
          } else if (msg.type === 'presence:update' && msg.payload) {
            setOnlineUsers(msg.payload.onlineUsers || []);
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (modeRef.current !== 'server') return;
        setConnectionState('reconnecting');
        if (reconnectTimerRef.current) {
          window.clearTimeout(reconnectTimerRef.current);
        }
        reconnectTimerRef.current = window.setTimeout(() => {
          connectWebSocket();
        }, 2500);
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      setConnectionState('reconnecting');
    }
  }, []);

  const fetchInitialState = useCallback(async () => {
    try {
      const res = await fetch('/api/state', { headers: { Accept: 'application/json' } });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        activateLocalMode();
        return;
      }
      const data = (await res.json()) as AppStatePayload;
      modeRef.current = 'server';
      setReports(data.reports || []);
      setLogs(data.logs || []);
      setOnlineUsers(data.onlineUsers || []);
      setSpreadsheetConfig(data.spreadsheetConfig ?? null);
      setError(null);
      setLoading(false);
      connectWebSocket();
    } catch {
      activateLocalMode();
    }
  }, [activateLocalMode, connectWebSocket]);

  useEffect(() => {
    fetchInitialState();

    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      channelRef.current = channel;
      channel.onmessage = (event) => {
        if (modeRef.current === 'local' && event.data?.type === 'local:sync' && event.data?.payload) {
          applyStoreState(event.data.payload as StoreData, [userRef.current]);
        }
      };
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_STORE_KEY && modeRef.current === 'local') {
        applyStoreState(readLocalStore(), [userRef.current]);
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('storage', handleStorage);
      if (channelRef.current) {
        channelRef.current.close();
      }
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [fetchInitialState, applyStoreState]);

  // Broadcast updated identity when user switches role
  useEffect(() => {
    if (modeRef.current === 'local') {
      setOnlineUsers([currentUser]);
      return;
    }
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'presence:identify',
          payload: currentUser,
        })
      );
    }
  }, [currentUser]);

  const saveReportLocal = useCallback(
    (body: Partial<DailyReport>): DailyReport => {
      const store = readLocalStore();
      const now = new Date().toISOString();
      const id = body.id || `rep-${body.tanggal}-${Date.now().toString(36)}`;
      const existingIdx = store.reports.findIndex((r) => r.id === id);

      const newReport: DailyReport = {
        id,
        hari: String(body.hari || 'Senin').slice(0, 30),
        tanggal: String(body.tanggal || new Date().toISOString().slice(0, 10)).slice(0, 20),
        mingguKe: Math.max(1, Number(body.mingguKe) || 1),
        bulanKe: Math.max(1, Number(body.bulanKe) || 1),
        tenagaKerja: Array.isArray(body.tenagaKerja) ? body.tenagaKerja : DEFAULT_TENAGA_KERJA,
        alatDigunakan: Array.isArray(body.alatDigunakan) ? body.alatDigunakan : DEFAULT_ALAT_DIGUNAKAN,
        materialOnsite: Array.isArray(body.materialOnsite) ? body.materialOnsite : DEFAULT_MATERIAL_ONSITE,
        cuaca: Array.isArray(body.cuaca) ? body.cuaca : DEFAULT_CUACA,
        kegiatan: Array.isArray(body.kegiatan)
          ? body.kegiatan.map((k, idx) => ({
              id: k.id || `act-${Date.now()}-${idx}`,
              no: idx + 1,
              scopeId: String(k.scopeId || 'uks'),
              rabItemId: String(k.rabItemId || ''),
              uraian: String(k.uraian || '').slice(0, 300),
              vol: Math.max(0, Number(k.vol) || 0),
              sat: String(k.sat || 'Ls').slice(0, 20),
              kendalaSolusi: String(k.kendalaSolusi || '').slice(0, 400),
            }))
          : [],
        sitePlanUrl: String(body.sitePlanUrl || ''),
        dokumentasi: Array.isArray(body.dokumentasi) ? body.dokumentasi.slice(0, 8) : [],
        timTeknisNama: String(body.timTeknisNama || PROJECT_METADATA.pejabat.timTeknisDefault).slice(0, 100),
        kepalaPelaksanaNama: String(
          body.kepalaPelaksanaNama || PROJECT_METADATA.pejabat.kepalaPelaksanaDefault
        ).slice(0, 100),
        createdBy: String(body.createdBy || userRef.current.name).slice(0, 100),
        createdByRole: String(body.createdByRole || userRef.current.role).slice(0, 80),
        createdAt: existingIdx >= 0 ? store.reports[existingIdx].createdAt : now,
        updatedAt: now,
      };

      const nextReports = [...store.reports];
      if (existingIdx >= 0) {
        nextReports[existingIdx] = newReport;
      } else {
        nextReports.push(newReport);
      }
      nextReports.sort((a, b) => a.tanggal.localeCompare(b.tanggal));

      const nextLogs: ActivityLogEntry[] = [
        {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: now,
          actorName: newReport.createdBy,
          actorRole: newReport.createdByRole,
          action: existingIdx >= 0 ? 'Laporan Harian Diperbarui' : 'Laporan Harian Baru',
          detail: `${newReport.hari}, ${newReport.tanggal} · ${newReport.kegiatan.length} item pekerjaan`,
        },
        ...store.logs,
      ].slice(0, 100);

      const nextStore: StoreData = {
        ...store,
        reports: nextReports,
        logs: nextLogs,
      };
      broadcastLocalUpdate(nextStore);
      applyStoreState(nextStore);
      return newReport;
    },
    [applyStoreState, broadcastLocalUpdate]
  );

  const saveReport = useCallback(
    async (report: Partial<DailyReport>): Promise<DailyReport> => {
      if (modeRef.current === 'local') {
        return saveReportLocal(report);
      }
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(report),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        activateLocalMode();
        return saveReportLocal(report);
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan laporan.');
      }
      return data.report as DailyReport;
    },
    [activateLocalMode, saveReportLocal]
  );

  const deleteReportLocal = useCallback(
    (id: string) => {
      const store = readLocalStore();
      const target = store.reports.find((r) => r.id === id);
      if (!target) return;

      const nextReports = store.reports.filter((r) => r.id !== id);
      const nextLogs: ActivityLogEntry[] = [
        {
          id: `log-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actorName: userRef.current.name,
          actorRole: userRef.current.role,
          action: 'Laporan Harian Dihapus',
          detail: `${target.hari}, ${target.tanggal}`,
        },
        ...store.logs,
      ].slice(0, 100);

      const nextStore: StoreData = {
        ...store,
        reports: nextReports,
        logs: nextLogs,
      };
      broadcastLocalUpdate(nextStore);
      applyStoreState(nextStore);
    },
    [applyStoreState, broadcastLocalUpdate]
  );

  const deleteReport = useCallback(
    async (id: string) => {
      if (modeRef.current === 'local') {
        deleteReportLocal(id);
        return;
      }
      const params = new URLSearchParams({
        actorName: userRef.current.name,
        actorRole: userRef.current.role,
      });
      const res = await fetch(`/api/reports/${encodeURIComponent(id)}?${params.toString()}`, {
        method: 'DELETE',
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        activateLocalMode();
        deleteReportLocal(id);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghapus laporan.');
      }
    },
    [activateLocalMode, deleteReportLocal]
  );

  const uploadImage = useCallback(async (dataUrl: string, filename: string): Promise<string> => {
    if (modeRef.current === 'local') {
      return dataUrl;
    }
    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, filename }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        return dataUrl;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengunggah gambar.');
      }
      return data.url as string;
    } catch {
      return dataUrl;
    }
  }, []);

  const saveSpreadsheetConfigLocal = useCallback(
    (config: SpreadsheetConfig | null): SpreadsheetConfig | null => {
      const store = readLocalStore();
      const nextConfig: SpreadsheetConfig | null = config
        ? {
            spreadsheetId: String(config.spreadsheetId).trim().slice(0, 120),
            title: String(config.title || 'P2SP Monitoring Spreadsheet').trim().slice(0, 200),
            spreadsheetUrl: String(config.spreadsheetUrl).trim().slice(0, 400),
            lastSyncedAt: config.lastSyncedAt || new Date().toISOString(),
            lastSyncedBy: String(config.lastSyncedBy || userRef.current.name || 'Tim P2SP').slice(0, 100),
          }
        : null;

      const nextLogs: ActivityLogEntry[] = [
        {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
          actorName: userRef.current.name,
          actorRole: userRef.current.role,
          action: nextConfig ? 'Sinkronisasi Google Sheets' : 'Tautan Spreadsheet Diputus',
          detail: nextConfig ? nextConfig.title : 'Tautan Google Sheets dihapus',
        },
        ...store.logs,
      ].slice(0, 100);

      const nextStore: StoreData = {
        ...store,
        spreadsheetConfig: nextConfig,
        logs: nextLogs,
      };
      broadcastLocalUpdate(nextStore);
      applyStoreState(nextStore);
      return nextConfig;
    },
    [applyStoreState, broadcastLocalUpdate]
  );

  const saveSpreadsheetConfig = useCallback(
    async (config: SpreadsheetConfig | null) => {
      if (modeRef.current === 'local') {
        return saveSpreadsheetConfigLocal(config);
      }
      const res = await fetch('/api/spreadsheet-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config,
          actorName: userRef.current.name,
          actorRole: userRef.current.role,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        activateLocalMode();
        return saveSpreadsheetConfigLocal(config);
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan konfigurasi spreadsheet.');
      }
      setSpreadsheetConfig(data.spreadsheetConfig ?? null);
      return data.spreadsheetConfig as SpreadsheetConfig | null;
    },
    [activateLocalMode, saveSpreadsheetConfigLocal]
  );

  const importReportsLocal = useCallback(
    (importedReports: DailyReport[]): number => {
      const store = readLocalStore();
      const nextReports = [...store.reports];
      let upserted = 0;

      for (const r of importedReports) {
        if (!r.id || !r.tanggal || !Array.isArray(r.kegiatan)) continue;
        const idx = nextReports.findIndex((existing) => existing.id === r.id);
        if (idx >= 0) {
          nextReports[idx] = r;
        } else {
          nextReports.push(r);
        }
        upserted++;
      }

      nextReports.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
      const nextLogs: ActivityLogEntry[] = [
        {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
          actorName: userRef.current.name,
          actorRole: userRef.current.role,
          action: 'Muat Ulang dari Google Sheets',
          detail: `${upserted} laporan harian disinkronkan dari spreadsheet`,
        },
        ...store.logs,
      ].slice(0, 100);

      const nextStore: StoreData = {
        ...store,
        reports: nextReports,
        logs: nextLogs,
      };
      broadcastLocalUpdate(nextStore);
      applyStoreState(nextStore);
      return upserted;
    },
    [applyStoreState, broadcastLocalUpdate]
  );

  const importReports = useCallback(
    async (importedReports: DailyReport[]) => {
      if (modeRef.current === 'local') {
        return importReportsLocal(importedReports);
      }
      const res = await fetch('/api/reports/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reports: importedReports,
          actorName: userRef.current.name,
          actorRole: userRef.current.role,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        activateLocalMode();
        return importReportsLocal(importedReports);
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengimpor data dari spreadsheet.');
      }
      return data.importedCount as number;
    },
    [activateLocalMode, importReportsLocal]
  );

  return {
    reports,
    logs,
    onlineUsers,
    spreadsheetConfig,
    loading,
    error,
    connectionState,
    saveReport,
    deleteReport,
    uploadImage,
    saveSpreadsheetConfig,
    importReports,
    refresh: fetchInitialState,
  };
}
