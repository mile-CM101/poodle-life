"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Download,
  ImagePlus,
  Loader2,
  MessageSquarePlus,
  Send,
  UserCheck,
  X,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";

const FEEDBACK_STORAGE = "poodle-life-feedback-v1";

const FEEDBACK_CATEGORIES = ["功能建議", "介面排版", "Bug 回報", "其他"];

interface FeedbackEntry {
  id: string;
  userName: string;
  category: string;
  message: string;
  fileName: string | null;
  imageDataUrl?: string;
  createdAt: string;
  note?: string;
}

function formatAutoFileName(userName: string, originalFileName: string, mimeType: string): string {
  const safeUser =
    userName
      .trim()
      .replace(/[<>:"/\\|?*\x00-\x1f\s]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 24) || "使用者";
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const datePart = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
    now.getDate()
  )}`;
  const timePart = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(
    now.getSeconds()
  )}`;
  let ext = "png";
  if (originalFileName && /\.[a-zA-Z0-9]{2,5}$/.test(originalFileName)) {
    ext = originalFileName.split(".").pop()!.toLowerCase();
  } else if (mimeType.includes("jpeg") || mimeType.includes("jpg")) {
    ext = "jpg";
  } else if (mimeType.includes("webp")) {
    ext = "webp";
  }
  return `${safeUser}_${datePart}_${timePart}.${ext}`;
}

export function UserFeedbackSection() {
  const { state, setUserName } = useAppState();
  const currentUserName = state.userName ?? "";

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [nameDraft, setNameDraft] = useState(currentUserName);
  const [nameSaved, setNameSaved] = useState(false);

  const [category, setCategory] = useState("功能建議");
  const [message, setMessage] = useState("");
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState("image/png");
  const [originalFileName, setOriginalFileName] = useState("");
  const [generatedFileName, setGeneratedFileName] = useState<string | null>(
    null
  );

  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [history, setHistory] = useState<FeedbackEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setNameDraft(currentUserName);
  }, [currentUserName]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(FEEDBACK_STORAGE);
      if (saved) {
        const parsed = JSON.parse(saved) as FeedbackEntry[];
        if (Array.isArray(parsed)) setHistory(parsed);
      }
    } catch {
      // Ignore
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(FEEDBACK_STORAGE, JSON.stringify(history));
    } catch {
      // Ignore quota errors
    }
  }, [history, hydrated]);

  const handleSaveUserName = (e: React.FormEvent) => {
    e.preventDefault();
    setUserName(nameDraft.trim());
    setNameSaved(true);
    setTimeout(() => setNameSaved(false), 2000);
    if (generatedFileName && imageBase64) {
      setGeneratedFileName(
        formatAutoFileName(
          nameDraft.trim() || "使用者",
          originalFileName,
          imageMime
        )
      );
    }
  };

  const handlePickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const mime = file.type || "image/png";
    const autoName = formatAutoFileName(
      nameDraft.trim() || currentUserName || "使用者",
      file.name,
      mime
    );
    setOriginalFileName(file.name);
    setImageMime(mime);
    setGeneratedFileName(autoName);

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      setImagePreviewUrl(dataUrl);
      setImageBase64(dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setImagePreviewUrl(null);
    setImageBase64(null);
    setOriginalFileName("");
    setGeneratedFileName(null);
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveUser = (nameDraft.trim() || currentUserName).trim();
    if (!effectiveUser) {
      setStatusMsg({
        type: "err",
        text: "請先在上方填寫「使用者名稱」，才能送出回饋並自動命名圖檔。",
      });
      return;
    }
    if (!message.trim()) {
      setStatusMsg({
        type: "err",
        text: "請填寫想推薦改善 APP 的說明內容。",
      });
      return;
    }

    if (effectiveUser !== currentUserName) {
      setUserName(effectiveUser);
    }

    const finalFileName = imageBase64
      ? formatAutoFileName(effectiveUser, originalFileName, imageMime)
      : null;

    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userName: effectiveUser,
          category,
          message: message.trim(),
          originalFileName,
          mimeType: imageMime,
          imageBase64: imageBase64 || undefined,
          customFileName: finalFileName || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "送出回饋失敗");
      }

      const entry: FeedbackEntry = {
        id: `fb-${Date.now()}`,
        userName: effectiveUser,
        category,
        message: message.trim(),
        fileName: data.fileName || finalFileName,
        imageDataUrl: imagePreviewUrl || undefined,
        createdAt: new Date().toLocaleString("zh-TW", { hour12: false }),
        note: data.note,
      };
      setHistory((prev) => [entry, ...prev].slice(0, 10));
      setMessage("");
      clearImage();
      setStatusMsg({
        type: "ok",
        text: entry.fileName
          ? `感謝 ${effectiveUser}！已送出回饋，圖檔命名為：${entry.fileName}`
          : `感謝 ${effectiveUser}！已送出改善回饋。`,
      });
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "送出失敗",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadImage = (dataUrl: string, fileName: string) => {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="mb-4 space-y-4">
      {/* User Identity Card */}
      <section className="rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#4A2E1A]">
            <UserCheck className="h-4 w-4 text-[#9A633A]" />
            <span>使用者身分</span>
          </h2>
          {currentUserName && (
            <span className="rounded-full bg-[#FAF3EA] px-2.5 py-0.5 text-[10px] font-bold text-[#7A4B28]">
              目前：{currentUserName}
            </span>
          )}
        </div>
        <p className="mb-2.5 text-[11px] text-[#7D634F]">
          設定使用者名稱，方便辨識回饋來源，且上傳的改善建議圖檔會自動以「
          <strong>使用者_日期_時間</strong>」命名。
        </p>
        <form onSubmit={handleSaveUserName} className="flex gap-2">
          <input
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            placeholder="輸入使用者名稱（例：奶茶爸、王小明）"
            className="min-w-0 flex-1 rounded-xl border border-[#E5D4C1] bg-[#FFFDF9] px-3 py-2 text-xs outline-none focus:border-[#9A633A]"
          />
          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#9A633A] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#7F4E29]"
          >
            {nameSaved ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>已儲存</span>
              </>
            ) : (
              <span>儲存</span>
            )}
          </button>
        </form>
      </section>

      {/* Improvement Feedback + Auto-Named Image Upload */}
      <section className="rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
        <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#4A2E1A]">
          <MessageSquarePlus className="h-4 w-4 text-[#9A633A]" />
          <span>推薦改善 APP 回饋（可附截圖）</span>
        </h2>

        <form onSubmit={handleSubmitFeedback} className="space-y-3 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {FEEDBACK_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  category === cat
                    ? "bg-[#9A633A] text-white"
                    : "border border-[#E5D4C1] bg-[#FFFBF6] text-[#6B4E37]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="請說明你希望改善 APP 的地方或新增的功能..."
            className="w-full rounded-2xl border border-[#E5D4C1] bg-[#FFFDF9] p-3 text-xs leading-relaxed outline-none focus:border-[#9A633A]"
          />

          {/* Image Upload with Auto-Naming */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePickImage}
              className="hidden"
            />

            {imagePreviewUrl ? (
              <div className="rounded-2xl border border-[#E5D4C1] bg-[#FFFBF6] p-2.5">
                <div className="flex items-start gap-2.5">
                  <img
                    src={imagePreviewUrl}
                    alt="回饋截圖預覽"
                    className="h-16 w-16 shrink-0 rounded-xl border border-[#EFE3D4] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-semibold text-[#7A5D47]">
                      自動產生檔名（使用者 + 日期 + 時間）：
                    </p>
                    <p className="mt-0.5 break-all font-mono text-[11px] font-bold text-[#4A2E1A]">
                      {generatedFileName}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          generatedFileName &&
                          handleDownloadImage(
                            imagePreviewUrl,
                            generatedFileName
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[#FAF3EA] px-2 py-0.5 text-[10px] font-bold text-[#7A4B28]"
                      >
                        <Download className="h-3 w-3" />
                        <span>下載命名圖檔</span>
                      </button>
                      <button
                        type="button"
                        onClick={clearImage}
                        className="inline-flex items-center gap-0.5 text-[10px] text-[#A53A2E]"
                      >
                        <X className="h-3 w-3" />
                        <span>移除</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[#D8C1A8] bg-[#FFFBF6] py-3 text-xs font-semibold text-[#6E4423] hover:bg-[#FAF3EA]"
              >
                <ImagePlus className="h-4 w-4 text-[#9A633A]" />
                <span>上傳改善截圖（自動命名：使用者_日期_時間）</span>
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#9A633A] py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#7F4E29] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>{submitting ? "送出中..." : "送出回饋"}</span>
          </button>
        </form>

        {statusMsg && (
          <p
            className={`mt-2.5 rounded-xl px-3 py-2 text-xs ${
              statusMsg.type === "ok"
                ? "bg-[#E6F3EE] text-[#2F735B]"
                : "bg-[#FDECEA] text-[#9E352B]"
            }`}
          >
            {statusMsg.text}
          </p>
        )}

        {/* Submitted Feedback History */}
        {history.length > 0 && (
          <div className="mt-3 space-y-2 border-t border-[#F4EAE0] pt-3">
            <p className="text-[11px] font-bold text-[#7A5D47]">
              最近送出的回饋（{history.length}）
            </p>
            {history.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[#EFE3D4] bg-[#FFFBF6] p-2.5 text-[11px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#4A2E1A]">
                    {item.userName} · {item.category}
                  </span>
                  <span className="text-[10px] text-[#8A705B]">
                    {item.createdAt}
                  </span>
                </div>
                <p className="mt-1 text-[#5C4432]">{item.message}</p>
                {item.fileName && (
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-[10px] text-[#7A4B28]">
                      📎 {item.fileName}
                    </span>
                    {item.imageDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          handleDownloadImage(
                            item.imageDataUrl!,
                            item.fileName!
                          )
                        }
                        className="shrink-0 text-[10px] font-bold text-[#9A633A] hover:underline"
                      >
                        下載
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
