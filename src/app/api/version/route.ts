import { NextResponse } from "next/server";
import { APP_VERSION, APP_VERSION_LABEL } from "@/lib/appVersion";

export async function GET() {
  return NextResponse.json(
    {
      version: APP_VERSION,
      label: APP_VERSION_LABEL,
      environment: process.env.VERCEL_ENV || "local",
      commitSha: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || null,
      checkedAt: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
