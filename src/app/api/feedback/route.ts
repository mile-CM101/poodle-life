import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

function sanitizeUserName(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f\s]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24);
  return cleaned || "使用者";
}

function buildTimestamp(): { datePart: string; timePart: string; iso: string } {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const datePart = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
    now.getDate()
  )}`;
  const timePart = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(
    now.getSeconds()
  )}`;
  return { datePart, timePart, iso: now.toISOString() };
}

function getExtensionFromMime(mimeType: string, originalName?: string): string {
  if (originalName && /\.[a-zA-Z0-9]{2,5}$/.test(originalName)) {
    return originalName.split(".").pop()!.toLowerCase();
  }
  const map: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
  };
  return map[mimeType.toLowerCase()] || "png";
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      userName?: string;
      category?: string;
      message?: string;
      originalFileName?: string;
      mimeType?: string;
      imageBase64?: string;
      customFileName?: string;
    };

    const userName = (body.userName || "").trim();
    const message = (body.message || "").trim();
    const category = (body.category || "功能建議").trim();

    if (!userName) {
      return NextResponse.json(
        { error: "請先填寫使用者名稱，方便辨識是哪位使用者的回饋。" },
        { status: 400 }
      );
    }

    if (!message) {
      return NextResponse.json(
        { error: "請填寫推薦改善 APP 的說明內容。" },
        { status: 400 }
      );
    }

    const { datePart, timePart, iso } = buildTimestamp();
    const safeUser = sanitizeUserName(userName);

    let savedFileName: string | null = null;
    if (body.imageBase64) {
      const ext = getExtensionFromMime(
        body.mimeType || "image/png",
        body.originalFileName
      );
      savedFileName =
        body.customFileName && /^[^<>:"/\\|?*]+$/.test(body.customFileName)
          ? body.customFileName
          : `${safeUser}_${datePart}_${timePart}.${ext}`;
    }

    let persistedToDisk = false;
    try {
      const dir = path.join(process.cwd(), "public", "uploads", "feedback");
      await mkdir(dir, { recursive: true });

      if (savedFileName && body.imageBase64) {
        const buffer = Buffer.from(body.imageBase64, "base64");
        await writeFile(path.join(dir, savedFileName), buffer);
      }

      const logPath = path.join(dir, "feedback-log.json");
      let existing: Array<Record<string, unknown>> = [];
      try {
        const raw = await readFile(logPath, "utf8");
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) existing = parsed;
      } catch {
        // File doesn't exist yet
      }

      existing.unshift({
        id: `fb-${Date.now()}`,
        userName,
        category,
        message,
        fileName: savedFileName,
        createdAt: iso,
      });

      await writeFile(logPath, JSON.stringify(existing, null, 2), "utf8");
      persistedToDisk = true;
    } catch {
      // Read-only filesystem (e.g. Vercel Serverless): succeed gracefully
    }

    return NextResponse.json({
      ok: true,
      userName,
      category,
      message,
      fileName: savedFileName,
      createdAt: iso,
      persistedToDisk,
      note: persistedToDisk
        ? "回饋與圖檔已儲存至伺服器"
        : "已記錄於本機（雲端無狀態環境無法寫入本機硬碟，建議可直接下載已命名的圖檔）",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "送出回饋時發生錯誤",
      },
      { status: 500 }
    );
  }
}
