"use client";

import { JobList } from "./_components/JobList";

export function RecentJobs() {
  return <JobList limit={12} />;
}
