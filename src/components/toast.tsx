"use client";

import { type ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

interface ToastOptions {
  action?: { label: string; onClick: () => void };
}

interface ToastState extends ToastOptions {
  id: number;
  message: string;
}

const ToastContext = createContext<(message: string, options?: ToastOptions) => void>(() => {});

export const useToast = () => useContext(ToastContext);

/** A short message at the bottom of the screen, optionally with one action such as "undo". */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const counter = useRef(0);

  const show = useCallback((message: string, options: ToastOptions = {}) => {
    counter.current += 1;
    setToast({ id: counter.current, message, ...options });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-[60] mx-auto flex w-full max-w-[430px] justify-center px-5">
          <div
            role="status"
            className="fade-enter pointer-events-auto flex w-full items-center justify-between gap-4 rounded-full bg-ink px-5 py-3 text-sm text-white shadow-sheet"
          >
            <span>{toast.message}</span>
            {toast.action ? (
              <button
                type="button"
                className="font-bold text-butter"
                onClick={() => {
                  toast.action?.onClick();
                  setToast(null);
                }}
              >
                {toast.action.label}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}
