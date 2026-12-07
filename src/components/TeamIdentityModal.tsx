import { useState } from 'react';
import { X } from 'lucide-react';
import { TEAM_ROLES } from '../data/rabData.ts';
import type { TeamUser } from '../types/p2sp.ts';

interface TeamIdentityModalProps {
  isOpen: boolean;
  currentUser: TeamUser;
  onSave: (user: TeamUser) => void;
  onClose: () => void;
}

export function TeamIdentityModal({
  isOpen,
  currentUser,
  onSave,
  onClose,
}: TeamIdentityModalProps) {
  const [name, setName] = useState(currentUser.name);
  const [role, setRole] = useState(currentUser.role);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: currentUser.id,
      name: name.trim(),
      role: role.trim() || 'Tim P2SP',
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 no-print">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display font-semibold text-base text-slate-900">
            Identitas Anggota Tim P2SP
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <div className="text-xs font-medium text-slate-600 mb-2">
              Pilih Peran Resmi P2SP / Sekolah
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {TEAM_ROLES.map((preset) => {
                const selected = name === preset.name && role === preset.role;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setName(preset.name);
                      setRole(preset.role);
                    }}
                    className={`flex items-center justify-between px-3 py-2 text-left text-xs rounded-lg border transition-colors ${
                      selected
                        ? 'bg-sky-50 border-sky-300 text-sky-900 font-semibold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{preset.name}</span>
                    <span className="text-slate-500 font-normal">{preset.role}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Lengkap
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                placeholder="Nama pelapor atau pengawas"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jabatan / Peran Tim
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                placeholder="Contoh: Tim Teknis (Pengawas)"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800"
            >
              Simpan Identitas
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
