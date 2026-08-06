"use client";

import { Loader2, Sparkles, X } from "lucide-react";
import type { RefObject } from "react";

export function AddTaskModal({
  formRef,
  action,
  pending,
  error,
  onClose,
}: {
  formRef: RefObject<HTMLFormElement | null>;
  action: (formData: FormData) => void;
  pending: boolean;
  error: string | null;
  onClose: () => void;
}) {
  return (
    <div
      className="m-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !pending) onClose();
      }}
    >
      <div className="m-modal">
        <div className="m-modal-head">
          <h3>New task</h3>
          <button className="m-close" onClick={() => !pending && onClose()}>
            <X size={18} />
          </button>
        </div>
        <form ref={formRef} action={action}>
          <div className="m-field">
            <label htmlFor="title">What do you need to do?</label>
            <input
              id="title"
              name="title"
              autoFocus
              required
              placeholder="e.g. Set up the new client's onboarding"
            />
          </div>
          <div className="m-field">
            <label htmlFor="context">
              Any context? (optional — the more you give, the smarter the
              breakdown)
            </label>
            <textarea
              id="context"
              name="context"
              rows={3}
              placeholder="e.g. First time doing this, client is on Xero, I only have evenings free"
            />
          </div>
          <div className="m-field">
            <label htmlFor="deadline">Deadline (optional)</label>
            <input id="deadline" name="deadline" type="date" />
          </div>
          <button className="m-submit" disabled={pending} type="submit">
            {pending ? (
              <>
                <Loader2 className="spin" size={16} /> Breaking it down…
              </>
            ) : (
              <>
                <Sparkles size={16} /> Break it down
              </>
            )}
          </button>
          {error && <div className="m-error-text">{error}</div>}
        </form>
      </div>
    </div>
  );
}
