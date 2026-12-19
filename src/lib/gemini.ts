import { GoogleGenAI } from "@google/genai";

export const GEMINI_MODEL = "gemini-4-hydrogen";

export function resolveApiKey(request?: Request): string {
  const headerKey = request?.headers.get("x-gemini-api-key")?.trim();
  if (headerKey) return headerKey;
  return (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
}

export function hasServerApiKey(): boolean {
  return Boolean(
    (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim()
  );
}

export function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({ apiKey });
}

export function extractJsonFromText<T>(rawText: string | null | undefined): T {
  if (!rawText) {
    throw new Error("AI 未回傳有效內容");
  }
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  return JSON.parse(cleaned) as T;
}
