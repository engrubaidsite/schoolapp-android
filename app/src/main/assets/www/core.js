'use strict';
/* ===== SchoolApp core: helpers, data, calculations ===== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmt = n => (Math.round(n * 100) / 100).toString();
const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const fmtDate = iso => { if (!iso) return ''; const d = new Date(iso + 'T00:00:00'); return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); };
const ord = c => c + 'th';

const SCHOOLS = {
  GMHS: { key: 'GMHS', name: 'GOVT. MODEL HIGH SCHOOL JAHANIAN', short: 'Govt. Model High School Jahanian', dark: '#0F3D1E', mid: '#1E7B34', gold: '#F7B500', light: '#E8F3E1', logo: LOGO_GMHS, tag: 'Nurturing Minds · Building Character' },
  ARA: { key: 'ARA', name: 'ABDUL RASHEED ACADEMY', short: 'Abdul Rasheed Academy', dark: '#0B1F4B', mid: '#0E7C86', gold: '#F2B705', light: '#E6F1F4', logo: LOGO_ARA, tag: 'Knowledge · Character · Excellence' }
};
const ALL_SUBJ = ['Biology / Computer', 'Biology 2 / Computer 2', 'Chemistry', 'Chemistry 2', 'Physics', 'Physics 2', 'Mathematics', 'English', 'Urdu', 'Islamiyat', 'Tarjama-tul-Quran', 'Pak Studies'];
const TEST_SUBJ = ['Chemistry', 'Biology'];
const ET = {
  class_test: { label: 'Class Test', icon: '📝', subjects: TEST_SUBJ, note: 'Chemistry & Biology' },
  simple_test: { label: 'Simple Test', icon: '✏️', subjects: TEST_SUBJ, note: 'Chemistry & Biology' },
  term: { label: 'Term Exam', icon: '📘', subjects: ALL_SUBJ, note: 'All subjects' },
  final: { label: 'Final Term', icon: '🏆', subjects: ALL_SUBJ, note: 'All subjects' }
};
const CLASSES = ['9', '10'];
const ck = (school, cls) => school + '-' + cls;
const ckLabel = k => { const [s, c] = k.split('-'); return SCHOOLS[s].short + ' · ' + ord(c); };
const ckShort = k => { const [s, c] = k.split('-'); return s + ' ' + ord(c); };

const GCOL = { 'A+': ['#1B7F3B', '#fff'], 'A': ['#4CAF50', '#fff'], 'B': ['#A5D6A7', '#1B3A1E'], 'C': ['#FFE082', '#5D4300'], 'D': ['#FFB74D', '#5A2E00'], 'E': ['#FF8A65', '#fff'], 'F': ['#D32F2F', '#fff'] };
const REM = { 'A+': 'Outstanding performance - excellent!', 'A': 'Excellent result - keep it up', 'B': 'Very good - aim even higher', 'C': 'Good - can do better with effort', 'D': 'Satisfactory - needs more effort', 'E': 'Passed - needs serious improvement' };

/* ---------- storage ---------- */
const KEY = 'schoolapp_v1';
function defaults() {
  return {
    v: 1,
    settings: { teacher: '', pass: 33, pin: '', lastBackup: 0, scale: [{ g: 'A+', min: 80 }, { g: 'A', min: 70 }, { g: 'B', min: 60 }, { g: 'C', min: 50 }, { g: 'D', min: 40 }, { g: 'E', min: 33 }] },
    active: { 'GMHS-9': true, 'GMHS-10': true, 'ARA-9': true, 'ARA-10': true },
    students: [], entries: [], tests: [], sent: {}, lastTotals: {}
  };
}
let D;
function load() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
  const d = defaults();
  D = raw ? Object.assign(d, raw) : d;
  D.settings = Object.assign(defaults().settings, D.settings || {});
  D.active = Object.assign(defaults().active, D.active || {});
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { toast('Storage full - please make a backup', 'err'); } }
load();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });

/* ---------- file storage (IndexedDB) for teacher tests ---------- */
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('schoolapp_files', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function fput(id, blob) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('files', 'readwrite'); t.objectStore('files').put(blob, id); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function fget(id) { const db = await idb(); return new Promise((res, rej) => { const q = db.transaction('files').objectStore('files').get(id); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function fdel(id) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('files', 'readwrite'); t.objectStore('files').delete(id); t.oncomplete = res; t.onerror = () => rej(t.error); }); }

/* ---------- lookups ---------- */
const S = id => D.students.find(s => s.id === id);
const classStudents = (school, cls) => D.students.filter(s => s.school === school && s.cls === cls).sort((a, b) => (parseInt(a.roll) || 0) - (parseInt(b.roll) || 0) || String(a.roll).localeCompare(String(b.roll)));
const studentEntries = sid => D.entries.filter(e => e.sid === sid).sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
const activeClasses = () => Object.keys(D.active).filter(k => D.active[k]);

/* ---------- calculations ---------- */
function gradeOf(pct, fails) {
  if (fails > 0) return 'F';
  for (const s of D.settings.scale) if (pct >= s.min) return s.g;
  return 'E';
}
function summ(e) {
  const subs = e.subjects.filter(s => s.o !== null && s.o !== undefined && s.o !== '' && !isNaN(s.o));
  let total = 0, max = 0, fails = 0;
  subs.forEach(s => { total += +s.o; max += +s.t; if (+s.o < D.settings.pass / 100 * s.t) fails++; });
  const pct = max ? total / max * 100 : 0;
  const grade = gradeOf(pct, fails);
  return { subs, total, max, pct, fails, grade, pass: fails === 0, remark: fails ? `Failed in ${fails} subject(s) - needs improvement` : REM[grade] };
}
const sameGroup = (a, b) => a.type === b.type && a.date === b.date && (a.title || '') === (b.title || '');
function position(e) {
  const me = summ(e); const st = S(e.sid); if (!st) return null;
  const peers = D.entries.filter(x => sameGroup(x, e) && S(x.sid) && S(x.sid).school === st.school && S(x.sid).cls === st.cls);
  if (!me.pass) return { pos: null, of: peers.length };
  let better = 0; peers.forEach(p => { const s = summ(p); if (s.pass && s.pct > me.pct + 1e-9) better++; });
  return { pos: better + 1, of: peers.length };
}
function waNum(p) {
  let d = String(p || '').replace(/\D/g, ''); if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '92' + d.slice(1); else if (d.length === 10 && d.startsWith('3')) d = '92' + d;
  return d;
}
/* distinct exam groups (type/date/title) available for a class */
function groupsFor(school, cls, types) {
  const ids = new Set(classStudents(school, cls).map(s => s.id)); const m = new Map();
  D.entries.forEach(e => {
    if (!ids.has(e.sid) || (types && !types.includes(e.type))) return;
    const k = [e.type, e.date, e.title || ''].join('|');
    if (!m.has(k)) m.set(k, { school, cls, type: e.type, date: e.date, title: e.title || '', n: 0 });
    m.get(k).n++;
  });
  return [...m.values()].sort((a, b) => b.date.localeCompare(a.date));
}
const gLabel = g => `${fmtDate(g.date)}${g.title ? ' · ' + g.title : ''}`;

/* ---------- toast / dialogs ---------- */
function toast(msg, kind) {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.className = 'show ' + (kind || ''); clearTimeout(toast._t); toast._t = setTimeout(() => t.className = '', 2600);
}
function sheet(html, onMount) {
  closeSheet();
  const o = document.createElement('div'); o.className = 'overlay'; o.id = 'sheet';
  o.innerHTML = `<div class="sheet">${html}</div>`; document.body.appendChild(o);
  o.addEventListener('click', e => { if (e.target === o) closeSheet(); });
  if (onMount) onMount(o);
  return o;
}
function closeSheet() { const o = $('#sheet'); if (o) o.remove(); }
function ask(msg, okLabel = 'Yes, delete', danger = true) {
  return new Promise(res => {
    sheet(`<h3>${esc(msg)}</h3><div class="row gap"><button class="btn ghost grow" id="aNo">Cancel</button><button class="btn ${danger ? 'danger' : ''} grow" id="aYes">${esc(okLabel)}</button></div>`, o => {
      $('#aNo', o).onclick = () => { closeSheet(); res(false); };
      $('#aYes', o).onclick = () => { closeSheet(); res(true); };
    });
  });
}
const IS_APP = !!window.AndroidBridge;
const blobToB64 = blob => new Promise(r => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1]); f.readAsDataURL(blob); });
function download(blob, name) {
  if (IS_APP) { blobToB64(blob).then(b => window.AndroidBridge.saveFile(b, name, blob.type || 'application/octet-stream')); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
