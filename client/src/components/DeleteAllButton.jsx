import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { Button, InlineAlert, Input, Modal } from './UI';

export default function DeleteAllButton({
  sectionName,
  endpoint,
  disabled = false,
  onSuccess,
  onError,
}) {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [localError, setLocalError] = useState('');

  async function handleConfirm(e) {
    e.preventDefault();
    if (confirmText.trim() !== 'DELETE') return;
    setDeleting(true);
    setLocalError('');
    try {
      const res = await api.delete(endpoint, { confirm: 'DELETE' });
      setOpen(false);
      setConfirmText('');
      if (onSuccess) {
        await onSuccess(res.deletedCount ?? 0);
      }
    } catch (err) {
      const msg = err.message || `Failed to delete records in ${sectionName}`;
      setLocalError(msg);
      if (onError) onError(msg);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        title="Delete All Records"
        aria-label="Delete All Records"
        onClick={() => {
          setConfirmText('');
          setLocalError('');
          setOpen(true);
        }}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-soft-border bg-transparent text-muted-text transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Trash2 className="h-4 w-4" />
      </button>

      <Modal
        open={open}
        onClose={() => !deleting && setOpen(false)}
        title="Delete All Records?"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConfirm} className="space-y-4 text-sm">
          <p className="leading-relaxed text-charcoal">
            Are you sure you want to permanently delete all records in{' '}
            <strong className="text-heading-ink">{sectionName}</strong>? This action cannot be undone.
          </p>

          {localError && <InlineAlert type="error" message={localError} />}

          <Input
            label='Type "DELETE" to confirm'
            placeholder="DELETE"
            autoComplete="off"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              disabled={deleting}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <button
              type="submit"
              disabled={deleting || confirmText.trim() !== 'DELETE'}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {deleting ? 'Deleting...' : 'Delete All'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
