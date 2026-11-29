import React, { useEffect } from 'react';

interface ConfirmActionDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  variant?: 'danger' | 'primary';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmActionDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  variant = 'primary',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmActionDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const isDanger = variant === 'danger';

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-action-dialog-title"
      aria-describedby="confirm-action-dialog-desc"
      data-testid="confirm-action-dialog"
      className="fixed inset-0 z-[110] flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label={cancelLabel}
        onClick={() => !busy && onCancel()}
        className="fixed inset-0 bg-primary/45 backdrop-blur-sm cursor-pointer"
      />
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-[380px] bg-surface-container-lowest rounded-3xl p-space-md shadow-2xl border border-outline-variant/25 flex flex-col gap-3.5"
      >
        <div className="flex items-start gap-3">
          <span
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
              isDanger
                ? 'bg-error-container text-on-error-container'
                : 'bg-secondary-fixed text-secondary'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]">
              {isDanger ? 'warning' : 'help'}
            </span>
          </span>
          <div className="flex flex-col gap-1 min-w-0 flex-1">
            <h3
              id="confirm-action-dialog-title"
              className="font-title-md text-title-md text-on-surface leading-snug"
            >
              {title}
            </h3>
            <p
              id="confirm-action-dialog-desc"
              className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed"
            >
              {message}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            data-testid="confirm-action-cancel-btn"
            disabled={busy}
            onClick={onCancel}
            className="flex-1 h-11 rounded-xl bg-surface-container text-on-surface hover:bg-surface-container-high font-label-lg text-label-lg cursor-pointer transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            data-testid="confirm-action-confirm-btn"
            disabled={busy}
            onClick={onConfirm}
            className={`flex-1 h-11 rounded-xl font-label-lg text-label-lg cursor-pointer transition-opacity hover:opacity-95 ${
              isDanger ? 'bg-error text-on-error' : 'bg-primary text-on-primary'
            }`}
          >
            {busy ? '...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
