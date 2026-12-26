# DUMMY Test Assets for Poodle Life

This directory contains self-contained dummy images, backup data, and reusable sample inputs for QA testing **Poodle Life (Ver 0.3.12260028)**.
No application source files under `src/` or `public/` are modified.

## Generated Files

### 1. Valid PNG Images (pure Node.js `zlib.deflateSync` + CRC32)

| File | Dimensions | Visual Motif | Primary Test Target |
| --- | --- | --- | --- |
| `pet-avatar.png` | 320×320 | Warm caramel poodle portrait with coral bow & collar | `/` & `/profile` pet avatar upload, `/api/ai/chibi-camera-icon` |
| `daily-outfit.png` | 400×300 | Pastel sunny sky, clouds, gingham mat & striped knit sweater | `/` 今日穿搭 photo upload |
| `medical-receipt.png` | 320×400 | White serrated receipt with hospital cross, dark line bars & barcode | `/records` receipt / record visual upload test |
| `symptom-photo.png` | 360×300 | Warm fur texture with concentric rosy skin spot & focus brackets | `/assistant` 一察護牠 symptom photo upload |
| `milestone-photo.png` | 400×300 | Bright sky, sun, rolling green park hills, trees & walking path | `/plan` 一生陪牠 milestone modal photo upload |
| `feedback-screenshot.png` | 360×420 | Mobile UI wireframe card with coral highlighted feedback area | `/profile` 推薦改善 APP 回饋 upload (`/api/feedback`) |

### 2. Data & Input Fixtures

| File | Description |
| --- | --- |
| `dummy-backup.json` | Full valid `AppState` JSON matching [src/types/poodle.ts](../src/types/poodle.ts) (3 Taiwan Poodles, reminders with `me` & `all` scopes, health records covering all 6 categories, diet records covering `qrcode`/`nfc`/`manual` & all 5 meal types, expenses across all 8 categories with line items, symptom assessments, weekly tasks, advance care notes, QoL check-ins, favorite vets, favorite communities, and `userName`). Import via `/profile` JSON 匯入. |
| `dummy-test-values.json` | Structured sample text & numeric values (plus edge cases) for pet edits, reminders, daily health stats, QR/NFC diet payloads, health/expense manual forms & AI parse text, symptom prompts, owner experience reports, QoL check-ins, milestones, feedback, and vet search. |
| `README.md` | This guide. |

## Usage Notes

- **Feedback upload cleanup**: When testing `/api/feedback` with `feedback-screenshot.png`, verify the returned filename follows `使用者_YYYYMMDD_HHmmss.png` (or `測試飼主_YYYYMMDD_HHmmss.png`) and remove any test image created inside `public/uploads/feedback/` afterward.
- **QR / NFC diet scanner payloads**: Copy `dietRecords.qrJsonPayload`, `dietRecords.nfcPipePayload`, or `dietRecords.plainTextRegexPayload` from `dummy-test-values.json` into the paste/simulate box of `DietScannerModal` on `/records`.
- **Expense totals**: Every entry in `dummy-backup.json`'s `expenses[].items` sums exactly to its parent `amount`.

## Quick Verification (PowerShell)

```powershell
Get-ChildItem DUMMY | Select-Object Name, Length
node -e "const fs=require('fs'),p=require('path'); for (const f of fs.readdirSync('DUMMY').filter(x=>x.endsWith('.png'))) { const h=fs.readFileSync(path.join('DUMMY',f)).subarray(0,8).toString('hex').toUpperCase(); console.log(f, h); }"
node -e "const fs=require('fs'); ['DUMMY/dummy-backup.json','DUMMY/dummy-test-values.json'].forEach(f=>{ const d=JSON.parse(fs.readFileSync(f,'utf8')); console.log(f, 'OK, keys:', Object.keys(d).length); });"
```
