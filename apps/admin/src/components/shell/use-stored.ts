"use client";

import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** A value kept in this browser (localStorage), read without a hydration mismatch: the server and the
 * first render use the fallback, then the stored value. Writes update every component using the key. */
export function useStored(key: string, fallback: string): [string, (value: string) => void] {
  const subscribe = useCallback((listener: () => void) => {
    listeners.add(listener);
    window.addEventListener("storage", listener);
    return () => { listeners.delete(listener); window.removeEventListener("storage", listener); };
  }, []);
  const value = useSyncExternalStore(
    subscribe,
    () => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } },
    () => fallback,
  );
  const set = useCallback((next: string) => { try { localStorage.setItem(key, next); } catch { /* not remembered */ } notify(); }, [key]);
  return [value, set];
}
