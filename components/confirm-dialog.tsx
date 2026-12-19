"use client";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  pending = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div className="exam-modal-backdrop" role="presentation" onClick={onCancel}>
      <div
        className="exam-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="exam-confirm-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="exam-confirm-title">{title}</h2>
        <p>{message}</p>
        <div className="exam-modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={pending}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending}
            onClick={onConfirm}
          >
            {pending ? "Submitting..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
