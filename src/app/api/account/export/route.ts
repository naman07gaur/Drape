import { NextResponse } from "next/server";
import { getAuth } from "@/server/auth";
import { exportUserData } from "@/server/services/account";
import { rateLimit } from "@/server/rate-limit";
import { logError } from "@/server/log";

export async function GET() {
  const auth = await getAuth();
  if (!auth)
    return NextResponse.json(
      { ok: false, error: { code: "unauthenticated", message: "Sign in to export your data." } },
      { status: 401 },
    );
  if (!rateLimit(`export:${auth.userId}`, 10, 60 * 60 * 1000).ok) {
    return NextResponse.json(
      { ok: false, error: { code: "rate_limited", message: "Too many exports. Try again later." } },
      { status: 429 },
    );
  }
  try {
    const data = await exportUserData(auth);
    const date = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="drape-export-${date}.json"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    logError("account.export", error);
    return NextResponse.json(
      { ok: false, error: { code: "internal", message: "Export failed. Please try again." } },
      { status: 500 },
    );
  }
}
