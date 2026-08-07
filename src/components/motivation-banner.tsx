"use client";

import { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";

export function MotivationBanner({ show }: { show: boolean }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!show) return;
    const todayKey = new Date().toLocaleDateString("en-CA");
    const storageKey = `momentum-motivation-shown-${todayKey}`;
    if (localStorage.getItem(storageKey)) return;
    localStorage.setItem(storageKey, "1");
    // Deliberate: this reveals the banner once per day, reading an external
    // system (localStorage) that isn't available during SSR — the value
    // can't be computed during render without a server/client mismatch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisible(true);
  }, [show]);

  if (!visible) return null;

  return (
    <div className="m-motivation-banner">
      <Sparkles size={16} />
      <span>You&apos;re ahead of yesterday — nice momentum.</span>
      <button onClick={() => setVisible(false)} aria-label="Dismiss">
        <X size={14} />
      </button>
    </div>
  );
}
