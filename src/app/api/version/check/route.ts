import { NextResponse } from "next/server";
import {
  APP_VERSION,
  APP_VERSION_LABEL,
  compareVersions,
} from "@/lib/appVersion";

function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const paramUrl = searchParams.get("vercelUrl") || "";
  const envUrl =
    process.env.NEXT_PUBLIC_VERCEL_URL || process.env.VERCEL_URL || "";

  const baseUrl = normalizeBaseUrl(paramUrl || envUrl);
  const checkedAt = new Date().toISOString();

  if (!baseUrl) {
    return NextResponse.json({
      currentVersion: APP_VERSION,
      currentLabel: APP_VERSION_LABEL,
      latestVersion: APP_VERSION,
      latestLabel: APP_VERSION_LABEL,
      hasUpdate: false,
      checkedUrl: null,
      checkedAt,
      message:
        "尚未設定 Vercel 線上網址。請在上方輸入你的 Vercel 部署網址（例如 https://poodle-life.vercel.app）後再查詢新版本。",
    });
  }

  const targetUrl = `${baseUrl}/api/version`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(targetUrl, {
      cache: "no-store",
      signal: controller.signal,
    });

    if (!res.ok) {
      return NextResponse.json({
        currentVersion: APP_VERSION,
        currentLabel: APP_VERSION_LABEL,
        latestVersion: null,
        latestLabel: null,
        hasUpdate: false,
        checkedUrl: targetUrl,
        checkedAt,
        error: `無法讀取 Vercel 版本資訊（HTTP ${res.status}），請確認網址是否正確且已部署新版程式碼。`,
      });
    }

    const data = (await res.json()) as {
      version?: string;
      label?: string;
      environment?: string;
      commitSha?: string | null;
    };

    const latestVersion = (data.version || "").trim();
    if (!latestVersion) {
      return NextResponse.json({
        currentVersion: APP_VERSION,
        currentLabel: APP_VERSION_LABEL,
        latestVersion: null,
        latestLabel: null,
        hasUpdate: false,
        checkedUrl: targetUrl,
        checkedAt,
        error: "遠端回傳內容缺少版本號欄位。",
      });
    }

    const hasUpdate = compareVersions(APP_VERSION, latestVersion) > 0;
    const latestLabel = data.label || `Ver ${latestVersion}`;

    return NextResponse.json({
      currentVersion: APP_VERSION,
      currentLabel: APP_VERSION_LABEL,
      latestVersion,
      latestLabel,
      hasUpdate,
      environment: data.environment || "production",
      commitSha: data.commitSha || null,
      checkedUrl: targetUrl,
      checkedAt,
      message: hasUpdate
        ? `發現新版本 ${latestLabel}（目前為 ${APP_VERSION_LABEL}），建議立即更新！`
        : `目前已是最新版本（${APP_VERSION_LABEL}）。`,
    });
  } catch {
    return NextResponse.json({
      currentVersion: APP_VERSION,
      currentLabel: APP_VERSION_LABEL,
      latestVersion: null,
      latestLabel: null,
      hasUpdate: false,
      checkedUrl: targetUrl,
      checkedAt,
      error: `連線至 ${baseUrl} 逾時或失敗，請確認 Vercel 網址是否正確並可公開連線。`,
    });
  } finally {
    clearTimeout(timer);
  }
}
