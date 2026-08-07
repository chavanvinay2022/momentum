"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { addStep, type ActionState } from "@/app/actions";

const EMPTY_STATE: ActionState = { error: null };

export function AddStepForm({ taskId }: { taskId: string }) {
  const [expanded, setExpanded] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(addStep, EMPTY_STATE);
  const wasPending = useRef(false);

  useEffect(() => {
    if (wasPending.current && !pending && !state.error) {
      setExpanded(false);
      formRef.current?.reset();
    }
    wasPending.current = pending;
  }, [pending, state]);

  if (!expanded) {
    return (
      <button className="m-add-step-trigger" onClick={() => setExpanded(true)}>
        <Plus size={14} /> Add step
      </button>
    );
  }

  return (
    <form ref={formRef} action={action} className="m-add-step-form">
      <input type="hidden" name="taskId" value={taskId} />
      <input name="title" placeholder="What's the step?" autoFocus required />
      <input name="estimateMinutes" type="number" min="5" step="5" placeholder="min" />
      <button type="submit" className="m-add-step-submit" disabled={pending}>
        {pending ? <Loader2 className="spin" size={14} /> : "Add"}
      </button>
      <button
        type="button"
        className="m-add-step-cancel"
        onClick={() => setExpanded(false)}
      >
        Cancel
      </button>
      {state.error && <div className="m-error-text">{state.error}</div>}
    </form>
  );
}
