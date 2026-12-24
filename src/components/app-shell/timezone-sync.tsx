"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Reports the browser's time zone (e.g. "Asia/Kolkata", never a location) in a
 * cookie so server-rendered calendars know which day "today" is.
 */
export function TimezoneSync() {
  const router = useRouter();
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!tz || !/^[A-Za-z0-9_+\-/]{1,64}$/.test(tz)) return;
    const current = document.cookie.match(/(?:^|; )drape_tz=([^;]*)/)?.[1];
    if (current && decodeURIComponent(current) === tz) return;
    document.cookie = `drape_tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }, [router]);
  return null;
}
