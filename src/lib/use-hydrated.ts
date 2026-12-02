"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/** Returns false during SSR & that component boundary's hydration pass, then true. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
}
