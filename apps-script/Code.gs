// Film Kartlarım → "Film Günlüğüm" tablosu köprüsü.
// Tabloda: Uzantılar → Apps Script → bu kodu yapıştır → Dağıt → Yeni dağıtım → Web uygulaması
// (Yürüten: Ben, Erişim: Herkes). Çıkan /exec adresini uygulamaya ?api= ile bir kez ver.

const SEEN = 'Günlük', WANT = 'İzlenecekler', STATE = '_kayit';

function sheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
    if (name === STATE) sh.hideSheet();
  }
  return sh;
}

// Her görünür sayfanın en sağına gizli bir "id" sütunu ekler; satırları güncellemek için gerekiyor.
function idCol_(sh) {
  const last = Math.max(sh.getLastColumn(), 1);
  const head = sh.getRange(1, 1, 1, last).getValues()[0];
  let c = head.indexOf('id') + 1;
  if (!c) {
    c = last + 1;
    sh.getRange(1, c).setValue('id');
    sh.hideColumns(c);
  }
  return c;
}

function removeId_(sh, id) {
  const c = idCol_(sh), n = sh.getLastRow();
  if (n < 2) return;
  const ids = sh.getRange(2, c, n - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === id) sh.deleteRow(i + 2);
}

function put_(sh, id, row) {
  const c = idCol_(sh);
  const full = row.slice();
  while (full.length < c - 1) full.push('');
  full[c - 1] = id;
  sh.appendRow(full);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents);
    const id = String(d.id || '');
    if (!id) return out_({ ok: false });
    const seen = sheet_(SEEN, ['Orijinal Ad', 'Türkçe Ad', 'Yıl', 'Tür', 'Yönetmen', 'Puan (/10)', 'Yorum', 'İzleme Tarihi', 'Nerede', 'Tekrar izler miyim?', 'Not']);
    const want = sheet_(WANT, ['Orijinal Ad', 'Türkçe Ad', 'Yıl', 'Tür', 'Neden ilgimi çekti / kim önerdi']);
    const st = sheet_(STATE, ['id', 'durum']);
    removeId_(seen, id);
    removeId_(want, id);
    removeId_(st, id);
    if (d.del) return out_({ ok: true });
    if (d.status === 'seen') {
      put_(seen, id, [d.o, d.t, d.y, d.g, d.d, d.puan === '' ? '' : d.puan, d.yorum, d.tarih, d.nerede, d.tekrar, d.puan === '' ? 'Hatırlamıyorum' : '']);
    } else if (d.status === 'want') {
      put_(want, id, [d.o, d.t, d.y, d.g, '']);
    }
    const s = { status: d.status, puan: d.puan === '' ? '' : String(d.puan), yorum: d.yorum || '', tarih: d.tarih || '', nerede: d.nerede || '', tekrar: d.tekrar || '', ts: d.ts || Date.now() };
    st.appendRow([id, JSON.stringify(s)]);
    return out_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  const st = sheet_(STATE, ['id', 'durum']);
  const n = st.getLastRow();
  const items = n < 2 ? [] : st.getRange(2, 1, n - 1, 2).getValues().map(r => {
    try { return { id: String(r[0]), s: JSON.parse(r[1]) }; } catch (err) { return null; }
  }).filter(Boolean);
  return out_({ items: items });
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
