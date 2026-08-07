"use client";

import { Flame } from "lucide-react";
import type { Metrics } from "@/lib/metrics";

export function MetricsSidebar({ metrics }: { metrics: Metrics }) {
  return (
    <aside className="m-sidebar">
      <div className="m-sidebar-card">
        <div className="m-sidebar-streak">
          <Flame size={22} color="var(--amber)" />
          <span className="m-sidebar-streak-num">{metrics.streakDays}</span>
        </div>
        <div className="m-sidebar-label">day streak</div>
      </div>
      <div className="m-sidebar-card">
        <div className="m-sidebar-row">
          <span>Today</span>
          <span className="m-sidebar-num">{metrics.completedToday}</span>
        </div>
        <div className="m-sidebar-row">
          <span>Yesterday</span>
          <span className="m-sidebar-num">{metrics.completedYesterday}</span>
        </div>
      </div>
    </aside>
  );
}
