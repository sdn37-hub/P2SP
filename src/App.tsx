import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { DashboardOverview } from './components/DashboardOverview.tsx';
import { DailyReportForm } from './components/DailyReportForm.tsx';
import { P2spReportPreview } from './components/P2spReportPreview.tsx';
import { RabExplorer } from './components/RabExplorer.tsx';
import { type NavView, Sidebar } from './components/Sidebar.tsx';
import { SpreadsheetSyncPanel } from './components/SpreadsheetSyncPanel.tsx';
import { TeamIdentityModal } from './components/TeamIdentityModal.tsx';
import { TopBar } from './components/TopBar.tsx';
import { useRealtimeP2SP } from './hooks/useRealtimeP2SP.ts';
import {
  clearCachedAccessToken,
  googleSignIn,
  googleSignOut,
  initGoogleAuth,
} from './services/googleSheetsAuth.ts';
import { syncAllDataToSpreadsheet } from './services/googleSheetsService.ts';
import type { TeamUser } from './types/p2sp.ts';
import { computeProjectProgress } from './utils/format.ts';

function getStoredUser(): TeamUser {
  try {
    const raw = localStorage.getItem('p2sp_team_user');
    if (raw) {
      const parsed = JSON.parse(raw) as TeamUser;
      if (parsed.name && parsed.role) return parsed;
    }
  } catch {
    // ignore storage read error
  }
  return {
    id: `member-${Math.random().toString(36).slice(2, 8)}`,
    name: 'Dodi Wijaya',
    role: 'Ketua P2SP',
  };
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<TeamUser>(getStoredUser);
  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userModalOpen, setUserModalOpen] = useState(false);

  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [selectedPreviewId, setSelectedPreviewId] = useState<string | null>(null);
  const [rabScopeFilter, setRabScopeFilter] = useState<string>('all');
  const [prefillItem, setPrefillItem] = useState<{ scopeId: string; rabItemId: string } | null>(
    null
  );

  // Google Sheets OAuth & in-memory token state
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [googleAuthError, setGoogleAuthError] = useState<string | null>(null);
  const [pendingPostSaveSync, setPendingPostSaveSync] = useState(false);
  const [syncingAfterSave, setSyncingAfterSave] = useState(false);

  const {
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
  } = useRealtimeP2SP(currentUser);

  const summary = useMemo(() => computeProjectProgress(reports), [reports]);

  useEffect(() => {
    const unsub = initGoogleAuth(
      (user, token) => {
        setGoogleUser(user);
        setAccessToken(token);
      },
      (user) => {
        setGoogleUser(user);
        setAccessToken(null);
      }
    );
    return () => unsub();
  }, []);

  const handleGoogleLogin = async (): Promise<string | null> => {
    setIsLoggingIn(true);
    setGoogleAuthError(null);
    try {
      const res = await googleSignIn();
      setGoogleUser(res.user);
      setAccessToken(res.accessToken);
      return res.accessToken;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.';
      if (msg.includes('popup-blocked')) {
        setGoogleAuthError(
          'Pop-up login Google diblokir browser. Izinkan pop-up untuk situs ini lalu coba lagi.'
        );
      } else if (msg.includes('popup-closed-by-user')) {
        setGoogleAuthError('Jendela login Google ditutup sebelum proses selesai.');
      } else if (msg.includes('unauthorized-domain')) {
        setGoogleAuthError(
          `Domain ${window.location.hostname} belum didaftarkan di Authorized Domains Firebase Authentication. Tambahkan domain tersebut di Firebase Console agar login Google Sheets aktif di Vercel.`
        );
      } else {
        setGoogleAuthError(msg);
      }
      return null;
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    await googleSignOut();
    setGoogleUser(null);
    setAccessToken(null);
  };

  const handleAuthExpired = () => {
    clearCachedAccessToken();
    setAccessToken(null);
  };

  const handleConfirmPostSaveSync = async () => {
    if (!spreadsheetConfig || !accessToken) {
      setPendingPostSaveSync(false);
      return;
    }
    setSyncingAfterSave(true);
    try {
      const meta = await syncAllDataToSpreadsheet(
        accessToken,
        spreadsheetConfig.spreadsheetId,
        reports,
        summary
      );
      await saveSpreadsheetConfig({
        spreadsheetId: meta.spreadsheetId,
        title: meta.title,
        spreadsheetUrl: meta.spreadsheetUrl,
        lastSyncedAt: new Date().toISOString(),
      });
      setPendingPostSaveSync(false);
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_EXPIRED') {
        handleAuthExpired();
      }
      setPendingPostSaveSync(false);
      setActiveView('sheets');
    } finally {
      setSyncingAfterSave(false);
    }
  };

  const handleSaveUser = (user: TeamUser) => {
    setCurrentUser(user);
    try {
      localStorage.setItem('p2sp_team_user', JSON.stringify(user));
    } catch {
      // ignore storage error
    }
  };

  const handleOpenCreateReport = () => {
    setEditingReportId(null);
    setPrefillItem(null);
    setActiveView('input');
  };

  const handleOpenEditReport = (reportId: string) => {
    setEditingReportId(reportId);
    setPrefillItem(null);
    setActiveView('input');
  };

  const handleOpenPreview = (reportId: string) => {
    setSelectedPreviewId(reportId);
    setActiveView('p2sp');
  };

  const handleOpenRabScope = (scopeId: string) => {
    setRabScopeFilter(scopeId);
    setActiveView('rab');
  };

  const handleLogRabItem = (scopeId: string, rabItemId: string) => {
    setEditingReportId(null);
    setPrefillItem({ scopeId, rabItemId });
    setActiveView('input');
  };

  const editingReport = editingReportId
    ? reports.find((r) => r.id === editingReportId) || null
    : null;

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeView={activeView}
        onSelectView={(view) => {
          if (view === 'input') {
            setEditingReportId(null);
            setPrefillItem(null);
          }
          setActiveView(view);
        }}
        currentUser={currentUser}
        onOpenUserModal={() => setUserModalOpen(true)}
        onlineUsers={onlineUsers}
        connectionState={connectionState}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeView={activeView}
          onSelectView={(view) => {
            if (view === 'input') {
              setEditingReportId(null);
              setPrefillItem(null);
            }
            setActiveView(view);
          }}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {(error || googleAuthError) && (
            <div className="mb-4 p-3.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg no-print">
              {googleAuthError || error}
            </div>
          )}

          {activeView === 'dashboard' && (
            <DashboardOverview
              summary={summary}
              reports={reports}
              logs={logs}
              spreadsheetConfig={spreadsheetConfig}
              loading={loading}
              onCreateReport={handleOpenCreateReport}
              onEditReport={handleOpenEditReport}
              onPreviewP2sp={handleOpenPreview}
              onOpenRabScope={handleOpenRabScope}
              onOpenSheets={() => setActiveView('sheets')}
            />
          )}

          {activeView === 'input' && (
            <DailyReportForm
              key={editingReport?.id || prefillItem?.rabItemId || 'new-report'}
              existingReport={editingReport}
              prefillItem={prefillItem}
              currentUser={currentUser}
              summary={summary}
              onSave={saveReport}
              onDelete={deleteReport}
              onUploadImage={uploadImage}
              onSavedSuccess={(savedId) => {
                setEditingReportId(null);
                setPrefillItem(null);
                setSelectedPreviewId(savedId);
                setActiveView('p2sp');
                if (spreadsheetConfig && accessToken) {
                  setPendingPostSaveSync(true);
                }
              }}
              onCancel={() => {
                setEditingReportId(null);
                setPrefillItem(null);
                setActiveView('dashboard');
              }}
            />
          )}

          {activeView === 'rab' && (
            <RabExplorer
              key={rabScopeFilter}
              summary={summary}
              initialScopeId={rabScopeFilter}
              onLogItemProgress={handleLogRabItem}
            />
          )}

          {activeView === 'p2sp' && (
            <P2spReportPreview
              reports={reports}
              selectedReportId={selectedPreviewId}
              onSelectReport={setSelectedPreviewId}
              onEditReport={handleOpenEditReport}
              summary={summary}
            />
          )}

          {activeView === 'sheets' && (
            <SpreadsheetSyncPanel
              googleUser={googleUser}
              accessToken={accessToken}
              isLoggingIn={isLoggingIn}
              onGoogleLogin={handleGoogleLogin}
              onGoogleLogout={handleGoogleLogout}
              onAuthExpired={handleAuthExpired}
              spreadsheetConfig={spreadsheetConfig}
              onSaveConfig={saveSpreadsheetConfig}
              reports={reports}
              summary={summary}
              onImportReports={importReports}
            />
          )}
        </main>
      </div>

      <TeamIdentityModal
        isOpen={userModalOpen}
        currentUser={currentUser}
        onSave={handleSaveUser}
        onClose={() => setUserModalOpen(false)}
      />

      {/* Explicit Confirmation Modal for Syncing After Daily Report Save */}
      {pendingPostSaveSync && spreadsheetConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 no-print">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-slate-900">
                Perbarui Google Sheets?
              </h3>
            </div>
            <div className="p-5 space-y-2 text-xs text-slate-700">
              <p>
                Laporan harian telah tersimpan di server. Apakah Anda ingin langsung menyimpan pembaruan ke Google Sheets{' '}
                <span className="font-semibold text-slate-900">
                  "{spreadsheetConfig.title}"
                </span>
                ?
              </p>
              <p className="text-slate-500">
                Tab Laporan_Harian, Kegiatan_Harian, Rekap_Progres_RAB, dan Rincian_Item_RAB akan diperbarui.
              </p>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={syncingAfterSave}
                onClick={() => setPendingPostSaveSync(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
              >
                Nanti Saja
              </button>
              <button
                type="button"
                disabled={syncingAfterSave}
                onClick={handleConfirmPostSaveSync}
                className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 disabled:opacity-60"
              >
                {syncingAfterSave ? 'Menyimpan...' : 'Ya, Simpan ke Sheets'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
