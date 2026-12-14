export type ShiftType = 'Morning Shift' | 'Evening Shift';

export interface AttachmentItem {
  name: string;
  url: string;
  mimeType?: string;
}

export interface PendingFile {
  id: string;
  file: File;
  name: string;
  mimeType: string;
  size: number;
  previewUrl?: string;
  base64?: string;
}

export interface HousekeepingRecord {
  rowNumber?: number;
  timestamp: string;
  timestampIso: string;
  uniqueId: string;
  entryDate: string; // dd-MMM-yyyy
  entryDateIso: string; // yyyy-MM-dd
  shiftTiming: ShiftType | string;
  sweeperName: string;
  areaTask: string;
  notes: string;
  attachmentRaw: string;
  attachments: AttachmentItem[];
}

export interface AddRecordPayload {
  entryDate: string; // yyyy-MM-dd
  shiftTiming: ShiftType;
  sweeperName: string;
  areaTask: string;
  notes: string;
  attachments: Array<{
    name: string;
    mimeType: string;
    base64: string;
  }>;
}

export interface FilterState {
  search: string;
  sweeper: string;
  shift: string;
  areaTask: string;
  dateFrom: string; // yyyy-MM-dd or ''
  dateTo: string; // yyyy-MM-dd or ''
}

export type SyncMode = 'live' | 'demo';

export interface DataSnapshot {
  records: HousekeepingRecord[];
  sweepers: string[];
  nextUniqueId: string;
  serverTime: string;
  mode: SyncMode;
}
