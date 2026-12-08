// components/issues/Timeline.js - who changed what, and when
import React from "react";

const DOT = { Pending: "bg-yellow-400", "In Progress": "bg-blue-500", Resolved: "bg-green-500" };

export default function Timeline({ history }) {
  if (!history || history.length === 0) return null;
  return (
    <div className="mb-6">
      <h4 className="text-lg font-semibold text-gray-900 mb-3">Timeline</h4>
      <ol className="border-l-2 border-gray-200 ml-2 space-y-4">
        {history.map((h, i) => (
          <li key={i} className="ml-4 relative">
            <span className={`absolute -left-6 top-1 h-3 w-3 rounded-full border-2 border-white ${DOT[h.status] || "bg-gray-400"}`} />
            <p className="text-sm font-medium text-gray-900">
              {h.event === "reported" ? "Reported" : h.event === "review" ? "Reviewed by admin" : `Marked ${h.status}`}
              {h.by && <span className="font-normal text-gray-500"> by {h.by}</span>}
            </p>
            {h.note && h.event !== "reported" && <p className="text-sm text-gray-600">{h.note}</p>}
            <p className="text-xs text-gray-400">{new Date(h.at).toLocaleString()}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
