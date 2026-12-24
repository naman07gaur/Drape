import "server-only";
import { cookies } from "next/headers";
import { todayIn } from "@/domain/calendar";

export const TZ_COOKIE = "drape_tz";

/** The user's time zone, reported by their browser (see TimezoneSync). Falls back to UTC. */
export async function getUserTimeZone(): Promise<string> {
  const raw = (await cookies()).get(TZ_COOKIE)?.value;
  if (!raw || !/^[A-Za-z0-9_+\-/]{1,64}$/.test(raw)) return "UTC";
  try {
    new Intl.DateTimeFormat("en", { timeZone: raw });
    return raw;
  } catch {
    return "UTC";
  }
}

/** Today's calendar day for the signed-in user. */
export async function getUserToday(): Promise<string> {
  return todayIn(await getUserTimeZone());
}
