import { NextResponse } from "next/server";
import { hasServerApiKey } from "@/lib/gemini";

export async function GET() {
  return NextResponse.json({
    serverKeyConfigured: hasServerApiKey(),
  });
}
