// components/issues/ReviewBanner.js - shown when the community has disputed a report
import React from "react";
import { ShieldAlert } from "lucide-react";

export default function ReviewBanner({ issue, showReasons = false }) {
  const reasons = Object.entries(issue.disputeReasons || {});
  if (!issue.needsReview && !(showReasons && issue.isOwner && reasons.length)) return null;
  return (
    <div className={`rounded-lg border p-3 mb-4 text-sm flex items-start gap-2 ${issue.needsReview ? "bg-yellow-50 border-yellow-300 text-yellow-900" : "bg-gray-50 border-gray-200 text-gray-700"}`} role="note">
      <ShieldAlert className="h-4 w-4 mt-0.5 flex-shrink-0" />
      <div>
        {issue.needsReview ? (
          <p className="font-medium">Under review: {issue.disputeCount} people disputed this report. It's ranked lower until it's checked.</p>
        ) : (
          <p className="font-medium">Some people disputed this report.</p>
        )}
        {showReasons && reasons.length > 0 && (
          <p className="mt-1 text-xs opacity-90">
            {reasons.map(([r, n]) => `${r} (${n})`).join(" · ")}
          </p>
        )}
      </div>
    </div>
  );
}
