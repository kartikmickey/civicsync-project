// components/issues/IssueCard.js
import React from "react";
import { User, Calendar, MapPin, Vote, Camera, Eye } from "lucide-react";
import PriorityBadge from "../common/PriorityBadge";
import VoteBar from "./VoteBar";
import ReviewBanner from "./ReviewBanner";
import {
  timeSince,
  getCategoryColor,
  getStatusColor,
} from "../../utils/helpers";

function IssueCard({ issue, onVote, onDispute, onUnvote, onViewDetails }) {
  return (
    <div className="bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow duration-200">
      <div className="p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 mb-4">
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {issue.title}
            </h3>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600">
              <span className="flex items-center">
                <User className="h-4 w-4 mr-1" />
                {issue.userName}
              </span>
              <span className="flex items-center">
                <Calendar className="h-4 w-4 mr-1" />
                {timeSince(issue.createdAt)}
              </span>
              <span className="flex items-center">
                <MapPin className="h-4 w-4 mr-1" />
                {issue.location}
              </span>
            </div>
          </div>
          <div className="flex flex-row sm:flex-col sm:items-end flex-wrap gap-2">
            <PriorityBadge priority={issue.priority} score={issue.priorityScore} />
            <span
              className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(
                issue.status
              )}`}
            >
              {issue.status}
            </span>
            <span
              className={`px-3 py-1 rounded-full text-xs font-medium border ${getCategoryColor(
                issue.category
              )}`}
            >
              {issue.category}
            </span>
          </div>
        </div>

        <ReviewBanner issue={issue} />
        <p className="text-gray-700 mb-4 line-clamp-2">{issue.description}</p>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-3">
            <VoteBar issue={issue} onSupport={onVote} onDispute={onDispute} onRetract={onUnvote} />

            {issue.imageUrl && (
              <span className="flex items-center text-gray-500 text-sm">
                <Camera className="h-4 w-4 mr-1" />
                Has Image
              </span>
            )}
          </div>

          <button
            onClick={onViewDetails}
            className="flex items-center space-x-1 text-blue-600 hover:text-blue-700 font-medium text-sm"
          >
            <span>View Details</span>
            <Eye className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default IssueCard