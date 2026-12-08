// components/common/Skeleton.js - shimmer placeholders that mirror the real layouts
import React from "react";

export const Skeleton = ({ className = "", style }) => (
  <div className={`skeleton ${className}`} style={style} aria-hidden="true" />
);

// Wrapper that tells screen readers something is loading
export const LoadingRegion = ({ label = "Loading", children, className = "" }) => (
  <div role="status" aria-busy="true" aria-live="polite" className={className}>
    <span className="sr-only">{label}...</span>
    {children}
  </div>
);

export function IssueCardSkeleton() {
  return (
    <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:justify-between gap-3 mb-4">
        <div className="flex-1">
          <Skeleton className="h-6 w-3/4 mb-3" />
          <div className="flex flex-wrap gap-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-40" />
          </div>
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-6 w-16 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      </div>
      <Skeleton className="h-4 w-full mb-2" />
      <Skeleton className="h-4 w-5/6 mb-5" />
      <div className="flex justify-between">
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-24" />
        </div>
        <Skeleton className="h-5 w-28 self-center" />
      </div>
    </div>
  );
}

export function IssueListSkeleton({ count = 3 }) {
  return (
    <LoadingRegion label="Loading issues" className="space-y-4">
      {Array.from({ length: count }).map((_, i) => <IssueCardSkeleton key={i} />)}
    </LoadingRegion>
  );
}

export function AnalyticsSkeleton() {
  return (
    <LoadingRegion label="Loading analytics" className="space-y-6">
      <Skeleton className="h-8 w-56" />
      <div className="bg-white rounded-xl shadow-sm p-6">
        <Skeleton className="h-5 w-32 mb-4" />
        <Skeleton className="h-4 w-full mb-2" />
        <Skeleton className="h-4 w-4/5 mb-2" />
        <Skeleton className="h-4 w-3/5" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
            <Skeleton className="h-4 w-20 mb-3" />
            <Skeleton className="h-8 w-16" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[0, 1].map((i) => (
          <div key={i} className="bg-white rounded-xl shadow-sm p-6">
            <Skeleton className="h-5 w-40 mb-4" />
            <Skeleton className="h-64 w-full" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

export function MapSkeleton() {
  return (
    <LoadingRegion label="Loading map" className="space-y-4">
      <div className="flex justify-between"><Skeleton className="h-8 w-40" /><Skeleton className="h-5 w-24" /></div>
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="p-3 border-b flex gap-2 flex-wrap">
          {[16, 20, 20, 24, 24, 20].map((w, i) => <Skeleton key={i} className="h-7 rounded-full" style={{ width: `${w * 4}px` }} />)}
        </div>
        <Skeleton className="rounded-none map-box" />
      </div>
    </LoadingRegion>
  );
}

export function AdminSkeleton() {
  return (
    <LoadingRegion label="Loading admin" className="space-y-6">
      <Skeleton className="h-8 w-40" />
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
      </div>
      <Skeleton className="h-9 w-72" />
      <IssueCardSkeleton />
      <IssueCardSkeleton />
    </LoadingRegion>
  );
}
