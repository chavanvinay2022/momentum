"use client";

import { AlertTriangle, ChevronRight, Flame, Sparkles, Zap } from "lucide-react";
import { daysSince } from "@/lib/task-status";
import type { TaskRow } from "@/lib/types";

export function Dashboard({
  hasTasks,
  activeCount,
  totalPendingSteps,
  overdue,
  stalled,
  onOpenTasks,
  onOpenPlan,
}: {
  hasTasks: boolean;
  activeCount: number;
  totalPendingSteps: number;
  overdue: TaskRow[];
  stalled: TaskRow[];
  onOpenTasks: () => void;
  onOpenPlan: () => void;
}) {
  if (!hasTasks) {
    return (
      <div className="m-empty">
        <Sparkles size={30} />
        <div style={{ fontSize: 15, marginBottom: 6 }}>No tasks yet</div>
        <div style={{ fontSize: 13 }}>
          Add your first task and get a real breakdown, not a generic
          checklist.
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="m-grid-stats">
        <div className="m-stat">
          <div className="m-stat-num">{activeCount}</div>
          <div className="m-stat-label">active tasks</div>
        </div>
        <div className="m-stat">
          <div className="m-stat-num">{totalPendingSteps}</div>
          <div className="m-stat-label">steps pending</div>
        </div>
        <div className="m-stat">
          <div
            className="m-stat-num"
            style={{ color: overdue.length ? "#f0897a" : undefined }}
          >
            {overdue.length}
          </div>
          <div className="m-stat-label">overdue</div>
        </div>
        <div className="m-stat">
          <div
            className="m-stat-num"
            style={{ color: stalled.length ? "#e8a33d" : undefined }}
          >
            {stalled.length}
          </div>
          <div className="m-stat-label">stalled 3+ days</div>
        </div>
      </div>

      {overdue.length > 0 && (
        <div className="m-alert-block overdue">
          <div className="m-alert-title overdue">
            <AlertTriangle size={14} /> Needs attention — overdue
          </div>
          {overdue.map((t) => (
            <div key={t.id} className="m-alert-item">
              <span>{t.title}</span>
              <span className="meta">due {t.deadline?.slice(0, 10)}</span>
            </div>
          ))}
        </div>
      )}

      {stalled.length > 0 && (
        <div className="m-alert-block stalled">
          <div className="m-alert-title stalled">
            <Flame size={14} /> Losing momentum — untouched 3+ days
          </div>
          {stalled.map((t) => (
            <div key={t.id} className="m-alert-item">
              <span>{t.title}</span>
              <span className="meta">{daysSince(t.last_activity_at)}d idle</span>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
        <button className="m-add-btn" onClick={onOpenPlan}>
          <Zap size={16} /> Plan today
        </button>
        <button
          className="m-add-btn"
          style={{
            background: "var(--surface-hi)",
            color: "var(--text)",
            border: "1px solid var(--border)",
          }}
          onClick={onOpenTasks}
        >
          View all tasks <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}
