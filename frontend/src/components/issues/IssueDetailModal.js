// components/issues/IssueDetailModal.js
import React, { useEffect } from "react";
import {
  User,
  Calendar,
  MapPin,
  Vote,
  XCircle,
  Clock,
  CheckCircle,
} from "lucide-react";
import PriorityBadge from "../common/PriorityBadge";
import VoteBar from "./VoteBar";
import ReviewBanner from "./ReviewBanner";
import Timeline from "./Timeline";
import { getCategoryColor, getStatusColor } from "../../utils/helpers";
import { imageSrc } from "../../utils/constants";

function IssueDetailModal({ issue, onClose, onVote, onDispute, onUnvote }) {
  // Esc closes the modal; lock page scroll behind it
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const getStatusIcon = (status) => {
    switch (status) {
      case "Pending":
        return <Clock className="h-4 w-4 text-yellow-600" />;
      case "In Progress":
        return (
          <div className="h-4 w-4 rounded-full bg-blue-500 animate-pulse" />
        );
      case "Resolved":
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      default:
        return null;
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-3 sm:p-4 z-50"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="Issue details"
    >
      <div className="bg-white rounded-xl max-w-2xl w-full modal-panel">
        <div className="flex-shrink-0 bg-white border-b p-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">Issue Details</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-2 hover:bg-gray-100 rounded-lg transition"
          >
            <XCircle className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 modal-body">
          <div className="mb-6">
            <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2">
              {issue.title}
            </h3>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <PriorityBadge priority={issue.priority} score={issue.priorityScore} />
              {issue.aiSummary && <span className="text-xs text-gray-500">AI summary: {issue.aiSummary}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600">
              <span className="flex items-center">
                <User className="h-4 w-4 mr-1" />
                {issue.userName}
              </span>
              <span className="flex items-center">
                <Calendar className="h-4 w-4 mr-1" />
                {new Date(issue.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <p className="text-sm font-medium text-gray-500 mb-1">Category</p>
              <span
                className={`inline-block px-3 py-1 rounded-full text-sm font-medium border ${getCategoryColor(
                  issue.category
                )}`}
              >
                {issue.category}
              </span>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 mb-1">Status</p>
              <span
                className={`inline-flex items-center space-x-1 px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor(
                  issue.status
                )}`}
              >
                {getStatusIcon(issue.status)}
                <span>{issue.status}</span>
              </span>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 mb-1">Location</p>
              <p className="text-gray-900 flex items-center">
                <MapPin className="h-4 w-4 mr-1" />
                {issue.location}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 mb-1">Votes</p>
              <p className="text-gray-900 font-semibold">{issue.voteCount}</p>
            </div>
          </div>

          <div className="mb-6">
            <h4 className="text-lg font-semibold text-gray-900 mb-2">
              Description
            </h4>
            <p className="text-gray-700 whitespace-pre-wrap">
              {issue.description}
            </p>
          </div>

          {issue.imageUrl && (
            <div className="mb-6">
              <h4 className="text-lg font-semibold text-gray-900 mb-2">
                Attached Image
              </h4>
              <img
                src={imageSrc(issue.imageUrl)}
                alt="Issue"
                className="modal-image rounded-lg"
              />
            </div>
          )}

          <Timeline history={issue.history} />
          <ReviewBanner issue={issue} showReasons />
          <div className="flex justify-center">
            <VoteBar issue={issue} size="lg" onSupport={onVote} onDispute={onDispute} onRetract={onUnvote} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default IssueDetailModal