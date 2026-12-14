# RKD HouseKeeping Records

Modern, real-time **HouseKeeping Records** WebApp designed for **Vercel** deployment, seamlessly linked to **Google Sheets** and **Google Drive**.

## Features

- **Dynamic WebForm** linked directly to Google Sheets (`Records` tab & `Sweeper Name` tab):
  - **Auto-generated Timestamp** (Google Sheet date/time format — hidden from WebForm)
  - **Auto-generated Dynamic Unique ID** (`RKD-HK-R/YYYY/N`, e.g. `RKD-HK-R/2026/1` — year updates dynamically and sequence increments per year — hidden from WebForm)
  - **Entry Date** — Custom Date Picker formatted in `dd-MMM-yyyy`
  - **Shift / Timing** — Segmented button toggles (`Morning Shift` / `Evening Shift`)
  - **Sweeper Name** — Live dropdown from Column A of `Sweeper Name` tab + **Add Sweeper** modal
  - **Area / Department / Cleaning Task** — Manual entry + per-sweeper smart suggestions & autocomplete
  - **Notes / Remarks** — Multi-line remarks
  - **Photo & PDF Attachment** — Drag-and-drop upload with automatic client-side photo optimization before uploading directly to the target Google Drive folder
- **Real-Time DataTable** below the WebForm:
  - 15-second auto-sync + manual Sync + CSV export
  - Filter dropdowns (`Sweeper Name`, `Shift/Timing`, `Area/Task`)
  - Date Range filter (`From` & `To` in `dd-MMM-yyyy`) + quick presets (`Today`, `Last 7 Days`, `This Month`)
  - Instant search, column sorting, pagination, and full row detail modal

## Connected Google Workspace Resources

- **Google Sheet (`Records` & `Sweeper Name`)**: `1yUBr5wUcgJuRvgdfL6qZuM9OAFpY2UMS9IBzJX911Y8`
- **Google Drive Attachments Folder**: `1dFQTsTGFzcB7bs-U8zGL4a05gjsYPHxN`

## Step 1 — Deploy Google Apps Script (1 Minute)

1. Open your Google Sheet -> **Extensions -> Apps Script**.
2. Copy the contents of [`apps-script/Code.gs`](./apps-script/Code.gs) into `Code.gs` and Save.
3. Click **Deploy -> New deployment -> Web app**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
4. Authorize Sheets & Drive access and copy the generated Web App URL (`https://script.google.com/macros/s/.../exec`).

## Step 2 — Deploy on Vercel

1. Push this repository to GitHub (`https://github.com/dme-wq/rkd-housekeeping-records`).
2. Go to **Vercel -> Add New Project -> Import `dme-wq/rkd-housekeeping-records`**.
3. Framework Preset will auto-detect **Vite** (`vercel.json` is pre-configured).
4. Under **Environment Variables**, add:
   - `VITE_GAS_WEBAPP_URL` = your Google Apps Script Web App URL (recommended for fast direct uploads of photos & PDFs), **or**
   - `GAS_WEBAPP_URL` = your Google Apps Script Web App URL (uses the built-in `/api/sheets` Vercel Serverless proxy).
5. Click **Deploy**. (You can also leave env vars blank and paste the Web App URL later inside the app's **Connect Sheet** button.)

## Local Development

```bash
npm install
npm run dev
```
