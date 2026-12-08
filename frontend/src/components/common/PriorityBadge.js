// components/common/PriorityBadge.js
import React from "react";
import { Flame, AlertTriangle, ArrowUp, Minus } from "lucide-react";

const STYLES = {
  Critical: { cls: "bg-red-100 text-red-800 border-red-300", Icon: Flame },
  High: { cls: "bg-orange-100 text-orange-800 border-orange-300", Icon: AlertTriangle },
  Medium: { cls: "bg-yellow-100 text-yellow-800 border-yellow-300", Icon: ArrowUp },
  Low: { cls: "bg-gray-100 text-gray-700 border-gray-300", Icon: Minus },
};

export default function PriorityBadge({ priority, score, className = "" }) {
  if (!priority) return null;
  const { cls, Icon } = STYLES[priority] || STYLES.Low;
  return (
    <span
      title={score != null ? `AI priority score: ${score}/100` : undefined}
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${cls} ${className}`}
    >
      <Icon className="h-3 w-3 mr-1" aria-hidden="true" />
      {priority}
    </span>
  );
}
