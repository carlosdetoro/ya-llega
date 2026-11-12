"use client";

import { useEffect } from "react";
import { BASE_PATH } from "@/lib/routes";

/** Registers the offline service worker (production builds only). */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register(`${BASE_PATH}/sw.js`, { scope: `${BASE_PATH}/` }).catch(() => {
      /* without it the app still works online */
    });
  }, []);
  return null;
}
