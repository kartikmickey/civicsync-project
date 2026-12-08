// pages/Admin.js - moderation for admins: review disputed reports, manage every issue's status
import React, { useState, useEffect, useCallback } from "react";
import { ShieldCheck, ShieldAlert, Trash2, CheckCircle, Loader2 } from "lucide-react";
import { issuesAPI, adminAPI } from "../utils/api";
import { STATUSES } from "../utils/constants";
import { getStatusColor, timeSince } from "../utils/helpers";
import PriorityBadge from "../components/common/PriorityBadge";
import { AdminSkeleton } from "../components/common/Skeleton";
import ConfirmDialog from "../components/common/ConfirmDialog";

export default function Admin({ showNotification }) {
  const [queue, setQueue] = useState([]);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [tab, setTab] = useState("review");
  const [confirmRemove, setConfirmRemove] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [q, all] = await Promise.all([adminAPI.reviewQueue(), issuesAPI.getAll({ limit: 100, sortBy: "priority" })]);
      if (q.ok) setQueue((await q.json()).issues);
      if (all.ok) setIssues((await all.json()).issues);
    } catch {
      showNotification("Failed to load admin data", "error");
    } finally {
      setLoading(false);
    }
  }, [showNotification]);

  useEffect(() => { load(); }, [load]);

  const act = async (id, fn, okMsg) => {
    setBusyId(id);
    try {
      const res = await fn();
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showNotification(okMsg);
        await load();
      } else {
        showNotification(data.error || "Action failed", "error");
      }
    } catch {
      showNotification("Action failed", "error");
    } finally {
      setBusyId(null);
    }
  };

  const changeStatus = (issue, status) => {
    const note = status === "Resolved" ? window.prompt("Add a short note for the timeline (optional):", "") : "";
    if (note === null) return; // cancelled
    act(issue.id, () => issuesAPI.updateStatus(issue.id, status, note || ""), `Marked ${status}`);
  };

  const remove = (issue) => setConfirmRemove(issue);
  const doRemove = async () => {
    await act(confirmRemove.id, () => adminAPI.removeIssue(confirmRemove.id), "Report removed");
    setConfirmRemove(null);
  };

  if (loading) return <AdminSkeleton />;

  const open = issues.filter((i) => i.status !== "Resolved").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center">
          <ShieldCheck className="h-6 w-6 mr-2 text-purple-600" /> Admin
        </h2>
        <button onClick={load} className="text-sm text-blue-600 hover:text-blue-700 font-medium">Refresh</button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Needs review" value={queue.filter((q) => q.needsReview).length} tone="amber" />
        <Stat label="Open issues" value={open} tone="blue" />
        <Stat label="Resolved" value={issues.length - open} tone="green" />
      </div>

      <div className="flex gap-2 border-b">
        {[["review", `Review queue (${queue.length})`], ["manage", `All issues (${issues.length})`]].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} aria-pressed={tab === id}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${tab === id ? "border-purple-600 text-purple-700" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === "review" && (
        queue.length === 0 ? (
          <Empty icon={CheckCircle} text="Nothing to review" sub="No report has been disputed." />
        ) : (
          <div className="space-y-4">
            {queue.map((issue) => (
              <div key={issue.id} className={`bg-white rounded-xl shadow-sm p-4 sm:p-6 border-l-4 ${issue.needsReview ? "border-yellow-400" : "border-gray-200"}`}>
                <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                  <h3 className="font-semibold text-gray-900">{issue.title}</h3>
                  <div className="flex gap-2">
                    {issue.needsReview && <span className="inline-flex items-center text-xs bg-yellow-100 text-yellow-800 border border-yellow-300 px-2.5 py-1 rounded-full"><ShieldAlert className="h-3 w-3 mr-1" />Under review</span>}
                    <PriorityBadge priority={issue.priority} score={issue.priorityScore} />
                  </div>
                </div>
                <p className="text-sm text-gray-700 mb-3 line-clamp-2">{issue.description}</p>
                <p className="text-xs text-gray-500 mb-3">
                  Reported by {issue.reporterName} ({issue.reporterEmail}) · {timeSince(issue.createdAt)} · {issue.location}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm mb-4">
                  <span className="text-green-700">{issue.voteCount} support</span>
                  <span className="text-red-700">{issue.disputeCount} disputes</span>
                  {Object.entries(issue.disputeReasons || {}).map(([r, n]) => (
                    <span key={r} className="text-xs bg-red-50 text-red-700 px-2 py-0.5 rounded-full">{r} ({n})</span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button disabled={busyId === issue.id} onClick={() => act(issue.id, () => adminAPI.dismissDisputes(issue.id), "Disputes cleared - report kept")}
                    className="flex items-center px-4 py-2 text-sm rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-60">
                    {busyId === issue.id ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <CheckCircle className="h-4 w-4 mr-1" />}Keep report
                  </button>
                  <button disabled={busyId === issue.id} onClick={() => remove(issue)}
                    className="flex items-center px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-60">
                    <Trash2 className="h-4 w-4 mr-1" />Remove report
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === "manage" && (
        <div className="space-y-3">
          {issues.map((issue) => (
            <div key={issue.id} className="bg-white rounded-xl shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1" style={{ minWidth: "200px" }}>
                <p className="font-medium text-gray-900 truncate">{issue.title}</p>
                <p className="text-xs text-gray-500 truncate">{issue.category} · {issue.location} · {issue.voteCount} support{issue.disputeCount > 0 && ` · ${issue.disputeCount} disputes`}</p>
              </div>
              <PriorityBadge priority={issue.priority} score={issue.priorityScore} />
              <select value={issue.status} disabled={busyId === issue.id} onChange={(e) => changeStatus(issue, e.target.value)}
                aria-label={`Status of ${issue.title}`}
                className={`text-sm rounded-lg border px-3 py-2 ${getStatusColor(issue.status)}`}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <button disabled={busyId === issue.id} onClick={() => remove(issue)} aria-label={`Remove ${issue.title}`}
                className="p-2 text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-60"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmRemove)}
        title="Remove this report?"
        message={confirmRemove ? `"${confirmRemove.title}" will be deleted permanently, with its photo and votes.` : ""}
        confirmLabel="Remove" busyLabel="Removing..."
        busy={Boolean(confirmRemove) && busyId === confirmRemove.id}
        onConfirm={doRemove}
        onCancel={() => setConfirmRemove(null)}
      />
    </div>
  );
}

const TONES = { amber: "bg-yellow-50 text-yellow-800", blue: "bg-blue-50 text-blue-800", green: "bg-green-50 text-green-800" };
function Stat({ label, value, tone }) {
  return (
    <div className={`rounded-xl p-3 sm:p-4 ${TONES[tone]}`}>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs sm:text-sm">{label}</p>
    </div>
  );
}
function Empty({ icon: Icon, text, sub }) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-12 text-center">
      <Icon className="h-12 w-12 mx-auto text-green-500 mb-3" />
      <p className="text-lg font-medium text-gray-900">{text}</p>
      <p className="text-gray-600">{sub}</p>
    </div>
  );
}
