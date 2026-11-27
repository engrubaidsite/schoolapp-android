'use strict';
/* ===== Outputs: WhatsApp message, PDF result card, Excel class sheet ===== */

/* ---------- WhatsApp text ---------- */
function buildMessage(st, e) {
  const sc = SCHOOLS[st.school], t = ET[e.type], s = summ(e), pos = position(e);
  const line = '━━━━━━━━━━━━━━━━━━';
  const L = [];
  L.push('السلام علیکم 🌙', `Respected parent of *${st.name}*,`, '');
  L.push(`🏫 *${sc.name}*`, line);
  L.push(`📋 *RESULT CARD — ${t.label.toUpperCase()}*${e.title ? ' (' + e.title + ')' : ''}`, `📅 Date: ${fmtDate(e.date)}`, line);
  L.push(`👤 *Student:* ${st.name}`, `👨 *Father:* ${st.father || '-'}`, `🎓 *Class:* ${ord(st.cls)}${st.section ? ' (' + st.section + ')' : ''}    🔢 *Roll No:* ${st.roll}`, line);
  L.push('📚 *SUBJECT-WISE MARKS*');
  s.subs.forEach(x => {
    const ok = +x.o >= D.settings.pass / 100 * x.t;
    L.push(`${ok ? '🟢' : '🔴'} ${x.n}: *${fmt(x.o)} / ${fmt(x.t)}*  (${(x.o / x.t * 100).toFixed(0)}%)`);
  });
  L.push(line, `✅ *Total:* ${fmt(s.total)} / ${fmt(s.max)}`, `📊 *Percentage:* ${s.pct.toFixed(1)}%`, `🏅 *Grade:* ${s.grade}`, `${s.pass ? '🎉' : '⚠️'} *Result:* ${s.pass ? 'PASS' : 'FAIL'}`);
  if (pos && pos.pos) L.push(`🏆 *Position in class:* ${pos.pos} of ${pos.of}`);
  L.push(`💬 *Remarks:* ${s.remark}`, line, '_Please guide your child to keep improving. JazakAllah._', `— ${D.settings.teacher || 'Class Teacher'}`, `_${sc.short}_`);
  return L.join('\n');
}
const waHTML = txt => esc(txt).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/_([^_\n]+)_/g, '<i>$1</i>');

/* ---------- PDF result card (canvas -> JPEG -> PDF) ---------- */
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
function fitText(c, txt, maxW, size, weight = 'bold') {
  let s = size; c.font = `${weight} ${s}px "Segoe UI",Roboto,Arial,sans-serif`;
  while (c.measureText(txt).width > maxW && s > 14) { s -= 2; c.font = `${weight} ${s}px "Segoe UI",Roboto,Arial,sans-serif`; }
}
const FONT = (sz, w = 'normal') => `${w} ${sz}px "Segoe UI",Roboto,Arial,sans-serif`;

async function drawCard(st, e) {
  const sc = SCHOOLS[st.school], T = ET[e.type], s = summ(e), pos = position(e);
  const W = 1240, H = 1754, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const logo = await loadImg(sc.logo);
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  // watermark
  if (logo) { c.globalAlpha = .05; c.drawImage(logo, W / 2 - 330, H / 2 - 300, 660, 660); c.globalAlpha = 1; }
  // header
  const g = c.createLinearGradient(0, 0, W, 250); g.addColorStop(0, sc.dark); g.addColorStop(1, sc.mid);
  c.fillStyle = g; c.fillRect(0, 0, W, 250);
  c.fillStyle = sc.gold; c.fillRect(0, 250, W, 10);
  c.fillStyle = 'rgba(255,255,255,.06)'; c.beginPath(); c.arc(W - 80, 40, 220, 0, 7); c.fill(); c.beginPath(); c.arc(120, 260, 160, 0, 7); c.fill();
  if (logo) { c.fillStyle = '#fff'; c.beginPath(); c.arc(150, 125, 98, 0, 7); c.fill(); c.drawImage(logo, 62, 37, 176, 176); }
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  fitText(c, sc.name, 880, 50); c.fillText(sc.name, 700, 100);
  c.font = FONT(26, 'italic'); c.fillStyle = sc.gold; c.fillText(sc.tag, 700, 156);
  c.font = FONT(22); c.fillStyle = 'rgba(255,255,255,.8)'; c.fillText('Official Result Card for Parents', 700, 200);
  // ribbon
  const rt = `${T.label.toUpperCase()}${e.title ? '  ·  ' + e.title.toUpperCase() : ''}`;
  fitText(c, rt, 700, 34); const rw = Math.min(900, c.measureText(rt).width + 140);
  c.fillStyle = sc.gold; rr(c, W / 2 - rw / 2, 232, rw, 58, 29); c.fill();
  c.fillStyle = sc.dark; c.fillText(rt, W / 2, 262);
  // info panel
  const iy = 322, ih = 236; c.fillStyle = sc.light; rr(c, 50, iy, W - 100, ih, 26); c.fill();
  c.strokeStyle = sc.mid; c.lineWidth = 3; rr(c, 50, iy, W - 100, ih, 26); c.stroke();
  const info = [['STUDENT NAME', st.name], ['FATHER\'S NAME', st.father || '-'], ['CLASS / SECTION', ord(st.cls) + ' Class' + (st.section ? ' / ' + st.section : '')], ['ROLL NUMBER', String(st.roll)], ['EXAM DATE', fmtDate(e.date)], ['RESULT', s.pass ? 'PASS' : 'FAIL']];
  c.textAlign = 'left';
  info.forEach((r, i) => {
    const col = i % 2, row = Math.floor(i / 2), x = 90 + col * 560, y = iy + 38 + row * 74;
    c.fillStyle = '#6b7a72'; c.font = FONT(19, 'bold'); c.fillText(r[0], x, y);
    c.fillStyle = r[0] === 'RESULT' ? (s.pass ? '#1B7F3B' : '#D32F2F') : '#10231a'; fitText(c, r[1], 480, 32); c.fillText(r[1], x, y + 34);
  });
  // table
  const n = s.subs.length || 1, ty = 588, hh = 58;
  const rowH = Math.max(46, Math.min(110, Math.floor((1255 - ty - hh) / n)));
  c.fillStyle = sc.dark; rr(c, 50, ty, W - 100, hh, 14); c.fill();
  c.fillStyle = '#fff'; c.font = FONT(22, 'bold'); c.textBaseline = 'middle';
  const cx = { sub: 80, obt: 640, tot: 780, pct: 920, st: 1050 };
  c.textAlign = 'left'; c.fillText('SUBJECT', cx.sub, ty + hh / 2);
  c.textAlign = 'center'; c.fillText('OBTAINED', cx.obt + 55, ty + hh / 2); c.fillText('TOTAL', cx.tot + 45, ty + hh / 2); c.fillText('%', cx.pct + 50, ty + hh / 2); c.fillText('STATUS', cx.st + 70, ty + hh / 2);
  s.subs.forEach((x, i) => {
    const y = ty + hh + i * rowH; const ok = +x.o >= D.settings.pass / 100 * x.t; const p = x.o / x.t * 100;
    c.fillStyle = i % 2 ? '#fff' : '#F5F8F6'; c.fillRect(50, y, W - 100, rowH);
    c.fillStyle = '#e1e7e3'; c.fillRect(50, y + rowH - 1, W - 100, 1);
    c.textAlign = 'left'; c.fillStyle = '#10231a'; fitText(c, x.n, 520, rowH > 70 ? 32 : 28, 'bold'); c.fillText(x.n, cx.sub, y + rowH / 2 - (rowH > 64 ? 8 : 0));
    // mini bar under subject name
    if (rowH > 64) { c.fillStyle = '#E3E9E5'; rr(c, cx.sub, y + rowH / 2 + 16, 420, 10, 5); c.fill(); c.fillStyle = ok ? sc.mid : '#D32F2F'; rr(c, cx.sub, y + rowH / 2 + 16, Math.max(8, 420 * Math.min(1, p / 100)), 10, 5); c.fill(); }
    c.textAlign = 'center'; c.font = FONT(rowH > 70 ? 34 : 28, 'bold'); c.fillStyle = ok ? '#10231a' : '#D32F2F'; c.fillText(fmt(x.o), cx.obt + 55, y + rowH / 2);
    c.font = FONT(rowH > 70 ? 30 : 26); c.fillStyle = '#44534b'; c.fillText(fmt(x.t), cx.tot + 45, y + rowH / 2);
    c.fillText(p.toFixed(0) + '%', cx.pct + 50, y + rowH / 2);
    c.fillStyle = ok ? '#DFF2E1' : '#FFD9D9'; rr(c, cx.st + 15, y + rowH / 2 - 17, 110, 34, 17); c.fill();
    c.fillStyle = ok ? '#1B7F3B' : '#C62828'; c.font = FONT(20, 'bold'); c.fillText(ok ? 'PASS' : 'FAIL', cx.st + 70, y + rowH / 2);
  });
  const tEnd = ty + hh + n * rowH;
  c.strokeStyle = sc.mid; c.lineWidth = 3; rr(c, 50, ty, W - 100, hh + n * rowH, 14); c.stroke();
  // summary cards
  const sy = tEnd + 26, ch = 150, cw = (W - 100 - 3 * 24) / 4;
  const cards = [['TOTAL MARKS', `${fmt(s.total)}`, `out of ${fmt(s.max)}`], ['PERCENTAGE', s.pct.toFixed(1) + '%', s.pass ? 'Passed' : 'Not passed'], ['GRADE', s.grade, ''], [pos && pos.pos ? 'POSITION' : 'RESULT', pos && pos.pos ? String(pos.pos) : (s.pass ? 'PASS' : 'FAIL'), pos && pos.pos ? 'of ' + pos.of + (pos.of === 1 ? ' student' : ' students') : (s.pass ? 'Congratulations' : 'Needs improvement')]];
  cards.forEach((k, i) => {
    const x = 50 + i * (cw + 24);
    let bg = sc.dark, fg = '#fff';
    if (i === 2) { bg = GCOL[s.grade][0]; fg = GCOL[s.grade][1]; }
    if (i === 3 && !(pos && pos.pos)) { bg = s.pass ? '#1B7F3B' : '#D32F2F'; }
    if (i === 1) { bg = sc.mid; }
    c.fillStyle = bg; rr(c, x, sy, cw, ch, 24); c.fill();
    c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(x + cw - 20, sy + 20, 70, 0, 7); c.fill();
    c.textAlign = 'center'; c.fillStyle = fg; c.globalAlpha = .85; c.font = FONT(20, 'bold'); c.fillText(k[0], x + cw / 2, sy + 30); c.globalAlpha = 1;
    fitText(c, k[1], cw - 30, 62); c.fillText(k[1], x + cw / 2, sy + 84);
    c.font = FONT(19); c.globalAlpha = .9; c.fillText(k[2], x + cw / 2, sy + 126); c.globalAlpha = 1;
  });
  // percentage bar
  const by = sy + ch + 26; c.fillStyle = '#E3E9E5'; rr(c, 50, by, W - 100, 26, 13); c.fill();
  const bg2 = c.createLinearGradient(50, 0, W - 50, 0); bg2.addColorStop(0, sc.mid); bg2.addColorStop(1, sc.gold);
  c.fillStyle = s.pass ? bg2 : '#D32F2F'; rr(c, 50, by, Math.max(30, (W - 100) * Math.min(1, s.pct / 100)), 26, 13); c.fill();
  // remarks
  const my = by + 50, mh = 96; c.fillStyle = sc.light; rr(c, 50, my, W - 100, mh, 22); c.fill();
  c.fillStyle = sc.gold; rr(c, 50, my, 14, mh, 7); c.fill();
  c.textAlign = 'left'; c.fillStyle = '#6b7a72'; c.font = FONT(19, 'bold'); c.fillText('TEACHER\'S REMARKS', 90, my + 28);
  c.fillStyle = '#10231a'; fitText(c, s.remark, W - 200, 32, 'bold'); c.fillText(s.remark, 90, my + 66);
  // signatures
  const gy = Math.max(my + mh + 55, 1560);
  c.strokeStyle = '#8a978f'; c.lineWidth = 2; c.textAlign = 'center';
  [['Class Teacher' + (D.settings.teacher ? ' (' + D.settings.teacher + ')' : ''), 230], ['Principal', 620], ['Parent\'s Signature', 1010]].forEach(([t, x]) => {
    c.beginPath(); c.moveTo(x - 160, gy); c.lineTo(x + 160, gy); c.stroke(); c.fillStyle = '#44534b'; fitText(c, t, 320, 22, 'bold'); c.fillText(t, x, gy + 28);
  });
  // footer
  c.fillStyle = sc.dark; c.fillRect(0, H - 56, W, 56); c.fillStyle = sc.gold; c.fillRect(0, H - 60, W, 4);
  c.fillStyle = '#fff'; c.font = FONT(20); c.textAlign = 'center'; c.fillText(`${sc.short}  ·  Generated by SchoolApp on ${fmtDate(todayISO())}`, W / 2, H - 28);
  return cv;
}
function buildPDF(pages) {
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (id, fn) => { offs[id] = len; push(`${id} 0 obj\n`); fn(); push('endobj\n'); };
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const n = pages.length, kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>\n'));
  obj(2, () => push(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>\n`));
  pages.forEach((p, i) => {
    const pid = 3 + i * 3, cid = pid + 1, iid = pid + 2, cs = `q 595.28 0 0 841.89 0 0 cm /Im0 Do Q`;
    obj(pid, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${iid} 0 R >> >> /Contents ${cid} 0 R >>\n`));
    obj(cid, () => push(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream\n`));
    obj(iid, () => { push(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`); push(p.bytes); push('\nendstream\n'); });
  });
  const xr = len, total = 3 + n * 3;
  push(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let i = 1; i < total; i++) push(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
async function makePDFBlob(st, e) {
  const cv = await drawCard(st, e);
  const url = cv.toDataURL('image/jpeg', 0.92), bin = atob(url.split(',')[1]), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return buildPDF([{ bytes, w: cv.width, h: cv.height }]);
}
const pdfName = (st, e) => `${st.name.replace(/[^\w]+/g, '_')}_${ET[e.type].label.replace(/\s/g, '')}_${e.date}.pdf`;

/* ---------- sending ---------- */
function markSent(e, k) { D.sent[e.id + ':' + k] = Date.now(); save(); }
function sendMessage(st, e) {
  const num = waNum(st.fatherContact);
  if (!num) { toast('No WhatsApp number saved for this student', 'err'); return false; }
  markSent(e, 'm');
  if (IS_APP) window.AndroidBridge.openWhatsApp(num, buildMessage(st, e));
  else window.open(`https://wa.me/${num}?text=${encodeURIComponent(buildMessage(st, e))}`, '_blank');
  return true;
}
async function sendPDF(st, e, caption) {
  toast('Preparing PDF…');
  const blob = await makePDFBlob(st, e), name = pdfName(st, e), file = new File([blob], name, { type: 'application/pdf' });
  markSent(e, 'p');
  if (IS_APP) { window.AndroidBridge.sendPdf(await blobToB64(blob), name, waNum(st.fatherContact), caption == null ? buildMessage(st, e) : caption); return; }
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text: buildMessage(st, e), title: name }); return; }
    catch (err) { if (err && err.name === 'AbortError') return; }
  }
  download(blob, name);
  const num = waNum(st.fatherContact);
  toast('PDF saved. Attach it in the WhatsApp chat.');
  if (num) setTimeout(() => window.open(`https://wa.me/${num}`, '_blank'), 900);
}
async function previewPDF(st, e) {
  const cv = await drawCard(st, e);
  sheet(`<h3>PDF preview</h3><img class="pdfprev" src="${cv.toDataURL('image/jpeg', .85)}"><div class="row gap"><button class="btn ghost grow" onclick="closeSheet()">Close</button></div>`);
}

/* ---------- XLSX writer ---------- */
const CRCT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = ~0; for (let i = 0; i < b.length; i++) c = CRCT[(c ^ b[i]) & 255] ^ (c >>> 8); return (~c) >>> 0; }
function zip(files, mime) {
  const enc = new TextEncoder(), chunks = [], cen = []; let off = 0;
  for (const f of files) {
    const nm = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(data), sz = data.length;
    const lh = new DataView(new ArrayBuffer(30)); lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(12, 0x21, true); lh.setUint32(14, crc, true); lh.setUint32(18, sz, true); lh.setUint32(22, sz, true); lh.setUint16(26, nm.length, true);
    chunks.push(new Uint8Array(lh.buffer), nm, data);
    const ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true); ch.setUint32(20, sz, true); ch.setUint32(24, sz, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
    cen.push(new Uint8Array(ch.buffer), nm); off += 30 + nm.length + sz;
  }
  const cs = cen.reduce((a, b) => a + b.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cs, true); end.setUint32(16, off, true);
  return new Blob([...chunks, ...cen, new Uint8Array(end.buffer)], { type: mime });
}
const colL = n => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const xe = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
function makeSheet() {
  const fonts = ['<font><sz val="10"/><name val="Arial"/></font>'], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'],
    borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'], xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'], map = {};
  const idx = (a, x) => { let i = a.indexOf(x); if (i < 0) { a.push(x); i = a.length - 1; } return i; };
  const bd = '<border><left style="thin"><color rgb="FFBFC7C2"/></left><right style="thin"><color rgb="FFBFC7C2"/></right><top style="thin"><color rgb="FFBFC7C2"/></top><bottom style="thin"><color rgb="FFBFC7C2"/></bottom><diagonal/></border>';
  const hx = c => { c = String(c).replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join(''); return c.toUpperCase(); };
  const style = (o = {}) => {
    o = { ...o }; if (o.color) o.color = hx(o.color); if (o.bg) o.bg = hx(o.bg);
    const k = JSON.stringify(o); if (map[k] !== undefined) return map[k];
    const f = idx(fonts, `<font>${o.b ? '<b/>' : ''}${o.i ? '<i/>' : ''}<sz val="${o.sz || 10}"/>${o.color ? `<color rgb="FF${o.color}"/>` : ''}<name val="Arial"/></font>`);
    const fl = o.bg ? idx(fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${o.bg}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    const b = o.border ? idx(borders, bd) : 0;
    xfs.push(`<xf numFmtId="${o.fmt || 0}" fontId="${f}" fillId="${fl}" borderId="${b}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyNumberFormat="1"><alignment horizontal="${o.h || 'center'}" vertical="center"${o.wrap ? ' wrapText="1"' : ''}${o.indent ? ' indent="1"' : ''}/></xf>`);
    return map[k] = xfs.length - 1;
  };
  const rows = {}, merges = [], heights = {};
  const put = (r, c, v, s, f) => { (rows[r] = rows[r] || {})[c] = { v, s, f }; };
  const fillRange = (r1, c1, r2, c2, s) => { for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if (!(rows[r] && rows[r][c])) put(r, c, null, s); };
  const merge = (r1, c1, r2, c2, s) => { merges.push(`${colL(c1)}${r1}:${colL(c2)}${r2}`); fillRange(r1, c1, r2, c2, s); };
  const sheetXML = (widths, freeze, drawing) => {
    let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">';
    x += `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0">${freeze ? `<pane xSplit="${freeze.c}" ySplit="${freeze.r}" topLeftCell="${colL(freeze.c + 1)}${freeze.r + 1}" activePane="bottomRight" state="frozen"/>` : ''}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>`;
    x += '<cols>' + widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols><sheetData>';
    Object.keys(rows).map(Number).sort((a, b) => a - b).forEach(r => {
      x += `<row r="${r}"${heights[r] ? ` ht="${heights[r]}" customHeight="1"` : ''}>`;
      Object.keys(rows[r]).map(Number).sort((a, b) => a - b).forEach(c => {
        const o = rows[r][c], ref = colL(c) + r, s = o.s ? ` s="${o.s}"` : '';
        if (o.f) x += `<c r="${ref}"${s}${typeof o.v === 'string' ? ' t="str"' : ''}><f>${xe(o.f)}</f>${o.v === null || o.v === undefined ? '' : `<v>${xe(o.v)}</v>`}</c>`;
        else if (o.v === null || o.v === undefined || o.v === '') x += `<c r="${ref}"${s}/>`;
        else if (typeof o.v === 'number') x += `<c r="${ref}"${s}><v>${o.v}</v></c>`;
        else x += `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xe(o.v)}</t></is></c>`;
      }); x += '</row>';
    });
    x += '</sheetData>' + (merges.length ? `<mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '');
    x += '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="8" orientation="landscape" fitToHeight="0"/>' + (drawing ? '<drawing r:id="rId1"/>' : '') + '</worksheet>';
    return x;
  };
  const stylesXML = () => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0%"/></numFmts><fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="${borders.length}">${borders.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return { style, put, merge, heights, fillRange, sheetXML, stylesXML };
}
function b64bytes(dataUrl) { const bin = atob(dataUrl.split(',')[1]), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b; }

function exportResultsXLSX(g) {
  const sc = SCHOOLS[g.school], T = ET[g.type], X = makeSheet(), st = X.style;
  const studs = classStudents(g.school, g.cls);
  const entries = new Map(); D.entries.filter(e => e.type === g.type && e.date === g.date && (e.title || '') === g.title).forEach(e => entries.set(e.sid, e));
  const subj = ALL_SUBJ, NC = 24, strip = c => c.replace('#', '');
  const dark = strip(sc.dark), mid = strip(sc.mid), gold = strip(sc.gold), light = strip(sc.light);
  X.heights[1] = 36; X.heights[2] = 20; X.heights[3] = 20; X.heights[4] = 5; X.heights[5] = 22; X.heights[7] = 20; X.heights[8] = 44; X.heights[9] = 22;
  for (let r = 1; r <= 3; r++) X.fillRange(r, 1, r, NC, st({ bg: dark }));
  X.fillRange(4, 1, 4, NC, st({ bg: gold }));
  X.put(1, 3, sc.name, st({ b: 1, sz: 22, color: 'FFFFFF', bg: dark })); X.merge(1, 3, 1, 22, st({ b: 1, sz: 22, color: 'FFFFFF', bg: dark }));
  X.put(2, 3, sc.tag, st({ i: 1, sz: 11, color: gold, bg: dark })); X.merge(2, 3, 2, 22, st({ i: 1, sz: 11, color: gold, bg: dark }));
  X.put(3, 3, `★  ${T.label.toUpperCase()}${g.title ? ' - ' + g.title.toUpperCase() : ''}  |  CLASS ${g.cls}TH  |  ${fmtDate(g.date)}  |  RESULT CARD  ★`, st({ b: 1, sz: 11, color: 'DDEEDD', bg: dark })); X.merge(3, 3, 3, 22, st({ b: 1, sz: 11, color: 'DDEEDD', bg: dark }));
  X.fillRange(5, 1, 5, NC, st({ bg: light }));
  X.put(5, 1, `Pass marks: ${D.settings.pass}% in every subject.   Grades: ` + D.settings.scale.map(s => `${s.g} ≥ ${s.min}%`).join(', '), st({ i: 1, sz: 9, color: '555555', bg: light, h: 'left', indent: 1 })); X.merge(5, 1, 5, NC, st({ i: 1, sz: 9, color: '555555', bg: light, h: 'left', indent: 1 }));
  const grp = (c1, c2, t) => { X.put(7, c1, t, st({ b: 1, color: dark, bg: gold })); X.merge(7, c1, 7, c2, st({ b: 1, color: dark, bg: gold })); };
  grp(1, 4, 'STUDENT DETAILS'); grp(5, 16, 'SUBJECT-WISE MARKS OBTAINED'); grp(17, 24, 'RESULT');
  const heads = ['Sr.', 'Roll No.', 'Student Name', "Father's Name", ...subj, 'Total Marks', 'Out Of', 'Percent-age', 'Grade', 'Subjects Failed', 'Result', 'Remarks', 'Position'];
  heads.forEach((h, i) => X.put(8, i + 1, h, st({ b: 1, color: 'FFFFFF', bg: (i >= 4 && i <= 15 && i % 2 === 0) ? mid : dark, wrap: 1 })));
  X.merge(9, 1, 9, 4, st({ b: 1, color: dark, bg: light, h: 'right', border: 1 })); X.put(9, 1, 'MAXIMUM MARKS (per subject)  >', st({ b: 1, color: dark, bg: light, h: 'right', border: 1 }));
  const first = [...entries.values()][0];
  subj.forEach((s, i) => { const f = first && first.subjects.find(x => x.n === s); X.put(9, 5 + i, f ? +f.t : null, st({ b: 1, color: '0000FF', bg: 'FFF2B3', border: 1 })); });
  X.put(9, 17, null, st({ b: 1, bg: light, border: 1 })); X.fillRange(9, 17, 9, 24, st({ bg: light, border: 1 }));
  X.put(9, 17, Math.round(subj.reduce((a, s) => { const f = first && first.subjects.find(x => x.n === s); return a + (f ? +f.t : 0); }, 0)), st({ b: 1, bg: light, border: 1 }), `SUM(E9:P9)`);
  let r = 10; const rowsData = [];
  studs.forEach((s, i) => {
    const e = entries.get(s.id), z = i % 2 ? 'FFFFFF' : 'F4F9F1', base = { border: 1, bg: z };
    X.heights[r] = 21;
    X.put(r, 1, i + 1, st({ ...base, color: '7F7F7F' })); X.put(r, 2, s.roll, st({ ...base, color: '0000FF' }));
    X.put(r, 3, s.name, st({ ...base, color: '0000FF', h: 'left', indent: 1 })); X.put(r, 4, s.father || '', st({ ...base, color: '0000FF', h: 'left', indent: 1 }));
    let sm = null;
    subj.forEach((n, j) => {
      const f = e && e.subjects.find(x => x.n === n && x.o !== null && x.o !== '' && x.o !== undefined);
      const bad = f && +f.o < D.settings.pass / 100 * f.t;
      X.put(r, 5 + j, f ? +f.o : null, st({ ...base, color: bad ? 'C00000' : '0000FF', b: bad ? 1 : 0, bg: bad ? 'FFC7CE' : z }));
    });
    if (e) {
      sm = summ(e); const pos = position(e); rowsData.push({ s, sm, pos });
      X.put(r, 17, sm.total, st({ ...base, b: 1 }), `SUM(E${r}:P${r})`);
      X.put(r, 18, sm.max, st({ ...base }));
      X.put(r, 19, sm.max ? sm.total / sm.max : 0, st({ ...base, b: 1, fmt: 164 }), `IF(R${r}=0,0,Q${r}/R${r})`);
      X.put(r, 20, sm.grade, st({ ...base, b: 1, bg: GCOL[sm.grade][0].slice(1), color: GCOL[sm.grade][1].slice(1) }));
      X.put(r, 21, sm.fails, st(base));
      X.put(r, 22, sm.pass ? 'PASS' : 'FAIL', st({ ...base, b: 1, color: sm.pass ? '1B7F3B' : 'C00000', bg: sm.pass ? 'DFF2E1' : 'FFC7CE' }));
      X.put(r, 23, sm.remark, st({ ...base, sz: 9, h: 'left', indent: 1 }));
      X.put(r, 24, pos && pos.pos ? pos.pos : null, st({ ...base, b: 1 }));
    } else { for (let c = 17; c <= 24; c++) X.put(r, c, null, st(base)); X.put(r, 23, 'No result saved', st({ ...base, sz: 9, i: 1, color: '999999', h: 'left', indent: 1 })); }
    r++;
  });
  r += 1;
  const pass = rowsData.filter(x => x.sm.pass).length, tot = rowsData.length;
  const avg = tot ? rowsData.reduce((a, x) => a + x.sm.pct, 0) / tot : 0;
  const stats = [['Students appeared', tot], ['Passed', pass], ['Failed', tot - pass], ['Pass percentage', tot ? pass / tot : 0, 164], ['Class average', tot ? avg / 100 : 0, 164], ['Topper', (rowsData.find(x => x.pos && x.pos.pos === 1) || {}).s ? rowsData.find(x => x.pos && x.pos.pos === 1).s.name : '-']];
  X.merge(r, 1, r, 4, st({ b: 1, color: 'FFFFFF', bg: dark })); X.put(r, 1, 'CLASS STATISTICS', st({ b: 1, color: 'FFFFFF', bg: dark })); r++;
  stats.forEach((s, i) => { const lab = st({ b: 1, color: dark, bg: i % 2 ? 'FFFFFF' : light, h: 'left', border: 1, indent: 1 }); X.merge(r, 1, r, 3, lab); X.put(r, 1, s[0], lab); X.put(r, 4, s[1], st({ b: 1, bg: i % 2 ? 'FFFFFF' : light, border: 1, fmt: s[2] || 0 })); r++; });
  r += 2;
  [['Class In-charge', 3, 4], ['Examination In-charge', 8, 11], ['Principal', 13, 16]].forEach(([t, a, b]) => { X.merge(r, a, r, b, st({ b: 1, color: dark })); X.put(r, a, t, st({ b: 1, color: dark })); });
  const widths = [5, 9, 24, 24, ...Array(12).fill(12.5), 10, 9, 9, 8, 9, 9, 38, 9];
  const sheetName = `${g.school} ${g.cls} ${T.label}`.slice(0, 31);
  const logoBytes = b64bytes(sc.logo), E = n => Math.round(n * 9525);
  const drawing = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    [[0, 8], [22, 150]].map(([col, off], i) => `<xdr:oneCellAnchor><xdr:from><xdr:col>${col}</xdr:col><xdr:colOff>${E(off)}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>${E(6)}</xdr:rowOff></xdr:from><xdr:ext cx="${E(92)}" cy="${E(92)}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${i + 2}" name="Logo${i + 1}"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${E(92)}" cy="${E(92)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`).join('') + '</xdr:wsDr>';
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', RN = 'http://schemas.openxmlformats.org/package/2006/relationships', RO = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const files = [
    { name: '[Content_Types].xml', data: H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>' },
    { name: '_rels/.rels', data: H + `<Relationships xmlns="${RN}"><Relationship Id="rId1" Type="${RO}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: 'xl/workbook.xml', data: H + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${RO}"><bookViews><workbookView/></bookViews><sheets><sheet name="${xe(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: H + `<Relationships xmlns="${RN}"><Relationship Id="rId1" Type="${RO}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${RO}/styles" Target="styles.xml"/></Relationships>` },
    { name: 'xl/styles.xml', data: X.stylesXML() },
    { name: 'xl/worksheets/sheet1.xml', data: X.sheetXML(widths, { r: 9, c: 4 }, true) },
    { name: 'xl/worksheets/_rels/sheet1.xml.rels', data: H + `<Relationships xmlns="${RN}"><Relationship Id="rId1" Type="${RO}/drawing" Target="../drawings/drawing1.xml"/></Relationships>` },
    { name: 'xl/drawings/drawing1.xml', data: drawing },
    { name: 'xl/drawings/_rels/drawing1.xml.rels', data: H + `<Relationships xmlns="${RN}"><Relationship Id="rId1" Type="${RO}/image" Target="../media/image1.png"/></Relationships>` },
    { name: 'xl/media/image1.png', data: logoBytes }
  ];
  return zip(files, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
