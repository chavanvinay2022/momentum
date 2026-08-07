export type Metrics = {
  streakDays: number;
  completedToday: number;
  completedYesterday: number;
  betterThanYesterday: boolean;
};

function localDateKey(d: Date): string {
  return d.toLocaleDateString("en-CA");
}

/**
 * Buckets by the browser's local date, not the server's — completed_at is a
 * timestamptz, and bucketing on the server would silently use the server's
 * timezone (usually UTC) instead of the user's, which would misfile
 * late-evening completions into the wrong day. Call this client-side.
 */
export function computeMetrics(completedAtTimestamps: string[]): Metrics {
  const counts = new Map<string, number>();
  for (const iso of completedAtTimestamps) {
    const key = localDateKey(new Date(iso));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);

  const completedToday = counts.get(localDateKey(now)) ?? 0;
  const completedYesterday = counts.get(localDateKey(yesterday)) ?? 0;

  // If today has no completions yet, start the streak walk from yesterday
  // instead — an in-progress day shouldn't zero out an otherwise-intact
  // streak before it's over.
  let cursor = completedToday > 0 ? now : yesterday;
  let streakDays = 0;
  for (;;) {
    const key = localDateKey(cursor);
    if ((counts.get(key) ?? 0) === 0) break;
    streakDays += 1;
    cursor = new Date(cursor);
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    streakDays,
    completedToday,
    completedYesterday,
    betterThanYesterday: completedToday > completedYesterday,
  };
}
