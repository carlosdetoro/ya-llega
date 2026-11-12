"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether the phone has a connection. `navigator.onLine` is false only when there is truly no
 * network (airplane mode, no signal), which is exactly the case to say plainly.
 */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (l) => {
      window.addEventListener("online", l);
      window.addEventListener("offline", l);
      return () => {
        window.removeEventListener("online", l);
        window.removeEventListener("offline", l);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}
