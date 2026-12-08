// components/issues/VoteBar.js
// Support / Dispute controls. Click a vote again to retract it. Dispute asks for a reason.
import React, { useState, useEffect, useRef } from "react";
import { ThumbsUp, Flag, X, Loader2 } from "lucide-react";
import { DISPUTE_REASONS } from "../../utils/constants";

export default function VoteBar({ issue, onSupport, onDispute, onRetract, size = "sm" }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  const supported = issue.myVote === "support";
  const disputed = issue.myVote === "dispute";
  const pad = size === "lg" ? "px-5 py-3" : "px-3 py-2";

  // Close the reason menu when clicking elsewhere
  useEffect(() => {
    if (!open) return;
    const off = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", off);
    return () => document.removeEventListener("mousedown", off);
  }, [open]);

  const run = async (fn) => {
    setBusy(true);
    try { await fn(); } finally { setBusy(false); }
  };

  return (
    <div className="flex flex-wrap items-center gap-2" ref={ref}>
      <button
        type="button"
        disabled={busy}
        onClick={() => run(() => (supported ? onRetract(issue.id) : onSupport(issue.id)))}
        aria-pressed={supported}
        title={supported ? "Click to remove your support" : "This is a real problem"}
        className={`flex items-center gap-2 ${pad} rounded-lg transition font-medium text-sm disabled:opacity-60 ${
          supported ? "bg-green-100 text-green-700 hover:bg-green-200" : "bg-blue-50 text-blue-600 hover:bg-blue-100"
        }`}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ThumbsUp className="h-4 w-4" />}
        <span>{issue.voteCount}</span>
        <span>{supported ? "Supported" : "Support"}</span>
      </button>

      {!issue.isOwner && (
        <div className="relative">
          <button
            type="button"
            disabled={busy}
            onClick={() => (disputed ? run(() => onRetract(issue.id)) : setOpen((o) => !o))}
            aria-haspopup="menu"
            aria-expanded={open}
            title={disputed ? "Click to withdraw your dispute" : "Report this as wrong, fake or already fixed"}
            className={`flex items-center gap-2 ${pad} rounded-lg transition font-medium text-sm disabled:opacity-60 ${
              disputed ? "bg-red-100 text-red-700 hover:bg-red-200" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flag className="h-4 w-4" />}
            <span>{issue.disputeCount > 0 ? issue.disputeCount : ""}</span>
            <span>{disputed ? "Disputed" : "Dispute"}</span>
          </button>

          {open && (
            <div role="menu" className="absolute left-0 bottom-full mb-2 sm:bottom-auto sm:top-full sm:mt-2 sm:mb-0 z-30 w-64 bg-white border border-gray-200 rounded-xl shadow-xl p-2">
              <div className="flex items-center justify-between px-2 py-1">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Why is this wrong?</p>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="text-gray-400 hover:text-gray-600"><X className="h-4 w-4" /></button>
              </div>
              {DISPUTE_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  role="menuitem"
                  onClick={() => { setOpen(false); run(() => onDispute(issue.id, r)); }}
                  className="w-full text-left text-sm px-3 py-2 rounded-lg hover:bg-red-50 text-gray-800"
                >
                  {r}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
