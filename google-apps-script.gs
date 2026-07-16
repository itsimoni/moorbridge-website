const SPREADSHEET_ID = '1LYzRnphaA3N70bY0V0e85UxFsZdqwFZO5VK-uETA4ko';
const SHEET_NAME = 'Sheet1';

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
    if (!sheet) throw new Error('Sheet tab "' + SHEET_NAME + '" was not found.');

    const data = JSON.parse(e.postData.contents || '{}');
    const headers = [
      'Submitted At',
      'First Name',
      'Last Name',
      'Email',
      'Phone',
      'How Deceived',
      'Loss Amount',
      'Consent'
    ];

    if (sheet.getLastRow() === 0) sheet.appendRow(headers);

    sheet.appendRow([
      new Date(),
      clean(data.name),
      clean(data.last_name),
      clean(data.email),
      clean(data.phone),
      clean(data.loss_place),
      clean(data.amount),
      data.consent ? 'Yes' : 'No'
    ]);

    return jsonResponse({ ok: true });
  } catch (error) {
    return jsonResponse({ ok: false, error: error.message });
  } finally {
    lock.releaseLock();
  }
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
