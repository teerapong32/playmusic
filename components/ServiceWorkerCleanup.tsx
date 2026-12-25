"use client";

import { useEffect } from "react";

export function ServiceWorkerCleanup() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.getRegistrations()
      .then(registrations => Promise.all(registrations.map(registration => registration.unregister())))
      .catch(error => console.warn("PLAYMUSIC: ไม่สามารถยกเลิก Service Worker เดิมได้", error));
    if ("caches" in window) {
      caches.keys()
        .then(keys => Promise.all(keys.filter(key => key.startsWith("playmusic-")).map(key => caches.delete(key))))
        .catch(error => console.warn("PLAYMUSIC: ไม่สามารถล้างแคชเดิมได้", error));
    }
  }, []);

  return null;
}
