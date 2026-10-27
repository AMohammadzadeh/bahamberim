"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/action-result";

/**
 * Runs a server action with a pending flag and an error message. The error is cleared when
 * a new run starts. `onOk` runs only when the action succeeded, `onError` only when it failed.
 */
export function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run<T>(
    action: () => Promise<ActionResult<T>>,
    onOk?: (data: T) => void,
    onError?: (message: string) => void,
  ) {
    setError(null);
    start(async () => {
      let result: ActionResult<T>;
      try {
        result = await action();
      } catch {
        const message = "اتصال برقرار نشد. اینترنتت رو چک کن و دوباره امتحان کن";
        setError(message);
        onError?.(message);
        return;
      }
      if (!result.ok) {
        setError(result.error);
        onError?.(result.error);
      } else onOk?.(result.data);
    });
  }

  return { pending, error, setError, run };
}
