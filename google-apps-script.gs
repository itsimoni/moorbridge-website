const SPREADSHEET_ID = '1U8EsuH1VnGVmcnd9IK3ZOBZ6r6J57uas5BgTeLXd3kg';
const SHEET_NAME = 'Sheet1';
const STATUS_CALLBACK = 'moorbridgeLeadStatus';
const STATUS_CACHE_SECONDS = 21600;

function doPost(e) {
  const cache = CacheService.getScriptCache();
  const lock = LockService.getScriptLock();
  let submissionId = '';
  let lockHeld = false;

  try {
    const data = readSubmission(e);
    submissionId = String(data.submission_id || '').trim();
    if (!/^[a-zA-Z0-9_-]{16,100}$/.test(submissionId)) {
      throw new Error('Missing or invalid submission ID.');
    }
    cache.put(statusKey(submissionId), JSON.stringify({ status: 'pending' }), 300);

    lock.waitLock(10000);
    lockHeld = true;

    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
    if (!sheet) throw new Error('The configured sheet tab was not found.');

    const headers = ensureHeaders(sheet);
    const submissionColumn = headers.indexOf('Submission ID') + 1;
    const leadIdColumn = headers.indexOf('Lead ID') + 1;
    const existing = findSubmission(sheet, submissionColumn, submissionId);
    if (existing) {
      const savedLeadId = String(sheet.getRange(existing, leadIdColumn).getDisplayValue());
      setSubmissionStatus(cache, submissionId, { status: 'saved', leadId: savedLeadId });
      return jsonResponse({ ok: true, leadId: savedLeadId, duplicate: true });
    }

    const leadId = 'lead_' + Utilities.getUuid();
    const row = {
      'Submitted At': new Date(),
      'First Name': clean(data.name),
      'Last Name': clean(data.last_name),
      'Email': clean(data.email),
      'Phone': clean(data.phone),
      'How Deceived': clean(data.loss_place),
      'Loss Amount': clean(data.amount),
      'Consent': data.consent === true || String(data.consent).toLowerCase() === 'true' || String(data.consent).toLowerCase() === 'on' ? 'Yes' : 'No',
      'Lead ID': leadId,
      'Submission ID': submissionId
    };

    sheet.appendRow(headers.map(header => row[header] === undefined ? '' : row[header]));
    setSubmissionStatus(cache, submissionId, { status: 'saved', leadId: leadId });
    return jsonResponse({ ok: true, leadId: leadId, duplicate: false });
  } catch (error) {
    if (submissionId) {
      setSubmissionStatus(cache, submissionId, { status: 'failed' });
    }
    return jsonResponse({ ok: false });
  } finally {
    if (lockHeld) lock.releaseLock();
  }
}

function doGet(e) {
  const callback = String((e && e.parameter && e.parameter.callback) || '');
  const submissionId = String((e && e.parameter && e.parameter.submission_id) || '').trim();
  if (callback !== STATUS_CALLBACK || !/^[a-zA-Z0-9_-]{16,100}$/.test(submissionId)) {
    return javascriptResponse(STATUS_CALLBACK + '({status:"failed"});');
  }

  const cached = CacheService.getScriptCache().get(statusKey(submissionId));
  const status = cached ? JSON.parse(cached) : { status: 'pending' };
  status.submissionId = submissionId;
  return javascriptResponse(callback + '(' + JSON.stringify(status) + ');');
}

function readSubmission(e) {
  if (e && e.postData && e.postData.contents) {
    return JSON.parse(e.postData.contents);
  }
  return (e && e.parameter) || {};
}

function ensureHeaders(sheet) {
  const required = [
    'Submitted At', 'First Name', 'Last Name', 'Email', 'Phone',
    'How Deceived', 'Loss Amount', 'Consent', 'Lead ID', 'Submission ID'
  ];

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(required);
    return required;
  }

  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn())
    .getDisplayValues()[0].map(value => value.trim());
  required.forEach(header => {
    if (!headers.includes(header)) {
      headers.push(header);
      sheet.getRange(1, headers.length).setValue(header);
    }
  });
  return headers;
}

function findSubmission(sheet, column, submissionId) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;
  const match = sheet.getRange(2, column, lastRow - 1, 1)
    .createTextFinder(submissionId)
    .matchEntireCell(true)
    .findNext();
  return match ? match.getRow() : 0;
}

function setSubmissionStatus(cache, submissionId, value) {
  cache.put(statusKey(submissionId), JSON.stringify(value), STATUS_CACHE_SECONDS);
}

function statusKey(submissionId) {
  return 'lead_submission_' + submissionId;
}

function clean(value) {
  const text = String(value || '').trim();
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function javascriptResponse(script) {
  return ContentService
    .createTextOutput(script)
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}
