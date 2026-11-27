'use strict';
/* ===== Import students from a BISE registration / admission return PDF =====
   Reads the PDF on the phone (nothing is uploaded). Works with FPDF-style board returns:
   each student row has Sr #, Name, Father, Address and the father's contact number. */

const latin1 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return s; };
async function inflate(bytes) {
  const ds = new DecompressionStream('deflate');
  const buf = await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer();
  return new Uint8Array(buf);
}
function pdfUnescape(s) {
  return s.replace(/\\(\d{1,3}|[nrtbf()\\])/g, (m, c) => ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' }[c] ?? String.fromCharCode(parseInt(c, 8))));
}
/* returns [{items:[{x,y,t}], hlines:[y...]}] one per content stream (page) */
async function pdfPages(u8) {
  const s = latin1(u8), pages = [], re = /<<((?:[^<>]|<<[^<>]*>>)*)>>\s*stream\r?\n/g;
  let m;
  while ((m = re.exec(s))) {
    const dict = m[1];
    if (!/FlateDecode/.test(dict) || /\/Subtype\s*\/Image/.test(dict)) continue;
    const start = m.index + m[0].length, lm = dict.match(/\/Length\s+(\d+)(\s+\d+\s+R)?/);
    let end = lm && !lm[2] ? start + +lm[1] : s.indexOf('endstream', start);
    if (end < 0) continue;
    let txt;
    try { txt = latin1(await inflate(u8.subarray(start, end))); } catch (e) {
      try { let e2 = s.indexOf('endstream', start); while (e2 > start && /[\r\n\s]/.test(s[e2 - 1])) e2--; txt = latin1(await inflate(u8.subarray(start, e2))); } catch (e3) { continue; }
    }
    if (!/\bBT\b/.test(txt)) continue;
    const items = [], hl = [];
    const bt = /BT([\s\S]*?)ET/g; let b;
    while ((b = bt.exec(txt))) {
      const body = b[1]; let x = null, y = null;
      const td = [...body.matchAll(/(-?[\d.]+)\s+(-?[\d.]+)\s+T[dD]/g)].pop(), tm = [...body.matchAll(/(?:-?[\d.]+\s+){4}(-?[\d.]+)\s+(-?[\d.]+)\s+Tm/g)].pop();
      if (tm) { x = +tm[1]; y = +tm[2]; } else if (td) { x = +td[1]; y = +td[2]; }
      if (x === null) continue;
      let str = '';
      for (const t of body.matchAll(/\(((?:\\[\s\S]|[^\\)])*)\)\s*(?:Tj|'|")|\[((?:\\[\s\S]|[^\]])*)\]\s*TJ/g)) {
        if (t[1] !== undefined) str += pdfUnescape(t[1]);
        else for (const p of t[2].matchAll(/\(((?:\\[\s\S]|[^\\)])*)\)/g)) str += pdfUnescape(p[1]);
      }
      str = str.replace(/\s+/g, ' ').trim(); if (str) items.push({ x, y, t: str });
    }
    for (const l of txt.matchAll(/(-?[\d.]+)\s+(-?[\d.]+)\s+m\s+(-?[\d.]+)\s+(-?[\d.]+)\s+l\s+S/g)) if (Math.abs(+l[2] - +l[4]) < 0.5 && Math.abs(+l[3] - +l[1]) > 250) hl.push(+l[2]);
    for (const r of txt.matchAll(/(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+re/g)) if (Math.abs(+r[3]) > 250) { hl.push(+r[2]); hl.push(+r[2] + +r[4]); }
    pages.push({ items, hl });
  }
  return pages;
}
const titleCase = s => String(s || '').toLowerCase().replace(/(^|[\s.\-'/])([a-z])/g, (m, a, c) => a + c.toUpperCase()).replace(/\s+/g, ' ').trim();
const normName = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

async function parseReturnPDF(file) {
  const u8 = new Uint8Array(await file.arrayBuffer());
  if (latin1(u8.subarray(0, 8)).indexOf('%PDF') < 0) throw new Error('This is not a PDF file');
  if (typeof DecompressionStream === 'undefined') throw new Error('Please update “Android System WebView” from Play Store, then try again');
  const pages = await pdfPages(u8);
  const students = []; let header = '';
  for (const pg of pages) {
    const it = pg.items;
    if (!header) header = it.filter(i => /return|school|board|batch/i.test(i.t)).map(i => i.t).join(' | ');
    // column positions from the header row
    const hx = re => { const h = it.find(i => re.test(i.t)); return h ? h.x : null; };
    const nameX = hx(/^name\b/i) ?? 130, liveX = hx(/^live/i), subjX = hx(/^subjects?/i), bfX = hx(/^b-?form/i);
    const nameL = Math.min(nameX, 130) - 8, nameR = liveX ?? subjX ?? 300, contactL = (bfX ?? 432) - 8;
    const anchors = it.filter(i => i.x < nameL - 20 && /^\d{1,5}$/.test(i.t) && i.y > 40).sort((a, b) => b.y - a.y);
    if (!anchors.length) continue;
    const ys = [...new Set(pg.hl.map(v => Math.round(v * 10) / 10))].sort((a, b) => b - a);
    anchors.forEach((a, k) => {
      let top, bot;
      const above = ys.filter(v => v > a.y), below = ys.filter(v => v < a.y);
      if (ys.length >= 2 && above.length && below.length) { top = Math.min(...above); bot = Math.max(...below); }
      else { top = k ? (anchors[k - 1].y + a.y) / 2 : a.y + 30; bot = anchors[k + 1] ? (anchors[k + 1].y + a.y) / 2 : a.y - 60; }
      const band = it.filter(i => i.y < top && i.y > bot);
      const nameCol = band.filter(i => i.x >= nameL && i.x < nameR - 2).sort((p, q) => q.y - p.y);
      const addr = nameCol.find(i => /^address\s*:/i.test(i.t));
      const names = nameCol.filter(i => i !== addr && /[a-z]/i.test(i.t) && !/^_+$/.test(i.t) && !(addr && i.y < addr.y));
      const nums = band.filter(i => i.x >= contactL).map(i => i.t.replace(/[\s-]/g, ''));
      const phone = nums.find(n => /^(\+?92|0)?3\d{9}$/.test(n)) || '';
      const subj = band.filter(i => subjX !== null && i.x >= subjX - 8 && i.x < contactL).map(i => i.t).join(' ');
      const flags = band.filter(i => i.x < nameL && /[a-z]/i.test(i.t) && !/^_+$/.test(i.t) && !/\d{2}[\/-]\d{2}[\/-]\d{4}/.test(i.t)).map(i => i.t);
      if (!names[0]) return;
      students.push({
        sr: a.t, name: titleCase(names[0].t), father: titleCase(names[1] ? names[1].t : ''),
        address: addr ? addr.t.replace(/^address\s*:\s*/i, '').trim() : '', phone: phone ? (phone.startsWith('3') ? '0' + phone : phone.replace(/^\+?92/, '0')) : '',
        group: /\bBIO\b/i.test(subj) ? 'Biology' : /\b(COMP|CS)\b/i.test(subj) ? 'Computer' : '', flags
      });
    });
  }
  // de-duplicate by Sr # (same student repeated on page breaks)
  const seen = new Set(), list = students.filter(s => { const k = s.sr + '|' + normName(s.name); if (seen.has(k)) return false; seen.add(k); return true; });
  const bm = header.match(/(20\d{2})\s*-\s*(\d{2,4})/);
  let guessCls = null;
  if (bm) { const now = new Date(), acad = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1, diff = acad - +bm[1]; guessCls = diff <= 0 ? '9' : diff === 1 ? '10' : null; }
  return { list, header, guessCls };
}

/* ---------- UI ---------- */
ACT.importPdf = b => {
  const [sc0, c0] = b.dataset.k.split('-');
  sheet(`<h3>📥 Import students from PDF</h3>
  <p class="hint" style="margin:0 0 10px">Choose the board registration / admission return PDF (like <i>return_101055_….PDF</i>). It is read on this phone – nothing is uploaded.</p>
  <input type="file" accept=".pdf,application/pdf" id="impF"><div id="impOut"></div>`, o => {
    $('#impF', o).onchange = async e => {
      const f = e.target.files[0]; if (!f) return; const out = $('#impOut', o);
      out.innerHTML = '<div class="empty">⏳ Reading PDF…</div>';
      let r; try { r = await parseReturnPDF(f); } catch (err) { out.innerHTML = `<div class="empty red">❌ ${esc(err.message || err)}</div>`; return; }
      if (!r.list.length) { out.innerHTML = '<div class="empty red">❌ No students found in this PDF.<br><small>Use the board registration / admission return PDF, the same kind as before.</small></div>'; return; }
      impPreview(o, r, sc0, r.guessCls || c0, c0);
    };
  });
};
function impPreview(o, r, sc, cls, pageCls) {
  const out = $('#impOut', o), L = r.list, noPh = L.filter(s => !s.phone).length;
  const ex = classStudents(sc, cls), match = s => ex.find(x => (normName(x.name) === normName(s.name) && normName(x.father) === normName(s.father)) || (String(x.roll) === String(s.sr) && normName(x.name) === normName(s.name)));
  const upd = L.filter(match).length;
  out.innerHTML = `<div class="card" style="background:var(--l);box-shadow:none;margin-top:10px"><b>✅ Found ${L.length} students</b><br><small>${esc(r.header.split('|').slice(0, 3).join(' · '))}</small>${noPh ? `<br><small class="red">${noPh} without a contact number</small>` : ''}</div>
  <div class="row gap"><div class="field grow"><label>School</label><select id="impS">${Object.values(SCHOOLS).map(s => opt(s.key, s.short, sc)).join('')}</select></div>
  <div class="field grow"><label>Class</label><select id="impC">${CLASSES.map(c => opt(c, ord(c) + ' Class', cls)).join('')}</select></div></div>
  ${r.guessCls && r.guessCls !== pageCls ? `<p class="hint">ℹ️ This file looks like <b>${ord(r.guessCls)} class</b> (batch in the file).</p>` : ''}
  <div class="field"><label>Roll numbers</label><select id="impR">${opt('sr', `Use Sr # from the file (${L[0].sr}, ${L[1] ? L[1].sr : ''}…)`, 'sr')}${opt('seq', 'Number them 1, 2, 3 … in file order', 'sr')}</select></div>
  <div class="gridwrap" style="max-height:34vh"><table class="grid rt"><thead><tr><th>Sr</th><th class="l">Name</th><th class="l">Father</th><th>Contact</th></tr></thead><tbody>
  ${L.map(s => `<tr${match(s) ? ' style="background:#FFF8DC"' : ''}><td>${esc(s.sr)}</td><td class="l">${esc(s.name)}</td><td class="l">${esc(s.father)}</td><td>${s.phone ? esc(s.phone) : '<span class="red">—</span>'}</td></tr>`).join('')}</tbody></table></div>
  ${upd ? `<p class="hint">${upd} already in this class (yellow) – their details will be <b>updated</b>, results kept.</p>` : ''}
  <button class="btn gold full big" id="impGo">📥 Import ${L.length} students</button>`;
  $('#impS', o).onchange = () => impPreview(o, r, $('#impS', o).value, $('#impC', o).value, pageCls);
  $('#impC', o).onchange = () => impPreview(o, r, $('#impS', o).value, $('#impC', o).value, pageCls);
  $('#impGo', o).onclick = () => {
    const S2 = $('#impS', o).value, C2 = $('#impC', o).value, seq = $('#impR', o).value === 'seq';
    const ex2 = classStudents(S2, C2); let added = 0, updated = 0;
    L.forEach((s, i) => {
      const roll = seq ? String(i + 1) : String(s.sr);
      const cur = ex2.find(x => (normName(x.name) === normName(s.name) && normName(x.father) === normName(s.father)) || (String(x.roll) === String(s.sr) && normName(x.name) === normName(s.name)));
      if (cur) { Object.assign(cur, { father: s.father || cur.father, address: s.address || cur.address, fatherContact: s.phone || cur.fatherContact }); if (!seq) cur.roll = roll; updated++; }
      else { D.students.push({ id: uid(), school: S2, cls: C2, name: s.name, roll, father: s.father, section: '', address: s.address, fatherContact: s.phone, elderName: '', elderContact: '' }); added++; }
    });
    save(); closeSheet(); toast(`✔ ${added} added${updated ? ', ' + updated + ' updated' : ''}`);
    location.hash = '#/class/' + ck(S2, C2); route();
  };
}
