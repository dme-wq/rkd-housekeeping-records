/**
 * RKD HouseKeeping Records — Google Apps Script Backend
 *
 * Bound / Connected Google Sheet:
 *   https://docs.google.com/spreadsheets/d/1yUBr5wUcgJuRvgdfL6qZuM9OAFpY2UMS9IBzJX911Y8/edit
 * Google Drive Folder for Attachments:
 *   https://drive.google.com/drive/folders/1dFQTsTGFzcB7bs-U8zGL4a05gjsYPHxN
 *
 * Deployment Steps:
 * 1. Open the Google Sheet -> Extensions -> Apps Script.
 * 2. Paste this entire file into Code.gs and Save.
 * 3. Click Deploy -> New deployment -> Select type: "Web app".
 * 4. Execute as: "Me" | Who has access: "Anyone".
 * 5. Authorize permissions (Sheets + Drive) and copy the Web App URL into the WebApp Settings.
 */

const CONFIG = {
  SPREADSHEET_ID: '1yUBr5wUcgJuRvgdfL6qZuM9OAFpY2UMS9IBzJX911Y8',
  DRIVE_FOLDER_ID: '1dFQTsTGFzcB7bs-U8zGL4a05gjsYPHxN',
  RECORDS_TAB: 'Records',
  SWEEPER_TAB: 'Sweeper Name',
  ID_PREFIX: 'RKD-HK-R',
};

const EXPECTED_HEADERS = [
  'Timestamp',
  'Unique ID',
  'Entry Date',
  'Shift/Timing',
  'Sweeper Name',
  'Area/Department/Cleaning Task',
  'Notes/Remarks',
  'Photo and PDF Attachement',
];

function getSpreadsheet_() {
  return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
}

function getOrCreateSheet_(ss, name, defaultHeaders) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (defaultHeaders && defaultHeaders.length > 0) {
      sheet.getRange(1, 1, 1, defaultHeaders.length).setValues([defaultHeaders]);
      sheet.getRange(1, 1, 1, defaultHeaders.length).setFontWeight('bold');
    }
  } else if (sheet.getLastRow() === 0 && defaultHeaders && defaultHeaders.length > 0) {
    sheet.getRange(1, 1, 1, defaultHeaders.length).setValues([defaultHeaders]);
    sheet.getRange(1, 1, 1, defaultHeaders.length).setFontWeight('bold');
  }
  return sheet;
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getTimeZone_(ss) {
  return ss.getSpreadsheetTimeZone() || Session.getScriptTimeZone() || 'Asia/Kolkata';
}

function parseEntryDate_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return value;
  }
  const str = String(value || '').trim();
  if (!str) return new Date();

  // Match yyyy-MM-dd
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (isoMatch) {
    return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]), 12, 0, 0);
  }

  // Match dd-MMM-yyyy (e.g. 14-Dec-2026)
  const months = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
    jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  };
  const dmyMatch = /^(\d{1,2})[-\s]([A-Za-z]{3})[-\s](\d{4})$/.exec(str);
  if (dmyMatch) {
    const m = months[dmyMatch[2].toLowerCase()];
    if (m !== undefined) {
      return new Date(Number(dmyMatch[3]), m, Number(dmyMatch[1]), 12, 0, 0);
    }
  }

  const parsed = new Date(str);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
}

function computeNextUniqueId_(recordsSheet, year) {
  const lastRow = recordsSheet.getLastRow();
  let maxSeq = 0;
  const prefix = CONFIG.ID_PREFIX + '/' + year + '/';

  if (lastRow >= 2) {
    const idValues = recordsSheet.getRange(2, 2, lastRow - 1, 1).getValues();
    for (let i = 0; i < idValues.length; i++) {
      const val = String(idValues[i][0] || '').trim();
      if (val.indexOf(prefix) === 0) {
        const seqPart = Number(val.slice(prefix.length));
        if (!isNaN(seqPart) && seqPart > maxSeq) {
          maxSeq = seqPart;
        }
      }
    }
  }

  return prefix + (maxSeq + 1);
}

function getSweepers_(ss) {
  const sheet = getOrCreateSheet_(ss, CONFIG.SWEEPER_TAB, ['Sweeper Name']);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  const values = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  const seen = {};
  const list = [];

  for (let i = 0; i < values.length; i++) {
    const name = String(values[i][0] || '').trim();
    if (name && !seen[name.toLowerCase()]) {
      seen[name.toLowerCase()] = true;
      list.push(name);
    }
  }
  return list;
}

function getRecords_(ss) {
  const sheet = getOrCreateSheet_(ss, CONFIG.RECORDS_TAB, EXPECTED_HEADERS);
  const tz = getTimeZone_(ss);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  const rows = sheet.getRange(2, 1, lastRow - 1, 8).getValues();
  const records = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const hasContent = row.some(function (cell) {
      return String(cell || '').trim() !== '';
    });
    if (!hasContent) continue;

    const rawTs = row[0];
    let timestampFormatted = '';
    let timestampIso = '';
    if (rawTs instanceof Date && !isNaN(rawTs.getTime())) {
      timestampFormatted = Utilities.formatDate(rawTs, tz, 'dd-MMM-yyyy HH:mm:ss');
      timestampIso = rawTs.toISOString();
    } else if (rawTs) {
      const parsedTs = new Date(rawTs);
      if (!isNaN(parsedTs.getTime())) {
        timestampFormatted = Utilities.formatDate(parsedTs, tz, 'dd-MMM-yyyy HH:mm:ss');
        timestampIso = parsedTs.toISOString();
      } else {
        timestampFormatted = String(rawTs);
      }
    }

    const rawEntry = row[2];
    let entryDateFormatted = '';
    let entryDateIso = '';
    if (rawEntry instanceof Date && !isNaN(rawEntry.getTime())) {
      entryDateFormatted = Utilities.formatDate(rawEntry, tz, 'dd-MMM-yyyy');
      entryDateIso = Utilities.formatDate(rawEntry, tz, 'yyyy-MM-dd');
    } else if (rawEntry) {
      const parsedEntry = parseEntryDate_(rawEntry);
      entryDateFormatted = Utilities.formatDate(parsedEntry, tz, 'dd-MMM-yyyy');
      entryDateIso = Utilities.formatDate(parsedEntry, tz, 'yyyy-MM-dd');
    }

    const attachmentRaw = String(row[7] || '').trim();
    const attachmentUrls = attachmentRaw
      ? attachmentRaw
          .split(/[\n,]+/)
          .map(function (u) {
            return u.trim();
          })
          .filter(Boolean)
      : [];

    records.push({
      rowNumber: i + 2,
      timestamp: timestampFormatted,
      timestampIso: timestampIso,
      uniqueId: String(row[1] || '').trim(),
      entryDate: entryDateFormatted,
      entryDateIso: entryDateIso,
      shiftTiming: String(row[3] || '').trim(),
      sweeperName: String(row[4] || '').trim(),
      areaTask: String(row[5] || '').trim(),
      notes: String(row[6] || '').trim(),
      attachmentRaw: attachmentRaw,
      attachments: attachmentUrls.map(function (url, idx) {
        return {
          name: 'Attachment ' + (idx + 1),
          url: url,
        };
      }),
    });
  }

  return records;
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'getData';
    const ss = getSpreadsheet_();
    const tz = getTimeZone_(ss);

    if (action === 'ping') {
      const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID);
      return jsonResponse_({
        ok: true,
        sheetTitle: ss.getName(),
        folderName: folder.getName(),
        serverTime: new Date().toISOString(),
      });
    }

    const recordsSheet = getOrCreateSheet_(ss, CONFIG.RECORDS_TAB, EXPECTED_HEADERS);
    const currentYear = Utilities.formatDate(new Date(), tz, 'yyyy');

    return jsonResponse_({
      ok: true,
      records: getRecords_(ss),
      sweepers: getSweepers_(ss),
      nextUniqueId: computeNextUniqueId_(recordsSheet, currentYear),
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const bodyText = (e && e.postData && e.postData.contents) || '{}';
    const payload = JSON.parse(bodyText);
    const action = payload.action || '';

    const ss = getSpreadsheet_();
    const tz = getTimeZone_(ss);

    if (action === 'addSweeper') {
      const rawName = String(payload.name || '').trim();
      if (!rawName) {
        return jsonResponse_({ ok: false, error: 'Sweeper name cannot be empty.' });
      }

      const sheet = getOrCreateSheet_(ss, CONFIG.SWEEPER_TAB, ['Sweeper Name']);
      const existing = getSweepers_(ss);
      const duplicate = existing.some(function (n) {
        return n.toLowerCase() === rawName.toLowerCase();
      });

      if (!duplicate) {
        sheet.appendRow([rawName]);
        SpreadsheetApp.flush();
      }

      return jsonResponse_({
        ok: true,
        added: !duplicate,
        name: rawName,
        sweepers: getSweepers_(ss),
      });
    }

    if (action === 'addRecord') {
      const recordsSheet = getOrCreateSheet_(ss, CONFIG.RECORDS_TAB, EXPECTED_HEADERS);
      const now = new Date();
      const currentYear = Utilities.formatDate(now, tz, 'yyyy');
      const uniqueId = computeNextUniqueId_(recordsSheet, currentYear);

      const entryDateObj = parseEntryDate_(payload.entryDate);
      const shiftTiming = String(payload.shiftTiming || '').trim();
      const sweeperName = String(payload.sweeperName || '').trim();
      const areaTask = String(payload.areaTask || '').trim();
      const notes = String(payload.notes || '').trim();

      if (!shiftTiming || !sweeperName || !areaTask) {
        return jsonResponse_({
          ok: false,
          error: 'Shift/Timing, Sweeper Name, and Area/Department/Cleaning Task are required.',
        });
      }

      // Upload attachments to target Google Drive folder
      const uploadedUrls = [];
      const uploadedFilesMeta = [];
      const files = Array.isArray(payload.attachments) ? payload.attachments : [];

      if (files.length > 0) {
        const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID);
        const safeId = uniqueId.replace(/\//g, '-');

        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          if (!f || !f.base64) continue;

          const cleanBase64 = String(f.base64).replace(/^data:[^;]+;base64,/, '');
          const bytes = Utilities.base64Decode(cleanBase64);
          const mimeType = f.mimeType || 'application/octet-stream';
          const originalName = String(f.name || 'attachment_' + (i + 1)).replace(/[^\w.\-() ]+/g, '_');
          const driveFileName = safeId + '_' + originalName;

          const blob = Utilities.newBlob(bytes, mimeType, driveFileName);
          const driveFile = folder.createFile(blob);

          try {
            driveFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
          } catch (shareErr) {
            // Keep folder-level permissions if domain restricts Anyone with link
          }

          const url = driveFile.getUrl();
          uploadedUrls.push(url);
          uploadedFilesMeta.push({
            name: originalName,
            url: url,
            mimeType: mimeType,
          });
        }
      }

      const attachmentCellText = uploadedUrls.join('\n');
      const nextRow = recordsSheet.getLastRow() + 1;

      recordsSheet
        .getRange(nextRow, 1, 1, 8)
        .setValues([
          [
            now,
            uniqueId,
            entryDateObj,
            shiftTiming,
            sweeperName,
            areaTask,
            notes,
            attachmentCellText,
          ],
        ]);

      // Apply exact Google Sheet number formatting to Timestamp & Entry Date
      recordsSheet.getRange(nextRow, 1).setNumberFormat('dd-mmm-yyyy hh:mm:ss');
      recordsSheet.getRange(nextRow, 3).setNumberFormat('dd-mmm-yyyy');
      SpreadsheetApp.flush();

      const createdRecord = {
        rowNumber: nextRow,
        timestamp: Utilities.formatDate(now, tz, 'dd-MMM-yyyy HH:mm:ss'),
        timestampIso: now.toISOString(),
        uniqueId: uniqueId,
        entryDate: Utilities.formatDate(entryDateObj, tz, 'dd-MMM-yyyy'),
        entryDateIso: Utilities.formatDate(entryDateObj, tz, 'yyyy-MM-dd'),
        shiftTiming: shiftTiming,
        sweeperName: sweeperName,
        areaTask: areaTask,
        notes: notes,
        attachmentRaw: attachmentCellText,
        attachments: uploadedFilesMeta,
      };

      return jsonResponse_({
        ok: true,
        record: createdRecord,
        nextUniqueId: computeNextUniqueId_(recordsSheet, currentYear),
        records: getRecords_(ss),
      });
    }

    return jsonResponse_({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (ignore) {}
  }
}
