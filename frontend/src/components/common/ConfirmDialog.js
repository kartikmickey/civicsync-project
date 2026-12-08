// components/common/ConfirmDialog.js - confirmation that shows progress while the action runs
import React, { useEffect } from "react";
import { Loader2, AlertTriangle } from "lucide-react";

export default function ConfirmDialog({
  open, title, message, confirmLabel = "Delete", busyLabel = "Deleting...", busy = false, danger = true, onConfirm, onCancel,
}) {
  // Esc cancels, but not while the action is running
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && !busy && onCancel();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onCancel()}
      role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-msg"
    >
      <div className="bg-white rounded-xl max-w-sm w-full p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <div className={`p-2 rounded-full flex-shrink-0 ${danger ? "bg-red-100 text-red-600" : "bg-blue-100 text-blue-600"}`}>
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 id="confirm-title" className="text-lg font-semibold text-gray-900">{title}</h3>
            <p id="confirm-msg" className="text-sm text-gray-600 mt-1">{message}</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onCancel} disabled={busy}
            className="px-4 py-2 text-gray-700 rounded-lg hover:bg-gray-100 disabled:opacity-50">Cancel</button>
          <button type="button" onClick={onConfirm} disabled={busy} autoFocus
            className={`px-4 py-2 rounded-lg text-white flex items-center disabled:opacity-80 ${danger ? "bg-red-600 hover:bg-red-700" : "bg-blue-600 hover:bg-blue-700"}`}>
            {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
