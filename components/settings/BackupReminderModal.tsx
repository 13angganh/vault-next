'use client';

/**
 * Vault Next — BackupReminderModal
 * Sesi B: refactor pakai Button primitive.
 */

import { useEffect, useState, useCallback } from 'react';
import { useAppStore }          from '@/lib/store/appStore';
import { lsSet, lsGetNum, LS_BACKUP, LS_BKPDISM, LS_BKPIVL } from '@/lib/storage';
import { useFocusTrap }         from '@/lib/hooks/useFocusTrap';
import { DatabaseBackup }       from 'lucide-react';
import { Button }               from '@/components/ui/primitives';

interface BackupReminderModalProps {
  onOpenBackup: () => void;
}

export function BackupReminderModal({ onOpenBackup }: BackupReminderModalProps) {
  const [visible, setVisible]     = useState(false);
  const backupIntervalHrs         = useAppStore((s) => s.backupIntervalHrs);
  const isUnlocked                = useAppStore((s) => s.isUnlocked);
  const hasEntries                = useAppStore((s) => s.vault.length > 0);

  useEffect(() => {
    if (!isUnlocked) return;
    const interval = lsGetNum(LS_BKPIVL, backupIntervalHrs);
    const lastBackup  = lsGetNum(LS_BACKUP, 0);
    // v2.5.0 (audit #19): pengingat "Nonaktif" hanya berlaku SETELAH pernah ada backup. Vault berisi entri yang belum
    // pernah dibackup tetap diingatkan (paling sering sekali sehari) — localStorage bisa terhapus dan isinya ikut hilang.
    if (interval === 0 && !(lastBackup === 0 && hasEntries)) return;
    const lastDismiss = lsGetNum(LS_BKPDISM, 0);
    const now         = Date.now();
    const intervalMs  = interval * 60 * 60 * 1000;
    const overdueMs   = lastBackup === 0 ? 24 * 60 * 60 * 1000 : intervalMs;
    const isOverdue   = (now - lastBackup) > overdueMs;
    const dismissedToday = (now - lastDismiss) < 24 * 60 * 60 * 1000;
    if (isOverdue && !dismissedToday) {
      const timer = setTimeout(() => setVisible(true), 3000);
      return () => clearTimeout(timer);
    }
  }, [isUnlocked, backupIntervalHrs, hasEntries]);

  // v1.7.0: sebelumnya inline, closure baru tiap render → useFocusTrap
  // re-run efeknya tiap kali komponen ini re-render untuk alasan apapun.
  // Tidak ada input teks bebas di modal ini jadi dampaknya kecil, tapi
  // dirapikan sekalian konsisten dengan fix BackupModal/useFocusTrap lain.
  const handleDismiss   = useCallback(() => {
    lsSet(LS_BKPDISM, String(Date.now()));
    setVisible(false);
  }, []);
  const handleBackupNow = useCallback(() => {
    lsSet(LS_BKPDISM, String(Date.now()));
    setVisible(false);
    onOpenBackup();
  }, [onOpenBackup]);

  const trapRef = useFocusTrap<HTMLDivElement>(visible, handleDismiss);
  if (!visible) return null;

  const lastBackupTs  = lsGetNum(LS_BACKUP, 0);
  const lastBackupStr = lastBackupTs === 0
    ? 'Belum pernah'
    : new Date(lastBackupTs).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="modal-overlay backup-reminder-overlay" style={{ zIndex: 'var(--z-top)' }} onClick={handleDismiss}>
      <div
        ref={trapRef}
        className="modal backup-reminder-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="backup-reminder-title"
        aria-describedby="backup-reminder-desc"
        onClick={(e) => e.stopPropagation()}
      >
        {/* v2.0.0 (Tahap 3): hero ikon; deskripsi tidak lagi memakai opacity inline (kontras < 4,5:1) */}
        <span className="backup-reminder__hero" aria-hidden="true"><DatabaseBackup size={30} /></span>
        <h3 className="backup-reminder__title" id="backup-reminder-title">Sudah waktunya backup!</h3>
        <p className="backup-reminder__desc" id="backup-reminder-desc">
          Backup terakhir: <strong>{lastBackupStr}</strong>
        </p>
        <div className="backup-reminder__actions">
          <Button variant="ghost" onClick={handleDismiss}>Nanti saja</Button>
          <Button variant="primary" onClick={handleBackupNow} autoFocus>Backup Sekarang</Button>
        </div>
      </div>
    </div>
  );
}
