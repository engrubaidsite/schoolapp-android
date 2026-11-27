'use strict';
/* ===== SchoolApp screens & routing ===== */
const ACT = {}, INP = {};
let EF = null, BF = null, TD = 'tests', SC = { cls: '', type: 'term', gi: '' }, SI = { cls: '', sid: '', type: 'term', gi: '' };
const opt = (v, l, sel) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(l)}</option>`;
const badge = g => `<span class="gbadge" style="background:${GCOL[g][0]};color:${GCOL[g][1]}">${g}</span>`;
const initials = n => (n || '?').trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
const typeOpts = sel => Object.entries(ET).map(([k, v]) => opt(k, v.label, sel)).join('');
const groupOpts = (gs, sel) => gs.map((g, i) => opt(i, gLabel(g) + ` (${g.n})`, sel)).join('');

/* ---------- shell ---------- */
function paint(scr) {
  const th = scr.school ? SCHOOLS[scr.school] : { dark: '#0B1F4B', mid: '#0E7C86', gold: '#F2B705', light: '#E6F1F4' };
  const b = document.body.style; b.setProperty('--p', th.dark); b.setProperty('--m', th.mid); b.setProperty('--g', th.gold); b.setProperty('--l', th.light);
  $('#bar').innerHTML = `${scr.back ? '<button class="ib" data-act="back" aria-label="Back">‹</button>' : `<img class="blogo" src="${LOGO_ARA}" alt="">`}
    <div class="bt"><div class="t1">${esc(scr.title)}</div>${scr.sub ? `<div class="t2">${esc(scr.sub)}</div>` : ''}</div>${scr.right || ''}`;
  $('#app').innerHTML = scr.html; window.scrollTo(0, 0);
  if (scr.mount) scr.mount();
}
ACT.back = () => { if (history.length > 1) history.back(); else location.hash = '#/home'; };
function route() {
  closeSheet();
  const p = (location.hash || '#/home').slice(1).split('/').filter(Boolean).map(decodeURIComponent);
  const m = { home, students: studentsScr, class: classScr, student: studentScr, entry: entryScr, bulk: bulkScr, teacher: teacherScr, results: resultsScr, send: sendScr, settings: settingsScr }[p[0] || 'home'] || home;
  let scr; try { scr = m(p); } catch (err) { console.error(err); scr = { title: 'Oops', back: true, html: `<div class="card">Something went wrong: ${esc(err.message)}</div>` }; }
  paint(scr);
}
window.addEventListener('hashchange', route);
document.addEventListener('click', e => {
  const a = e.target.closest('[data-go]'); if (a && !e.target.closest('[data-stop]')) { location.hash = a.dataset.go; return; }
  const b = e.target.closest('[data-act]'); if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b, e);
});
['input', 'change'].forEach(ev => document.addEventListener(ev, e => {
  const el = e.target.closest('[data-in]'); if (!el) return;
  const isChg = el.dataset.chg !== undefined; if ((ev === 'change') !== isChg) return;
  if (INP[el.dataset.in]) INP[el.dataset.in](el, e);
}));
document.addEventListener('submit', e => e.preventDefault());

/* ---------- HOME ---------- */
function home() {
  const days = D.settings.lastBackup ? Math.floor((Date.now() - D.settings.lastBackup) / 864e5) : null;
  const nag = D.students.length && (days === null || days > 14) ? `<div class="nag" data-go="#/settings">💾 ${days === null ? 'You have not backed up yet.' : 'Last backup was ' + days + ' days ago.'} Tap to back up your data.</div>` : '';
  return {
    title: 'SchoolApp', sub: 'Abdul Rasheed Academy · GMHS', right: '<button class="ib" data-go="#/settings" aria-label="Settings">⚙️</button>',
    html: `<div class="hero"><img src="${LOGO_ARA}" alt=""><div><div class="hi">Assalam-o-Alaikum${D.settings.teacher ? ',' : ''}</div><div class="hn">${esc(D.settings.teacher || 'Teacher')}</div><div class="hs">${D.students.length} students · ${activeClasses().length} active classes</div></div></div>${nag}
    <div class="tiles">
      <button class="tile k1" data-go="#/students"><span class="ti">🎓</span><span class="tt">Student Data</span><span class="ts">Classes, records &amp; results</span></button>
      <button class="tile k2" data-go="#/teacher"><span class="ti">👩‍🏫</span><span class="tt">Teacher Data</span><span class="ts">Private tests &amp; class result sheets</span></button>
      <button class="tile k3" data-go="#/send"><span class="ti">📤</span><span class="tt">Send to Parents</span><span class="ts">WhatsApp message + PDF result card</span></button>
    </div>`
  };
}

/* ---------- STUDENTS ---------- */
function studentsScr() {
  const card = sc => {
    const s = SCHOOLS[sc];
    return `<div class="card school" style="--p:${s.dark};--m:${s.mid}"><div class="sh"><img src="${s.logo}" alt=""><div><div class="sn">${esc(s.name)}</div><div class="st">${esc(s.tag)}</div></div></div>
    ${CLASSES.map(c => { const k = ck(sc, c), on = D.active[k], n = classStudents(sc, c).length;
      return `<div class="crow ${on ? '' : 'off'}" data-go="#/class/${k}"><div class="cn"><b>${ord(c)} Class</b><small>${n} student${n === 1 ? '' : 's'} · ${on ? 'Active' : 'Not active'}</small></div>
      <label class="switch" data-stop onclick="event.stopPropagation()"><input type="checkbox" ${on ? 'checked' : ''} data-in="active" data-k="${k}" data-chg><i></i></label><span class="chev">›</span></div>`; }).join('')}</div>`;
  };
  return { title: 'Student Data', sub: 'Choose a school and class', back: true, html: card('GMHS') + card('ARA') + '<p class="hint">Switch a class <b>Active</b> or <b>Not active</b> as the year changes. Only active classes appear in “Send to Parents”.</p>' };
}
INP.active = el => { D.active[el.dataset.k] = el.checked; save(); toast(`${ckShort(el.dataset.k)} is now ${el.checked ? 'active' : 'not active'}`); route(); };

/* ---------- CLASS ---------- */
let CQ = '';
function classScr(p) {
  const k = p[1], [sc, c] = k.split('-'), s = SCHOOLS[sc], list = classStudents(sc, c);
  return {
    title: `${ord(c)} Class`, sub: s.short + (D.active[k] ? '' : ' · not active'), back: true, school: sc,
    html: `<div class="row gap wrap"><button class="btn grow" data-act="addStudent" data-s="${sc}" data-c="${c}">＋ Add student</button><button class="btn gold grow" data-go="#/bulk/${k}">⚡ Bulk entry (whole class)</button></div>
    <button class="btn ghost full" data-act="importPdf" data-k="${k}">📥 Import students from board PDF</button>
    <input class="search" placeholder="🔍 Search name or roll no…" data-in="cq" value="${esc(CQ)}">
    <div id="clist">${classList(sc, c)}</div>`
  };
}
function classList(sc, c) {
  const q = CQ.toLowerCase(), list = classStudents(sc, c).filter(s => !q || (s.name + ' ' + s.roll + ' ' + s.father).toLowerCase().includes(q));
  if (!list.length) return `<div class="empty">${D.students.some(s => s.school === sc && s.cls === c) ? 'No match.' : 'No students yet.<br>Tap “Add student” to begin.'}</div>`;
  return list.map(s => `<div class="srow" data-go="#/student/${s.id}"><div class="av">${esc(s.roll)}</div><div class="si"><b>${esc(s.name)}</b><small>S/o ${esc(s.father || '-')}${s.section ? ' · Sec ' + esc(s.section) : ''}</small></div><span class="cnt">${studentEntries(s.id).length}</span><button class="ib sm" data-stop data-act="delStudent" data-id="${s.id}" aria-label="Delete">🗑️</button></div>`).join('');
}
INP.cq = el => { CQ = el.value; const [sc, c] = location.hash.split('/')[2].split('-'); $('#clist').innerHTML = classList(sc, c); };
ACT.addStudent = b => studentForm(b.dataset.s, b.dataset.c);
ACT.delStudent = async b => {
  const st = S(b.dataset.id); if (!await ask(`Delete ${st.name} and all their results?`)) return;
  D.students = D.students.filter(x => x.id !== st.id); D.entries = D.entries.filter(e => e.sid !== st.id); save(); toast('Student deleted'); route();
};
function studentForm(school, cls, id) {
  const st = id ? S(id) : { school, cls, name: '', roll: '', father: '', section: '', address: '', fatherContact: '', elderName: '', elderContact: '' };
  const f = (k, l, ph = '', type = 'text') => `<div class="field"><label>${l}</label><input id="f_${k}" type="${type}" placeholder="${ph}" value="${esc(st[k])}"></div>`;
  sheet(`<h3>${id ? 'Edit student details' : 'Add student'}</h3>${f('name', 'Student name *')}
    <div class="row gap"><div class="grow">${f('roll', 'Roll no. *', '', 'text')}</div><div class="field grow"><label>Class</label><select id="f_cls">${CLASSES.map(c => opt(c, ord(c) + ' Class', st.cls)).join('')}</select></div></div>
    ${f('father', "Father's name *")}${f('section', 'Section', 'e.g. A')}${f('address', 'Address')}
    ${f('fatherContact', "Father's contact (WhatsApp) *", '03XX XXXXXXX', 'tel')}${f('elderName', 'Father or other elder – name')}${f('elderContact', 'Elder contact number', '03XX XXXXXXX', 'tel')}
    <div class="row gap"><button class="btn ghost grow" onclick="closeSheet()">Cancel</button><button class="btn grow" id="sfSave">Save</button></div>`, o => {
    $('#sfSave', o).onclick = () => {
      const v = k => $('#f_' + k, o).value.trim(), name = v('name'), roll = v('roll'), cl = $('#f_cls', o).value;
      if (!name || !roll || !v('father') || !v('fatherContact')) return toast('Please fill name, roll no, father name and contact', 'err');
      if (D.students.some(x => x.school === st.school && x.cls === cl && String(x.roll) === roll && x.id !== id)) return toast('This roll no. already exists in that class', 'err');
      const d = { name, roll, cls: cl, father: v('father'), section: v('section'), address: v('address'), fatherContact: v('fatherContact'), elderName: v('elderName'), elderContact: v('elderContact') };
      if (id) Object.assign(st, d); else D.students.push({ id: uid(), school: st.school, ...d });
      save(); closeSheet(); toast(id ? 'Details updated' : 'Student added');
      if (!id && cl !== st.cls) location.hash = '#/class/' + ck(st.school, cl); else route();
    };
  });
}

/* ---------- STUDENT ---------- */
const open = {};
function studentScr(p) {
  const st = S(p[1]); if (!st) return { title: 'Not found', back: true, html: '<div class="empty">Student not found.</div>' };
  const sc = SCHOOLS[st.school], es = studentEntries(st.id);
  const row = (l, v) => `<div class="ir"><span>${l}</span><b>${v ? esc(v) : '<i>-</i>'}</b></div>`;
  return {
    title: st.name, sub: `${sc.short} · ${ord(st.cls)} · Roll ${st.roll}`, back: true, school: st.school,
    html: `<div class="card info"><div class="ihead"><div class="av big">${esc(initials(st.name))}</div><div><div class="iname">${esc(st.name)}</div><div class="isub">${esc(sc.short)}</div></div></div>
      ${row('Name', st.name)}${row('Roll no.', st.roll)}${row("Father's name", st.father)}${row('Class', ord(st.cls) + ' Class')}${row('Section', st.section)}${row('Address', st.address)}
      <div class="ir"><span>Father contact</span><b>${st.fatherContact ? `<a href="tel:${esc(st.fatherContact)}">${esc(st.fatherContact)}</a>` : '<i>-</i>'}</b></div>
      ${row('Elder / guardian', st.elderName)}
      <div class="ir"><span>Elder contact</span><b>${st.elderContact ? `<a href="tel:${esc(st.elderContact)}">${esc(st.elderContact)}</a>` : '<i>-</i>'}</b></div>
      <button class="btn full" data-act="editStudent" data-id="${st.id}">✏️ Edit details</button></div>
    <h2 class="sec">Results <small>${es.length}</small></h2>
    ${es.length ? es.map(e => entryCard(e)).join('') : '<div class="empty">No results yet.<br>Tap <b>＋ Entry</b> to add one.</div>'}
    <button class="fab" data-go="#/entry/${st.id}/new">＋ Entry</button>`
  };
}
function entryCard(e) {
  const s = summ(e), t = ET[e.type], x = open[e.id];
  return `<div class="ecard"><div class="eh" data-act="toggleE" data-id="${e.id}"><span class="eti">${t.icon}</span><div class="ei"><b>${t.label}${e.title ? ' · ' + esc(e.title) : ''}</b><small>${fmtDate(e.date)} · ${fmt(s.total)}/${fmt(s.max)} · ${s.pct.toFixed(1)}%</small></div>${badge(s.grade)}<span class="chev ${x ? 'up' : ''}">›</span></div>
  ${x ? `<div class="eb">${s.subs.map(r => { const bad = +r.o < D.settings.pass / 100 * r.t; return `<div class="sm ${bad ? 'bad' : ''}"><span>${esc(r.n)}</span><b>${fmt(r.o)} / ${fmt(r.t)}</b></div>`; }).join('')}
  <div class="sm tot"><span>${s.pass ? '✅ PASS' : '❌ FAIL'}</span><b>${esc(s.remark)}</b></div>
  <div class="row gap"><button class="btn ghost grow" data-go="#/entry/${e.sid}/${e.id}">✏️ Edit</button><button class="btn danger grow" data-act="delEntry" data-id="${e.id}">🗑️ Delete</button></div></div>` : ''}</div>`;
}
ACT.toggleE = b => { open[b.dataset.id] = !open[b.dataset.id]; route(); };
ACT.editStudent = b => { const st = S(b.dataset.id); studentForm(st.school, st.cls, st.id); };
ACT.delEntry = async b => { if (!await ask('Delete this result entry?')) return; D.entries = D.entries.filter(e => e.id !== b.dataset.id); save(); toast('Entry deleted'); route(); };

/* ---------- ENTRY (single student) ---------- */
function entryScr(p) {
  const st = S(p[1]), eid = p[2] === 'new' ? null : p[2];
  if (!st) return { title: 'Not found', back: true, html: '' };
  if (!EF || EF.sid !== st.id || EF.eid !== eid) {
    if (eid) { const e = D.entries.find(x => x.id === eid); EF = { sid: st.id, eid, type: e.type, date: e.date, title: e.title || '', rows: JSON.parse(JSON.stringify(e.subjects)).map(r => ({ n: r.n, o: r.o ?? '', t: r.t ?? '' })) }; }
    else EF = { sid: st.id, eid: null, type: null, date: todayISO(), title: '', rows: [] };
  }
  const head = { title: eid ? 'Edit entry' : 'New entry', sub: `${st.name} · Roll ${st.roll}`, back: true, school: st.school };
  if (!EF.type) return { ...head, html: `<h2 class="sec">What type of entry?</h2><div class="types">${Object.entries(ET).map(([k, v]) => `<button class="tbtn" data-act="pickType" data-t="${k}"><span>${v.icon}</span><b>${v.label}</b><small>${v.note}</small></button>`).join('')}</div>` };
  const t = ET[EF.type];
  return {
    ...head, html: `<div class="card"><div class="row between"><span class="chip">${t.icon} ${t.label}</span>${eid ? '' : '<button class="link" data-act="changeType">change type</button>'}</div>
    <div class="row gap"><div class="field grow"><label>Date</label><input type="date" value="${EF.date}" data-in="edate"></div><div class="field grow"><label>Title (optional)</label><input placeholder="e.g. Chapter 4" value="${esc(EF.title)}" data-in="etitle"></div></div></div>
    <div class="card"><div class="mhead"><span>Subject</span><span>Marks gained</span><span>Total marks</span></div>
    ${EF.rows.map((r, i) => `<div class="mrow"><div class="mname">${esc(r.n)}</div><input type="number" inputmode="decimal" min="0" placeholder="—" value="${r.o}" data-in="emark" data-i="${i}" data-f="o"><input type="number" inputmode="decimal" min="0" placeholder="Total" value="${r.t}" data-in="emark" data-i="${i}" data-f="t"></div>`).join('')}
    <p class="hint">Leave marks empty if the student did not take that subject.</p><div id="esum" class="esum"></div></div>
    <button class="btn full big" data-act="saveEntry">💾 Save entry</button>`,
    mount: () => updESum()
  };
}
ACT.pickType = b => { const t = b.dataset.t; EF.type = t; EF.rows = ET[t].subjects.map(n => ({ n, o: '', t: (D.lastTotals[t] || {})[n] || '' })); route(); };
ACT.changeType = () => { EF.type = null; route(); };
INP.edate = el => EF.date = el.value; INP.etitle = el => EF.title = el.value.trim();
INP.emark = el => { EF.rows[+el.dataset.i][el.dataset.f] = el.value; updESum(); };
function updESum() {
  const box = $('#esum'); if (!box || !EF) return;
  const e = { subjects: EF.rows.map(r => ({ n: r.n, o: r.o === '' ? null : +r.o, t: +r.t || 0 })) }, s = summ(e);
  box.innerHTML = s.subs.length && s.max ? `<div><small>Total</small><b>${fmt(s.total)} / ${fmt(s.max)}</b></div><div><small>Percentage</small><b>${s.pct.toFixed(1)}%</b></div><div><small>Grade</small>${badge(s.grade)}</div>` : '';
}
ACT.saveEntry = () => {
  if (!EF.date) return toast('Please choose a date', 'err');
  const subs = []; let bad = '';
  EF.rows.forEach(r => {
    if (r.o === '' && r.t === '') { subs.push({ n: r.n, o: null, t: null }); return; }
    const o = r.o === '' ? null : +r.o, t = +r.t;
    if (o !== null && (!(t > 0))) bad = `Enter total marks for ${r.n}`;
    else if (o !== null && o > t) bad = `${r.n}: marks gained cannot be more than total`;
    else if (o !== null && o < 0) bad = `${r.n}: marks cannot be negative`;
    subs.push({ n: r.n, o, t: t > 0 ? t : null });
  });
  if (bad) return toast(bad, 'err');
  if (!subs.some(x => x.o !== null)) return toast('Enter marks for at least one subject', 'err');
  D.lastTotals[EF.type] = D.lastTotals[EF.type] || {}; subs.forEach(x => { if (x.t) D.lastTotals[EF.type][x.n] = x.t; });
  if (EF.eid) Object.assign(D.entries.find(e => e.id === EF.eid), { date: EF.date, title: EF.title, subjects: subs });
  else D.entries.push({ id: uid(), sid: EF.sid, type: EF.type, date: EF.date, title: EF.title, subjects: subs, created: Date.now() });
  save(); const sid = EF.sid; EF = null; toast('Entry saved ✔'); location.hash = '#/student/' + sid;
};

/* ---------- BULK ENTRY ---------- */
function bulkPreload() {
  const [sc, c] = BF.k.split('-'); BF.marks = {};
  classStudents(sc, c).forEach(s => {
    const e = D.entries.find(x => x.sid === s.id && x.type === BF.type && x.date === BF.date && (x.title || '') === BF.title);
    if (e) { BF.marks[s.id] = {}; e.subjects.forEach(r => { if (r.o !== null && r.o !== undefined) BF.marks[s.id][r.n] = String(r.o); if (r.t && !BF.totals[r.n]) BF.totals[r.n] = String(r.t); }); }
  });
}
function bulkScr(p) {
  const k = p[1], [sc, c] = k.split('-'), head = { title: 'Bulk entry', sub: `${SCHOOLS[sc].short} · ${ord(c)} Class`, back: true, school: sc };
  if (!BF || BF.k !== k) BF = { k, type: null, date: todayISO(), title: '', totals: {}, marks: {} };
  if (!BF.type) return { ...head, html: `<p class="hint">Enter one exam for the whole class in a single table.</p><h2 class="sec">Which exam?</h2><div class="types">${Object.entries(ET).map(([kk, v]) => `<button class="tbtn" data-act="bulkType" data-t="${kk}"><span>${v.icon}</span><b>${v.label}</b><small>${v.note}</small></button>`).join('')}</div>` };
  const subs = ET[BF.type].subjects, studs = classStudents(sc, c);
  if (!studs.length) return { ...head, html: '<div class="empty">Add students to this class first.</div>' };
  return {
    ...head, html: `<div class="card"><div class="row between"><span class="chip">${ET[BF.type].icon} ${ET[BF.type].label}</span><button class="link" data-act="bulkChange">change</button></div>
    <div class="row gap"><div class="field grow"><label>Date</label><input type="date" value="${BF.date}" data-in="bdate" data-chg></div><div class="field grow"><label>Title (optional)</label><input value="${esc(BF.title)}" data-in="btitle" data-chg></div></div></div>
    <div class="gridwrap"><table class="grid"><thead><tr><th class="sticky">Student</th>${subs.map(n => `<th>${esc(n)}</th>`).join('')}</tr></thead><tbody>
      <tr class="tr-tot"><td class="sticky">TOTAL MARKS →</td>${subs.map((n, i) => `<td><input type="number" inputmode="decimal" data-in="btot" data-n="${i}" value="${BF.totals[n] ?? ((D.lastTotals[BF.type] || {})[n] || '')}" placeholder="Total"></td>`).join('')}</tr>
      ${studs.map(s => `<tr><td class="sticky"><b>${esc(s.roll)}</b> ${esc(s.name)}</td>${subs.map((n, i) => `<td><input type="number" inputmode="decimal" data-in="bmark" data-sid="${s.id}" data-n="${i}" value="${(BF.marks[s.id] || {})[n] ?? ''}" placeholder="—"></td>`).join('')}</tr>`).join('')}
    </tbody></table></div><p class="hint">Leave a box empty if the student was absent / did not take that subject.</p>
    <button class="btn full big" data-act="bulkSave">💾 Save all results</button>`,
    mount: () => { subs.forEach((n, i) => { if (BF.totals[n] === undefined) { const v = (D.lastTotals[BF.type] || {})[n]; if (v) BF.totals[n] = String(v); } }); }
  };
}
ACT.bulkType = b => { BF.type = b.dataset.t; bulkPreload(); route(); };
ACT.bulkChange = () => { BF.type = null; BF.marks = {}; BF.totals = {}; route(); };
INP.bdate = el => { BF.date = el.value; bulkPreload(); route(); };
INP.btitle = el => { BF.title = el.value.trim(); bulkPreload(); route(); };
INP.btot = el => { BF.totals[ET[BF.type].subjects[+el.dataset.n]] = el.value; };
INP.bmark = el => { const n = ET[BF.type].subjects[+el.dataset.n]; (BF.marks[el.dataset.sid] = BF.marks[el.dataset.sid] || {})[n] = el.value; };
ACT.bulkSave = () => {
  const [sc, c] = BF.k.split('-'), subs = ET[BF.type].subjects; if (!BF.date) return toast('Choose a date', 'err');
  const plan = []; let err = '';
  classStudents(sc, c).forEach(s => {
    const m = BF.marks[s.id] || {}, rows = [];
    subs.forEach(n => {
      const o = m[n] === undefined || m[n] === '' ? null : +m[n], t = +BF.totals[n] || 0;
      if (o !== null) { if (!(t > 0)) err = err || `Enter TOTAL marks for ${n}`; else if (o > t || o < 0) err = err || `${s.name}: ${n} marks must be between 0 and ${t}`; }
      rows.push({ n, o, t: t > 0 ? t : null });
    });
    if (rows.some(r => r.o !== null)) plan.push({ s, rows });
  });
  if (err) return toast(err, 'err'); if (!plan.length) return toast('Enter some marks first', 'err');
  D.lastTotals[BF.type] = D.lastTotals[BF.type] || {}; subs.forEach(n => { if (+BF.totals[n] > 0) D.lastTotals[BF.type][n] = +BF.totals[n]; });
  plan.forEach(({ s, rows }) => {
    const ex = D.entries.find(x => x.sid === s.id && x.type === BF.type && x.date === BF.date && (x.title || '') === BF.title);
    if (ex) ex.subjects = rows; else D.entries.push({ id: uid(), sid: s.id, type: BF.type, date: BF.date, title: BF.title, subjects: rows, created: Date.now() });
  });
  save(); const k = BF.k; BF = null; toast(`Saved ${plan.length} results ✔`); location.hash = '#/class/' + k;
};

/* ---------- TEACHER DATA ---------- */
function teacherScr() {
  if (D.settings.pin && sessionStorage.getItem('tdok') !== D.settings.pin)
    return { title: 'Teacher Data', sub: 'Private', back: true, html: `<div class="card pin"><div class="lock">🔒</div><h3>Enter your PIN</h3><input type="password" inputmode="numeric" id="pinIn" maxlength="8" placeholder="PIN"><button class="btn full" data-act="pinGo">Unlock</button></div>` };
  const tabs = `<div class="seg"><button class="${TD === 'tests' ? 'on' : ''}" data-act="tab" data-t="tests">📁 My Tests</button><button class="${TD === 'results' ? 'on' : ''}" data-act="tab" data-t="results">📊 Class Results</button></div>`;
  return { title: 'Teacher Data', sub: 'Private – students never see this', back: true, html: tabs + (TD === 'tests' ? testsTab() : resultsTab()) };
}
ACT.pinGo = () => { if ($('#pinIn').value === D.settings.pin) { sessionStorage.setItem('tdok', D.settings.pin); route(); } else toast('Wrong PIN', 'err'); };
ACT.tab = b => { TD = b.dataset.t; route(); };
function testsTab() {
  const t = todayISO(), list = [...D.tests].sort((a, b) => { const ua = a.date >= t, ub = b.date >= t; if (ua !== ub) return ua ? -1 : 1; return ua ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date); });
  const dd = d => Math.round((new Date(d + 'T00:00') - new Date(t + 'T00:00')) / 864e5);
  return `<button class="btn full" data-act="addTest">＋ Upload a test</button><p class="hint">Upload tests you made with Claude (PDF, Word, images…) and set the test date – they stay on your phone as a reminder. Not visible to students.</p>
  ${list.length ? list.map(x => { const d = dd(x.date), up = d >= 0; return `<div class="card test"><div class="tic">${/pdf/i.test(x.fname) ? '📕' : /doc/i.test(x.fname) ? '📘' : /(png|jpe?g|webp)/i.test(x.fname) ? '🖼️' : '📄'}</div><div class="tinfo"><b>${esc(x.title)}</b><small>${x.cls ? esc(ckShort(x.cls)) + ' · ' : ''}${esc(x.subject || '')} ${x.subject ? '· ' : ''}${fmtDate(x.date)}</small>
    <span class="rem ${up ? 'up' : ''}">${d === 0 ? '⏰ Today' : d === 1 ? '⏰ Tomorrow' : up ? `⏰ In ${d} days` : 'Done · ' + Math.abs(d) + ' days ago'}</span>${x.note ? `<small class="note">${esc(x.note)}</small>` : ''}</div>
    <div class="tact"><button class="ib sm" data-act="openTest" data-id="${x.id}">👁️</button><button class="ib sm" data-act="delTest" data-id="${x.id}">🗑️</button></div></div>`; }).join('') : '<div class="empty">No tests uploaded yet.</div>'}`;
}
ACT.addTest = () => sheet(`<h3>Upload a test</h3><div class="field"><label>File *</label><input type="file" id="t_file"></div><div class="field"><label>Title *</label><input id="t_title" placeholder="e.g. Chemistry – Chapter 5 test"></div>
  <div class="row gap"><div class="field grow"><label>Class</label><select id="t_cls"><option value="">Any</option>${Object.keys(D.active).map(k => opt(k, ckShort(k))).join('')}</select></div><div class="field grow"><label>Subject</label><input id="t_sub" placeholder="Chemistry"></div></div>
  <div class="field"><label>Test date (reminder)</label><input type="date" id="t_date" value="${todayISO()}"></div><div class="field"><label>Note</label><input id="t_note" placeholder="optional"></div>
  <div class="row gap"><button class="btn ghost grow" onclick="closeSheet()">Cancel</button><button class="btn grow" data-act="saveTest">Save</button></div>`);
ACT.saveTest = async () => {
  const f = $('#t_file').files[0], title = $('#t_title').value.trim(); if (!f || !title) return toast('Choose a file and enter a title', 'err');
  const id = uid(); try { await fput(id, f); } catch (e) { return toast('Could not store the file', 'err'); }
  D.tests.push({ id, title, cls: $('#t_cls').value, subject: $('#t_sub').value.trim(), date: $('#t_date').value || todayISO(), note: $('#t_note').value.trim(), fname: f.name, mime: f.type, size: f.size, added: Date.now() });
  save(); closeSheet(); toast('Test saved'); route();
};
ACT.openTest = async b => {
  const x = D.tests.find(t => t.id === b.dataset.id), blob = await fget(x.id); if (!blob) return toast('File not found', 'err');
  if (IS_APP) { window.AndroidBridge.openFile(await blobToB64(blob), x.fname, blob.type || x.mime || 'application/octet-stream'); return; }
  if (/pdf|image/.test(blob.type)) { window.open(URL.createObjectURL(blob), '_blank'); } else download(blob, x.fname);
};
ACT.delTest = async b => { if (!await ask('Delete this test?')) return; await fdel(b.dataset.id); D.tests = D.tests.filter(t => t.id !== b.dataset.id); save(); route(); };

const gKey = g => encodeURIComponent([g.school, g.cls, g.type, g.date, g.title].join('|'));
const gParse = s => { const [school, cls, type, date, title] = decodeURIComponent(s).split('|'); return { school, cls, type, date, title: title || '' }; };
function resultsTab() {
  const all = [];
  Object.keys(D.active).forEach(k => { const [sc, c] = k.split('-'); groupsFor(sc, c, ['term', 'final']).forEach(g => all.push(g)); });
  all.sort((a, b) => b.date.localeCompare(a.date));
  if (!all.length) return '<div class="empty">No Term / Final Term results saved yet.<br><small>When you save a Term Exam or Final Term for students, the class result sheet appears here automatically.</small></div>';
  return all.map(g => {
    const es = D.entries.filter(e => sameGroup(e, g) && S(e.sid) && S(e.sid).school === g.school && S(e.sid).cls === g.cls), ss = es.map(summ), pass = ss.filter(x => x.pass).length, avg = ss.length ? ss.reduce((a, x) => a + x.pct, 0) / ss.length : 0, sc = SCHOOLS[g.school];
    return `<div class="card rcard" style="--m:${sc.mid}"><img src="${sc.logo}" alt=""><div class="ri"><b>${esc(ckShort(ck(g.school, g.cls)))} · ${ET[g.type].label}</b><small>${gLabel(g)}</small><small>${es.length} students · ${pass} passed · avg ${avg.toFixed(1)}%</small></div>
    <div class="ra"><button class="btn sm" data-go="#/results/${gKey(g)}">View</button><button class="btn gold sm" data-act="xl" data-g="${gKey(g)}">⬇ Excel</button></div></div>`;
  }).join('');
}
ACT.xl = b => { const g = gParse(b.dataset.g); download(exportResultsXLSX(g), `${g.school}_${g.cls}th_${ET[g.type].label.replace(/\s/g, '')}_${g.date}.xlsx`); toast('Excel sheet downloaded'); };
function resultsScr(p) {
  const g = gParse(p[1]), studs = classStudents(g.school, g.cls);
  const rows = studs.map(s => { const e = D.entries.find(x => x.sid === s.id && sameGroup(x, g)); return { s, e, sm: e && summ(e), pos: e && position(e) }; });
  return {
    title: `${ckShort(ck(g.school, g.cls))} · ${ET[g.type].label}`, sub: gLabel(g), back: true, school: g.school,
    html: `<button class="btn gold full" data-act="xl" data-g="${p[1]}">⬇ Download Excel result sheet</button>
    <div class="gridwrap"><table class="grid rt"><thead><tr><th>Roll</th><th class="l">Name</th><th>Total</th><th>%</th><th>Grade</th><th>Result</th><th>Pos</th></tr></thead><tbody>
    ${rows.map(r => r.e ? `<tr><td>${esc(r.s.roll)}</td><td class="l">${esc(r.s.name)}</td><td>${fmt(r.sm.total)}/${fmt(r.sm.max)}</td><td>${r.sm.pct.toFixed(1)}</td><td>${badge(r.sm.grade)}</td><td class="${r.sm.pass ? 'okc' : 'badc'}">${r.sm.pass ? 'PASS' : 'FAIL'}</td><td>${r.pos && r.pos.pos ? r.pos.pos : '-'}</td></tr>` : `<tr class="none"><td>${esc(r.s.roll)}</td><td class="l">${esc(r.s.name)}</td><td colspan="5">no result</td></tr>`).join('')}</tbody></table></div>`
  };
}

/* ---------- SEND TO PARENTS ---------- */
function sendScr(p) {
  if (p[1] === 'class') return sendClass();
  if (p[1] === 'one') return sendOne();
  return {
    title: 'Send to Parents', sub: 'WhatsApp message + PDF result card', back: true,
    html: `<div class="tiles"><button class="tile k1" data-go="#/send/class"><span class="ti">👥</span><span class="tt">Whole class</span><span class="ts">Pick an active class, exam &amp; date</span></button>
    <button class="tile k2" data-go="#/send/one"><span class="ti">🧑‍🎓</span><span class="tt">Individual student</span><span class="ts">Class, name &amp; roll no.</span></button></div>
    <p class="hint">WhatsApp opens on this phone with the parent's number ready. You tap send – for the PDF, pick the parent's chat in the share list.</p>`
  };
}
function noActive() { return { title: 'Send to Parents', back: true, html: '<div class="empty">No class is active.<br>Go to <b>Student Data</b> and switch a class to Active.</div>' }; }
function sendClass() {
  const act = activeClasses(); if (!act.length) return noActive();
  if (!act.includes(SC.cls)) SC.cls = act[0];
  const [sc, c] = SC.cls.split('-'), gs = groupsFor(sc, c, [SC.type]); if (!(SC.gi in gs)) SC.gi = 0;
  const g = gs[SC.gi], list = g ? classStudents(sc, c).map(s => ({ s, e: D.entries.find(x => x.sid === s.id && sameGroup(x, g)) })).filter(r => r.e) : [];
  const sent = list.filter(r => D.sent[r.e.id + ':m'] || D.sent[r.e.id + ':p']).length;
  return {
    title: 'Whole class', sub: 'Send results to all parents', back: true, school: sc,
    html: `<div class="card"><div class="field"><label>Class (active only)</label><select data-in="scl" data-chg>${act.map(k => opt(k, ckLabel(k), SC.cls)).join('')}</select></div>
    <div class="row gap"><div class="field grow"><label>Test type</label><select data-in="sty" data-chg>${typeOpts(SC.type)}</select></div><div class="field grow"><label>Date</label><select data-in="sgi" data-chg>${gs.length ? groupOpts(gs, SC.gi) : '<option>— none saved —</option>'}</select></div></div></div>
    ${list.length ? `<div class="row between"><b>${list.length} results</b><span class="chip">${sent}/${list.length} sent</span></div><button class="btn gold full big" data-act="bulkAsk">🚀 Send to ALL parents (${list.length})</button>
    ${list.map(({ s, e }) => { const sm = summ(e), hasN = !!waNum(s.fatherContact), m = D.sent[e.id + ':m'], pd = D.sent[e.id + ':p'];
      return `<div class="card prow"><div class="pt"><div class="av">${esc(s.roll)}</div><div class="si"><b>${esc(s.name)}</b><small>${hasN ? '📱 ' + esc(s.fatherContact) : '<span class="red">⚠ no WhatsApp number</span>'}</small></div>${badge(sm.grade)}</div>
      <div class="pt2"><small>${fmt(sm.total)}/${fmt(sm.max)} · ${sm.pct.toFixed(1)}%</small><span>${m ? '<i class="ok">💬✓</i>' : ''}${pd ? '<i class="ok">📄✓</i>' : ''}</span></div>
      <div class="row gap"><button class="btn sm grow" data-act="sMsg" data-sid="${s.id}" data-eid="${e.id}">💬 Message</button><button class="btn gold sm grow" data-act="sPdf" data-sid="${s.id}" data-eid="${e.id}">📄 PDF + msg</button><button class="ib sm" data-act="sPrev" data-sid="${s.id}" data-eid="${e.id}">👁️</button></div></div>`; }).join('')}`
      : `<div class="empty">No ${ET[SC.type].label} results saved for this class yet.</div>`}`
  };
}
INP.scl = el => { SC.cls = el.value; SC.gi = 0; route(); }; INP.sty = el => { SC.type = el.value; SC.gi = 0; route(); }; INP.sgi = el => { SC.gi = +el.value; route(); };
ACT.sMsg = b => sendMessage(S(b.dataset.sid), D.entries.find(e => e.id === b.dataset.eid)) && setTimeout(route, 400);
ACT.sPdf = async b => { await sendPDF(S(b.dataset.sid), D.entries.find(e => e.id === b.dataset.eid)); route(); };
ACT.sPrev = b => previewMsg(S(b.dataset.sid), D.entries.find(e => e.id === b.dataset.eid));
/* ---------- BULK SEND (whole class) ---------- */
let BTIMER = null, BCD = 0;
const HAS_AUTO = IS_APP && typeof AndroidBridge.autoReady === 'function';
const AUTO_OK = () => HAS_AUTO && AndroidBridge.autoReady();
const AB = (fn, ...a) => { try { if (IS_APP && typeof AndroidBridge[fn] === 'function') return AndroidBridge[fn](...a); } catch (e) { } return ''; };
function classRows() {
  const [sc, c] = SC.cls.split('-'), g = groupsFor(sc, c, [SC.type])[SC.gi];
  return g ? classStudents(sc, c).map(s => ({ s, e: D.entries.find(x => x.sid === s.id && sameGroup(x, g)) })).filter(r => r.e) : [];
}
ACT.bulkAsk = async () => {
  const rows = classRows(), withN = rows.filter(r => waNum(r.s.fatherContact)), noN = rows.length - withN.length;
  if (!withN.length) return toast('No parent in this list has a WhatsApp number', 'err');
  if (HAS_AUTO) {
    if (!AUTO_OK()) return autoSetup();
    const mode = D.settings.bulkMode || 'pdf', key = mode === 'pdf' ? 'p' : 'm';
    let q = withN.filter(r => !D.sent[r.e.id + ':' + key]);
    if (!q.length) { if (!await ask('All parents in this list were already sent. Send to everyone again?', 'Send again', false)) return; q = withN; }
    if (noN) toast(`${noN} skipped – no WhatsApp number`);
    D.bulk = { q: q.map(r => ({ sid: r.s.id, eid: r.e.id })), i: 0, step: 0, mode, auto: true, waiting: false, paused: false, ok: 0, fail: [], label: ckShort(SC.cls) + ' · ' + ET[SC.type].label };
    save(); AB('keepScreenOn', true); bulkCount(3); return;
  }
  semiSheet(withN, noN);
};
function autoSetup() {
  sheet(`<h3>🤖 Turn on Auto-Send (one time only)</h3>
  <p class="hint" style="margin:0 0 8px">Android needs your permission once so SchoolApp can press WhatsApp's <b>Send</b> button for you.</p>
  <div class="howto"><b>1.</b> Tap <b>Open Accessibility</b> below.<br><b>2.</b> Find <b>SchoolApp Auto-Send</b> (it may be inside “Downloaded apps” or “Installed apps”) and turn it <b>ON</b> → Allow.<br>
  <b>3.</b> If Android says <i>“Restricted setting”</i>: tap <b>Open App info</b> below → ⋮ (top-right) → <b>Allow restricted settings</b>, then do step 1–2 again.<br><b>4.</b> Come back and tap <b>Send to ALL parents</b>. From now on that's the only tap.</div>
  <button class="btn full" id="asAcc">⚙️ Open Accessibility</button><button class="btn ghost full" id="asInfo">ℹ️ Open App info</button>
  <button class="btn ghost full" id="asSemi">Send with one tap per parent instead</button>
  <p class="hint">Auto-Send works only while SchoolApp is sending results, and only presses WhatsApp's Send button. SchoolApp waits a few seconds between parents, because WhatsApp may limit numbers that send very fast.</p>`, o => {
    $('#asAcc', o).onclick = () => AB('openAccessibility');
    $('#asInfo', o).onclick = () => AB('openAppInfo');
    $('#asSemi', o).onclick = () => { closeSheet(); const rows = classRows(), w = rows.filter(r => waNum(r.s.fatherContact)); semiSheet(w, rows.length - w.length); };
  });
}
function semiSheet(withN, noN) {
  const sentM = withN.filter(r => D.sent[r.e.id + ':m']).length, sentP = withN.filter(r => D.sent[r.e.id + ':p']).length;
  sheet(`<h3>🚀 Send to all parents</h3>
  <p class="hint" style="margin:0 0 10px">${withN.length} parents have a WhatsApp number${noN ? ` · <b class="red">${noN} skipped (no number)</b>` : ''}.</p>
  <label class="opt"><input type="radio" name="bm" value="pdf" checked><div><b>📄 PDF result card + message</b><small>Parent gets the designed card and the text</small></div></label>
  <label class="opt"><input type="radio" name="bm" value="m"><div><b>💬 Message only</b><small>Fastest – text result only</small></div></label>
  ${sentM || sentP ? `<label class="opt"><input type="checkbox" id="bSkip" checked><div><b>Skip parents already sent</b><small>${sentP} PDFs · ${sentM} messages already sent</small></div></label>` : ''}
  <div class="howto"><b>How it works</b><br>1. WhatsApp opens on the parent's chat with everything ready.<br>2. Tap <b>Send ➤</b>, then press <b>Back</b>.<br>3. The next parent opens automatically after 3 seconds.</div>
  <div class="row gap"><button class="btn ghost grow" onclick="closeSheet()">Cancel</button><button class="btn gold grow" id="bGo">Start ▶</button></div>`, o => {
    $('#bGo', o).onclick = () => {
      const mode = $('input[name=bm]:checked', o).value, skip = $('#bSkip', o) ? $('#bSkip', o).checked : false;
      const q = withN.filter(r => !skip || !D.sent[r.e.id + ':' + (mode === 'pdf' ? 'p' : 'm')]);
      closeSheet(); if (!q.length) return toast('Everyone is already sent ✔');
      D.bulk = { q: q.map(r => ({ sid: r.s.id, eid: r.e.id })), i: 0, step: 0, mode, auto: false, waiting: false, paused: false, ok: 0, fail: [], label: ckShort(SC.cls) + ' · ' + ET[SC.type].label };
      save(); bulkOpen();
    };
  });
}
function bulkCount(n) {
  clearInterval(BTIMER); BCD = n; bulkBar('count');
  BTIMER = setInterval(() => { BCD--; if (BCD <= 0) { clearInterval(BTIMER); bulkOpen(); } else bulkBar('count'); }, 1000);
}
async function bulkOpen() {
  clearInterval(BTIMER); const b = D.bulk; if (!b) return;
  while (b.i < b.q.length) { const it = b.q[b.i], st = S(it.sid), e = D.entries.find(x => x.id === it.eid); if (st && e && waNum(st.fatherContact)) break; b.i++; b.step = 0; }
  if (b.i >= b.q.length) return bulkFinish();
  const it = b.q[b.i], st = S(it.sid), e = D.entries.find(x => x.id === it.eid);
  b.waiting = true; b.paused = false; save(); bulkBar('wait');
  if (b.auto) {
    AB('armAuto', 30000);
    if (b.mode === 'pdf' && b.step === 1) await sendPDF(st, e, `📄 ${ET[e.type].label} result card – ${st.name}`);
    else sendMessage(st, e);
  } else if (b.mode === 'pdf') await sendPDF(st, e); else sendMessage(st, e);
}
function bulkBack() {
  const b = D.bulk; if (!b || !b.waiting) return;
  b.waiting = false; const it = b.q[b.i];
  if (b.auto) {
    const res = AB('lastResult') || 'fail'; AB('disarm');
    const key = b.mode === 'pdf' && b.step === 1 ? 'p' : 'm';
    if (res !== 'ok') { delete D.sent[it.eid + ':' + key]; if (!b.fail.includes(it.sid)) b.fail.push(it.sid); b.step = 0; b.i++; }
    else if (b.mode === 'pdf' && b.step === 0) { b.step = 1; save(); refreshSend(); return b.paused ? bulkBar('pause') : bulkCount(2); }
    else { b.ok++; b.step = 0; b.i++; }
  } else b.i++;
  save(); refreshSend();
  if (b.i >= b.q.length) return bulkFinish();
  if (b.paused) return bulkBar('pause');
  bulkCount(b.auto ? 5 + Math.floor(Math.random() * 5) : 3);
}
function refreshSend() { if (/^#\/send/.test(location.hash) && !$('#sheet')) { const y = window.scrollY; route(); window.scrollTo(0, y); } }
function bulkFinish() {
  clearInterval(BTIMER); const b = D.bulk; D.bulk = null; save(); bulkBar(); AB('keepScreenOn', false); AB('disarm'); route();
  const tt = $('#toast'); if (tt) tt.className = '';
  if (!b) return;
  const n = b.q.length, failed = (b.fail || []).map(id => S(id)).filter(Boolean);
  sheet(`<div class="center"><div style="font-size:60px">${failed.length ? '📬' : '🎉'}</div><h3>${b.auto ? `Sent to ${b.ok} of ${n} parents` : 'All done!'}</h3>
  ${b.auto ? '' : `<p class="hint">WhatsApp was opened for ${n} parent${n === 1 ? '' : 's'}.</p>`}
  ${failed.length ? `<div class="howto" style="text-align:left"><b>⚠ Not sent (${failed.length}):</b><br>${failed.map(s => '• ' + esc(s.name) + ' – ' + esc(s.fatherContact)).join('<br>')}<br><small>Number not on WhatsApp, or WhatsApp's Send button wasn't found. Tap <b>Send to ALL parents</b> again to retry only these.</small></div>` : ''}
  <button class="btn full" onclick="closeSheet()">OK</button></div>`);
}
function bulkBar(state) {
  let el = $('#bulkbar'); const b = D.bulk;
  if (!b) { if (el) el.remove(); document.body.classList.remove('hasbulk'); return; }
  if (!el) { el = document.createElement('div'); el.id = 'bulkbar'; document.body.appendChild(el); }
  document.body.classList.add('hasbulk');
  const n = b.q.length, i = Math.min(b.i, n - 1), cur = S(b.q[i].sid), nm = cur ? esc(cur.name) : '?', pct = Math.round(b.i / n * 100);
  const what = b.mode === 'pdf' ? (b.step === 1 ? 'PDF card' : 'message') : 'message';
  let msg, btns;
  if (b.auto) {
    if (state === 'count') msg = b.i === 0 && b.step === 0 && !b.ok && !b.fail.length ? `🤖 Starting automatic sending to <b>${n}</b> parents in <b>${BCD}</b>… Please don't touch the phone.` : `✅ Done. Next: ${what} to <b>${nm}</b> (${b.i + 1}/${n}) in <b>${BCD}</b>s…`;
    else if (state === 'pause') msg = `⏸ Paused – ${b.ok} sent. Next: <b>${nm}</b>`;
    else msg = `🤖 Sending ${what} to <b>${nm}</b> (${b.i + 1}/${n})… please don't touch the phone.`;
    btns = state === 'pause' ? `<button class="bgo" data-act="bGo">▶ Continue</button><button class="bstop" data-act="bStop">⏹ Stop</button>` : `<button class="bsec" data-act="bPause">⏸ Pause</button><button class="bstop" data-act="bStop">⏹ Stop</button>`;
  } else if (state === 'count') { msg = `✅ Back from WhatsApp. Next: <b>${nm}</b> (${b.i + 1}/${n}) opens in <b>${BCD}</b>…`; btns = `<button class="bsec" data-act="bPause">⏸ Pause</button><button class="bsec" data-act="bAgain">↺ Resend last</button><button class="bsec" data-act="bSkip">⏭ Skip</button><button class="bstop" data-act="bStop">⏹</button>`; }
  else if (state === 'pause') { msg = `⏸ Paused – ${b.i} of ${n} done. Next: <b>${nm}</b>`; btns = `<button class="bgo" data-act="bGo">▶ Continue</button><button class="bsec" data-act="bAgain">↺ Resend last</button><button class="bstop" data-act="bStop">⏹ Stop</button>`; }
  else { msg = `📲 WhatsApp opened for <b>${nm}</b> (${b.i + 1}/${n}). Tap <b>Send ➤</b>, then come back.`; btns = `<button class="bgo" data-act="bNext">Sent – next ▶</button><button class="bsec" data-act="bReopen">↺ Open again</button><button class="bstop" data-act="bStop">⏹</button>`; }
  el.innerHTML = `<div class="bh"><b>${b.auto ? '🤖' : '🚀'} ${esc(b.label || 'Sending')}</b><span>${b.i}/${n}</span></div><div class="bp"><i style="width:${pct}%"></i></div><div class="bt2">${msg}</div><div class="bb">${btns}</div>`;
}
ACT.bPause = () => { clearInterval(BTIMER); D.bulk.paused = true; save(); if (!D.bulk.waiting) bulkBar('pause'); else toast('Will pause after this parent'); };
ACT.bGo = () => bulkOpen();
ACT.bNext = () => bulkBack();
ACT.bReopen = () => bulkOpen();
ACT.bSkip = () => { clearInterval(BTIMER); D.bulk.i++; D.bulk.step = 0; save(); if (D.bulk.i >= D.bulk.q.length) bulkFinish(); else bulkOpen(); };
ACT.bAgain = () => { clearInterval(BTIMER); D.bulk.i = Math.max(0, D.bulk.i - 1); D.bulk.step = 0; save(); bulkOpen(); };
ACT.bStop = async () => {
  clearInterval(BTIMER); const b = D.bulk, paused = b.paused; b.paused = true;
  if (await ask(`Stop sending? ${b.auto ? b.ok : b.i} of ${b.q.length} done.`, 'Stop')) { D.bulk = null; save(); bulkBar(); AB('keepScreenOn', false); AB('disarm'); route(); }
  else { b.paused = paused; if (b.waiting) bulkBar('wait'); else if (paused) bulkBar('pause'); else bulkCount(3); }
};
window.onAppResume = () => setTimeout(bulkBack, 500);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(bulkBack, 500); });

function previewMsg(st, e) {
  sheet(`<h3>Message preview</h3><div class="wa">${waHTML(buildMessage(st, e))}</div><div class="row gap wrap"><button class="btn ghost grow" id="pvCopy">📋 Copy</button><button class="btn ghost grow" id="pvPdf">🖼️ PDF preview</button><button class="btn grow" onclick="closeSheet()">Close</button></div>`, o => {
    $('#pvCopy', o).onclick = () => { try { navigator.clipboard.writeText(buildMessage(st, e)); toast('Copied'); } catch (err) { toast('Copy not available', 'err'); } };
    $('#pvPdf', o).onclick = () => previewPDF(st, e);
  });
}
function sendOne() {
  const act = activeClasses(); if (!act.length) return noActive();
  if (!act.includes(SI.cls)) { SI.cls = act[0]; SI.sid = ''; }
  const [sc, c] = SI.cls.split('-'), studs = classStudents(sc, c); if (!studs.find(s => s.id === SI.sid)) SI.sid = studs[0] ? studs[0].id : '';
  const st = S(SI.sid), es = st ? D.entries.filter(e => e.sid === st.id && e.type === SI.type).sort((a, b) => b.date.localeCompare(a.date)) : [];
  if (!(SI.gi in es)) SI.gi = 0; const e = es[SI.gi];
  return {
    title: 'Individual student', sub: 'Send one result', back: true, school: sc,
    html: `<div class="card"><div class="field"><label>Class (active only)</label><select data-in="ocl" data-chg>${act.map(k => opt(k, ckLabel(k), SI.cls)).join('')}</select></div>
    <div class="row gap"><div class="field" style="width:34%"><label>Roll no.</label><input inputmode="numeric" value="${st ? esc(st.roll) : ''}" data-in="oroll" data-chg></div><div class="field grow"><label>Student name</label><select data-in="ost" data-chg>${studs.map(s => opt(s.id, s.name, SI.sid)).join('') || '<option>— no students —</option>'}</select></div></div>
    <div class="row gap"><div class="field grow"><label>Test type</label><select data-in="oty" data-chg>${typeOpts(SI.type)}</select></div><div class="field grow"><label>Date</label><select data-in="ogi" data-chg>${es.length ? es.map((x, i) => opt(i, fmtDate(x.date) + (x.title ? ' · ' + x.title : ''), SI.gi)).join('') : '<option>— none saved —</option>'}</select></div></div></div>
    ${st && e ? `<div class="wa">${waHTML(buildMessage(st, e))}</div><div class="row gap wrap"><button class="btn grow" data-act="sMsg" data-sid="${st.id}" data-eid="${e.id}">💬 Send message</button><button class="btn gold grow" data-act="sPdf" data-sid="${st.id}" data-eid="${e.id}">📄 Send PDF + message</button></div><button class="btn ghost full" data-act="sPdfPrev" data-sid="${st.id}" data-eid="${e.id}">🖼️ Preview PDF card</button>` : `<div class="empty">No ${ET[SI.type].label} result saved for this student.</div>`}`
  };
}
INP.ocl = el => { SI.cls = el.value; SI.sid = ''; SI.gi = 0; route(); }; INP.ost = el => { SI.sid = el.value; SI.gi = 0; route(); };
INP.oroll = el => { const [sc, c] = SI.cls.split('-'), s = classStudents(sc, c).find(x => String(x.roll) === el.value.trim()); if (s) { SI.sid = s.id; SI.gi = 0; } else toast('No student with that roll no.', 'err'); route(); };
INP.oty = el => { SI.type = el.value; SI.gi = 0; route(); }; INP.ogi = el => { SI.gi = +el.value; route(); };
ACT.sPdfPrev = b => previewPDF(S(b.dataset.sid), D.entries.find(e => e.id === b.dataset.eid));

/* ---------- SETTINGS ---------- */
function settingsScr() {
  const st = D.settings;
  return {
    title: 'Settings', back: true,
    html: `<div class="card"><h3>Teacher</h3><div class="field"><label>Your name (shown on messages &amp; PDFs)</label><input value="${esc(st.teacher)}" data-in="sTeacher" data-chg></div>
    <div class="field"><label>Pass marks % (every subject)</label><input type="number" value="${st.pass}" data-in="sPass" data-chg></div>
    <label class="lbl">Grade scale – minimum %</label><div class="scale">${st.scale.map((g, i) => `<div><span>${g.g}</span><input type="number" value="${g.min}" data-in="sScale" data-i="${i}" data-chg></div>`).join('')}</div></div>
    <div class="card"><h3>Send to ALL parents</h3><div class="field"><label>What to send</label><select data-in="sBulk" data-chg>${opt('pdf', '📄 Message + PDF result card', st.bulkMode || 'pdf')}${opt('m', '💬 Message only', st.bulkMode || 'pdf')}</select></div>
    ${HAS_AUTO ? `<div class="ir"><span>Auto-Send</span><b>${AUTO_OK() ? '<span class="okc">✅ ON</span>' : '<span class="badc">OFF</span>'}</b></div>${AUTO_OK() ? '' : '<button class="btn full" data-act="autoSet">🤖 Turn on Auto-Send</button>'}` : ''}</div>
    <div class="card"><h3>Teacher Data PIN</h3><div class="field"><label>Lock Teacher Data with a PIN (leave empty for none)</label><input type="password" inputmode="numeric" maxlength="8" value="${esc(st.pin)}" data-in="sPin" data-chg></div></div>
    <div class="card"><h3>Backup</h3><p class="hint">Your data lives on this phone. Back up regularly – especially before clearing browser data.</p>
    <button class="btn full" data-act="backup">💾 Download backup file</button><div class="field"><label>Restore from backup file</label><input type="file" accept=".json" id="restoreF" data-in="restore" data-chg></div></div>
    <div class="card"><h3>Data</h3><button class="btn ghost full" data-act="demo">🧪 Load demo students</button><button class="btn danger full" data-act="wipe">Erase ALL data</button></div>
    <p class="hint center">SchoolApp · works offline · for GMHS &amp; Abdul Rasheed Academy</p>`
  };
}
INP.sTeacher = el => { D.settings.teacher = el.value.trim(); save(); toast('Saved'); };
INP.sPass = el => { D.settings.pass = Math.max(1, Math.min(100, +el.value || 33)); save(); toast('Saved'); };
INP.sScale = el => { D.settings.scale[+el.dataset.i].min = +el.value || 0; D.settings.scale.sort((a, b) => b.min - a.min); save(); toast('Saved'); };
INP.sBulk = el => { D.settings.bulkMode = el.value; save(); toast('Saved'); };
ACT.autoSet = () => autoSetup();
INP.sPin = el => { D.settings.pin = el.value.trim(); sessionStorage.removeItem('tdok'); save(); toast(D.settings.pin ? 'PIN set' : 'PIN removed'); };
ACT.backup = () => { D.settings.lastBackup = Date.now(); save(); download(new Blob([JSON.stringify(D)], { type: 'application/json' }), `schoolapp-backup-${todayISO()}.json`); toast('Backup downloaded'); };
INP.restore = async el => {
  const f = el.files[0]; if (!f) return; let d; try { d = JSON.parse(await f.text()); } catch (e) { return toast('Not a valid backup file', 'err'); }
  if (!d || !Array.isArray(d.students)) return toast('Not a SchoolApp backup', 'err');
  if (!await ask('Replace all current data with this backup?', 'Restore', true)) return;
  localStorage.setItem(KEY, JSON.stringify(d)); location.reload();
};
ACT.wipe = async () => { if (!await ask('Erase ALL students, results and tests? This cannot be undone.', 'Erase everything')) return; localStorage.removeItem(KEY); const db = await idb(); db.close(); indexedDB.deleteDatabase('schoolapp_files'); location.hash = '#/home'; location.reload(); };
ACT.demo = () => { addDemo(); toast('Demo students added'); route(); };
function addDemo() {
  const names = [['Ali Raza', 'Raza Khan'], ['Ayesha Noor', 'Noor Ahmad'], ['Bilal Hussain', 'Hussain Ali'], ['Sara Khan', 'Khan Sahib'], ['Hamza Iqbal', 'Iqbal Hussain'], ['Zainab Fatima', 'Fatima Ali']];
  const prof = [0.93, 0.66, 0.31, 0.8, 0.74, 0.55], mk = (sid, type, date, title, p, seed) => ({ id: uid(), sid, type, date, title, created: Date.now(), subjects: ET[type].subjects.map((n, i) => { const t = type.includes('test') ? 25 : 100, v = Math.max(0, Math.min(t, Math.round(t * (p + (((i * 7 + seed) % 9) - 4) / 60)))); return { n, o: v, t }; }) });
  [['GMHS', names], ['ARA', names.slice(0, 3)]].forEach(([sc, arr]) => arr.forEach(([n, f], i) => {
    if (D.students.some(s => s.school === sc && s.cls === '9' && s.name === n)) return;
    const id = uid(); D.students.push({ id, school: sc, cls: '9', section: 'A', roll: String(i + 1), name: n, father: f, address: 'Jahanian, Khanewal', fatherContact: '03000000' + String(10 + i), elderName: 'Uncle of ' + n.split(' ')[0], elderContact: '03000000' + String(20 + i) });
    D.entries.push(mk(id, 'term', '2026-11-20', '', prof[i], i), mk(id, 'class_test', '2026-11-10', 'Chapter 3', prof[i], i + 3));
  }));
  save();
}

/* ---------- boot ---------- */
document.addEventListener('DOMContentLoaded', () => {
  if (new URLSearchParams(location.search).has('demo') && !D.students.length) addDemo();
  route();
  if (D.bulk) { if (D.bulk.waiting) setTimeout(bulkBack, 600); else { D.bulk.paused = true; bulkBar('pause'); } }
  if (!IS_APP && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { });
});
