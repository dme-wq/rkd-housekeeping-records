import {
  DEFAULT_SWEEPERS,
  DRIVE_FOLDER_URL,
  getGasWebAppUrl,
} from '../config';
import type {
  AddRecordPayload,
  DataSnapshot,
  HousekeepingRecord,
} from '../types';
import {
  formatDdMmmYyyy,
  formatTimestamp,
  getOffsetIso,
  getTodayIso,
} from '../utils/date';

const DEMO_RECORDS_KEY = 'rkd_hk_demo_records_v1';
const DEMO_SWEEPERS_KEY = 'rkd_hk_demo_sweepers_v1';

let vercelProxyChecked = false;
let vercelProxyAvailable = false;

async function resolveEndpointUrl(): Promise<string> {
  const direct = getGasWebAppUrl();
  if (direct) return direct;

  if (!vercelProxyChecked) {
    vercelProxyChecked = true;
    try {
      const res = await fetch(`/api/sheets?action=status&_t=${Date.now()}`);
      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = (await res.json()) as { ok?: boolean; configured?: boolean };
          vercelProxyAvailable = Boolean(data.ok && data.configured);
        }
      }
    } catch {
      vercelProxyAvailable = false;
    }
  }

  return vercelProxyAvailable ? '/api/sheets' : '';
}

function computeLocalNextId(records: HousekeepingRecord[]): string {
  const year = String(new Date().getFullYear());
  const prefix = `RKD-HK-R/${year}/`;
  let maxSeq = 0;
  for (const r of records) {
    if (r.uniqueId.startsWith(prefix)) {
      const n = Number(r.uniqueId.slice(prefix.length));
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${maxSeq + 1}`;
}

function seedDemoRecords(): HousekeepingRecord[] {
  const year = new Date().getFullYear();
  const todayIso = getTodayIso();
  const yestIso = getOffsetIso(-1);
  const twoDaysIso = getOffsetIso(-2);

  return [
    {
      rowNumber: 2,
      timestamp: formatTimestamp(new Date(Date.now() - 1000 * 60 * 60 * 28)),
      timestampIso: new Date(Date.now() - 1000 * 60 * 60 * 28).toISOString(),
      uniqueId: `RKD-HK-R/${year}/1`,
      entryDate: formatDdMmmYyyy(twoDaysIso),
      entryDateIso: twoDaysIso,
      shiftTiming: 'Morning Shift',
      sweeperName: 'Ramesh',
      areaTask: 'Floor Cleaning',
      notes: 'Main lobby & ground floor corridor mopped with disinfectant.',
      attachmentRaw: '',
      attachments: [],
    },
    {
      rowNumber: 3,
      timestamp: formatTimestamp(new Date(Date.now() - 1000 * 60 * 60 * 14)),
      timestampIso: new Date(Date.now() - 1000 * 60 * 60 * 14).toISOString(),
      uniqueId: `RKD-HK-R/${year}/2`,
      entryDate: formatDdMmmYyyy(yestIso),
      entryDateIso: yestIso,
      shiftTiming: 'Evening Shift',
      sweeperName: 'Kela',
      areaTask: 'Washroom Sanitization',
      notes: 'All restrooms sanitized, soap dispensers refilled, odor control checked.',
      attachmentRaw: '',
      attachments: [],
    },
    {
      rowNumber: 4,
      timestamp: formatTimestamp(new Date(Date.now() - 1000 * 60 * 45)),
      timestampIso: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
      uniqueId: `RKD-HK-R/${year}/3`,
      entryDate: formatDdMmmYyyy(todayIso),
      entryDateIso: todayIso,
      shiftTiming: 'Morning Shift',
      sweeperName: 'Kanwar Bhan Ji',
      areaTask: 'Department Cleaning',
      notes: 'Accounts & Admin department desks dusted, bins emptied.',
      attachmentRaw: '',
      attachments: [],
    },
  ];
}

function readDemoSweepers(): string[] {
  try {
    const raw = localStorage.getItem(DEMO_SWEEPERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as string[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fallback
  }
  localStorage.setItem(DEMO_SWEEPERS_KEY, JSON.stringify(DEFAULT_SWEEPERS));
  return [...DEFAULT_SWEEPERS];
}

function readDemoRecords(): HousekeepingRecord[] {
  try {
    const raw = localStorage.getItem(DEMO_RECORDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as HousekeepingRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback
  }
  const seeded = seedDemoRecords();
  localStorage.setItem(DEMO_RECORDS_KEY, JSON.stringify(seeded));
  return seeded;
}

async function parseGasJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(
      'Google Apps Script did not return valid JSON. Make sure it is deployed as a Web App with access set to "Anyone".'
    );
  }
}

export async function fetchDataSnapshot(): Promise<DataSnapshot> {
  const url = await resolveEndpointUrl();
  if (!url) {
    const records = readDemoRecords();
    const sweepers = readDemoSweepers();
    return {
      records,
      sweepers,
      nextUniqueId: computeLocalNextId(records),
      serverTime: new Date().toISOString(),
      mode: 'demo',
    };
  }

  const sep = url.includes('?') ? '&' : '?';
  const res = await fetch(`${url}${sep}action=getData&_t=${Date.now()}`, {
    method: 'GET',
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`Sheet sync failed (${res.status})`);
  }

  const data = await parseGasJson<{
    ok: boolean;
    error?: string;
    records: HousekeepingRecord[];
    sweepers: string[];
    nextUniqueId: string;
    serverTime: string;
  }>(res);

  if (!data.ok) {
    throw new Error(data.error || 'Failed to read Google Sheet data.');
  }

  return {
    records: data.records || [],
    sweepers: data.sweepers && data.sweepers.length > 0 ? data.sweepers : DEFAULT_SWEEPERS,
    nextUniqueId: data.nextUniqueId || computeLocalNextId(data.records || []),
    serverTime: data.serverTime || new Date().toISOString(),
    mode: 'live',
  };
}

export async function testGasConnection(url: string): Promise<{
  ok: boolean;
  sheetTitle?: string;
  folderName?: string;
  error?: string;
}> {
  const trimmed = url.trim();
  if (!trimmed) {
    return { ok: false, error: 'Please enter a valid Google Apps Script Web App URL.' };
  }
  const sep = trimmed.includes('?') ? '&' : '?';
  const res = await fetch(`${trimmed}${sep}action=ping&_t=${Date.now()}`, {
    method: 'GET',
    redirect: 'follow',
  });
  if (!res.ok) {
    return { ok: false, error: `HTTP ${res.status} while contacting Apps Script.` };
  }
  return parseGasJson(res);
}

export async function addSweeperToSheet(name: string): Promise<{
  sweepers: string[];
  added: boolean;
}> {
  const cleanName = name.trim();
  if (!cleanName) throw new Error('Sweeper name cannot be empty.');

  const url = await resolveEndpointUrl();
  if (!url) {
    const existing = readDemoSweepers();
    const exists = existing.some((s) => s.toLowerCase() === cleanName.toLowerCase());
    const updated = exists ? existing : [...existing, cleanName];
    localStorage.setItem(DEMO_SWEEPERS_KEY, JSON.stringify(updated));
    return { sweepers: updated, added: !exists };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    redirect: 'follow',
    body: JSON.stringify({ action: 'addSweeper', name: cleanName }),
  });

  if (!res.ok) {
    throw new Error(`Failed to add sweeper (${res.status})`);
  }

  const data = await parseGasJson<{
    ok: boolean;
    error?: string;
    sweepers: string[];
    added: boolean;
  }>(res);

  if (!data.ok) {
    throw new Error(data.error || 'Could not save sweeper to Google Sheet.');
  }

  return { sweepers: data.sweepers, added: data.added };
}

export async function submitRecordToSheet(payload: AddRecordPayload): Promise<{
  record: HousekeepingRecord;
  records: HousekeepingRecord[];
  nextUniqueId: string;
}> {
  const url = await resolveEndpointUrl();

  if (!url) {
    const records = readDemoRecords();
    const now = new Date();
    const uniqueId = computeLocalNextId(records);

    const demoAttachments = payload.attachments.map((att) => ({
      name: att.name,
      url: DRIVE_FOLDER_URL,
      mimeType: att.mimeType,
    }));

    const newRecord: HousekeepingRecord = {
      rowNumber: records.length + 2,
      timestamp: formatTimestamp(now),
      timestampIso: now.toISOString(),
      uniqueId,
      entryDate: formatDdMmmYyyy(payload.entryDate),
      entryDateIso: payload.entryDate,
      shiftTiming: payload.shiftTiming,
      sweeperName: payload.sweeperName,
      areaTask: payload.areaTask,
      notes: payload.notes,
      attachmentRaw: demoAttachments.map((a) => `${a.name} (${a.url})`).join('\n'),
      attachments: demoAttachments,
    };

    const updated = [...records, newRecord];
    localStorage.setItem(DEMO_RECORDS_KEY, JSON.stringify(updated));

    return {
      record: newRecord,
      records: updated,
      nextUniqueId: computeLocalNextId(updated),
    };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    redirect: 'follow',
    body: JSON.stringify({
      action: 'addRecord',
      ...payload,
    }),
  });

  if (!res.ok) {
    throw new Error(`Submission failed (${res.status})`);
  }

  const data = await parseGasJson<{
    ok: boolean;
    error?: string;
    record: HousekeepingRecord;
    records: HousekeepingRecord[];
    nextUniqueId: string;
  }>(res);

  if (!data.ok) {
    throw new Error(data.error || 'Failed to save record to Google Sheet.');
  }

  return {
    record: data.record,
    records: data.records,
    nextUniqueId: data.nextUniqueId,
  };
}
