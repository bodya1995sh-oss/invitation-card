/**
 * Google Apps Script для автоматичного запису відповідей із листівки
 * у Google Таблицю в папці «Запрошення».
 *
 * Як підключити:
 * 1. Відкрийте Google Таблицю -> Розширення -> Apps Script.
 * 2. Вставте цей код і збережіть.
 * 3. Розгорнути -> Нове розгортання -> Вебдодаток.
 *    - Виконувати як: Я (власник)
 *    - Доступ: Усі (Anyone)
 * 4. Скопіюйте отриманий URL і вставте у поле rsvpEndpoint в event-config.js.
 */

const SHEET_NAME = "Відповіді";

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    const data = JSON.parse(raw);

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_NAME);
      sheet.appendRow([
        "Дата відповіді",
        "Ім'я",
        "Статус",
        "Напої",
        "Кількість гостей",
        "Роль із квізу",
        "Примітки",
      ]);
      sheet.getRange(1, 1, 1, 7).setFontWeight("bold");
    }

    const drinks = Array.isArray(data.drinks) ? data.drinks.join(", ") : "";
    const statusLabel = data.status === "yes" ? "Буду" : "Не буду";

    sheet.appendRow([
      new Date(),
      data.name || "",
      statusLabel,
      drinks,
      Number(data.guests) || 0,
      data.role || "",
      data.notes || "",
    ]);

    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(
      ContentService.MimeType.JSON
    );
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
