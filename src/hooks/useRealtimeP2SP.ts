import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ActivityLogEntry,
  AppStatePayload,
  DailyReport,
  SpreadsheetConfig,
  TeamUser,
} from '../types/p2sp.ts';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting';

export function useRealtimeP2SP(currentUser: TeamUser) {
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<TeamUser[]>([]);
  const [spreadsheetConfig, setSpreadsheetConfig] = useState<SpreadsheetConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const userRef = useRef<TeamUser>(currentUser);
  userRef.current = currentUser;

  const fetchInitialState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('Gagal memuat data proyek.');
      const data = (await res.json()) as AppStatePayload;
      setReports(data.reports || []);
      setLogs(data.logs || []);
      setOnlineUsers(data.onlineUsers || []);
      setSpreadsheetConfig(data.spreadsheetConfig ?? null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan koneksi.');
    } finally {
      setLoading(false);
    }
  }, []);

  const connectWebSocket = useCallback(() => {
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

  useEffect(() => {
    fetchInitialState();
    connectWebSocket();

    return () => {
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [fetchInitialState, connectWebSocket]);

  // Broadcast updated identity when user switches role
  useEffect(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'presence:identify',
          payload: currentUser,
        })
      );
    }
  }, [currentUser]);

  const saveReport = useCallback(async (report: Partial<DailyReport>): Promise<DailyReport> => {
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menyimpan laporan.');
    }
    return data.report as DailyReport;
  }, []);

  const deleteReport = useCallback(
    async (id: string) => {
      const params = new URLSearchParams({
        actorName: userRef.current.name,
        actorRole: userRef.current.role,
      });
      const res = await fetch(`/api/reports/${encodeURIComponent(id)}?${params.toString()}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghapus laporan.');
      }
    },
    []
  );

  const uploadImage = useCallback(async (dataUrl: string, filename: string): Promise<string> => {
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl, filename }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal mengunggah gambar.');
    }
    return data.url as string;
  }, []);

  const saveSpreadsheetConfig = useCallback(async (config: SpreadsheetConfig | null) => {
    const res = await fetch('/api/spreadsheet-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        config,
        actorName: userRef.current.name,
        actorRole: userRef.current.role,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menyimpan konfigurasi spreadsheet.');
    }
    setSpreadsheetConfig(data.spreadsheetConfig ?? null);
    return data.spreadsheetConfig as SpreadsheetConfig | null;
  }, []);

  const importReports = useCallback(async (importedReports: DailyReport[]) => {
    const res = await fetch('/api/reports/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reports: importedReports,
        actorName: userRef.current.name,
        actorRole: userRef.current.role,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal mengimpor data dari spreadsheet.');
    }
    return data.importedCount as number;
  }, []);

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
