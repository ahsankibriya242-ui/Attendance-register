const DB_KEY = "ee_students_v1";
const ATT_KEY = "ee_attendance_v1";
const TCH_KEY = "ee_teachers_v1";

const load = (k) => {
  try { return JSON.parse(localStorage.getItem(k) || "[]"); } catch { return []; }
};
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (id) => document.getElementById(id);

const isToday = (x) => !x.ts || new Date(x.ts).toDateString() === new Date().toDateString();
const nowStamp = () => ({
  ts: Date.now(),
  time: new Date().toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }),
});

// ---------- Helpers ----------
let toastTimer;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2400);
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine"; o.frequency.value = 880;
    g.gain.value = 0.08;
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.12);
  } catch (_) { /* no audio support: ignore */ }
}

function avatar(name) {
  const letter = esc((name || "?").trim().charAt(0).toUpperCase() || "?");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#000"/><text x="40" y="53" font-size="38" text-anchor="middle" fill="#fff" font-family="sans-serif" font-weight="700">${letter}</text></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

// ---------- Navigation (side menu) ----------
const TITLES = { home: "Home", scan: "Scan", new: "New Account", students: "Students", teachers: "Teachers", report: "Report" };
const drawer = $("drawer");

function setMenu(open) {
  document.body.classList.toggle("menu-open", open);
  drawer.setAttribute("aria-hidden", String(!open));
  $("menuBtn").setAttribute("aria-expanded", String(open));
  if (open) drawer.querySelector("a.active, a")?.focus();
}

function show(view) {
  if (!TITLES[view]) view = "home";
  if (view !== "scan") stopScan();
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === view));
  document.querySelectorAll(".menu a").forEach((a) => a.classList.toggle("active", a.dataset.view === view));
  document.body.classList.toggle("home", view === "home");
  $("topbarTitle").textContent = TITLES[view];
  document.title = view === "home" ? "Education Express - Attendance" : `${TITLES[view]} - Education Express`;
  window.scrollTo(0, 0);
  setMenu(false);
}

$("menuBtn").addEventListener("click", () => setMenu(!document.body.classList.contains("menu-open")));
$("scrim").addEventListener("click", () => setMenu(false));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
window.addEventListener("hashchange", () => show(location.hash.slice(1)));

// ---------- Stats ----------
function renderStats() {
  $("statStudents").textContent = load(DB_KEY).length;
  $("statPresent").textContent = new Set(load(ATT_KEY).filter(isToday).map((x) => x.id)).size;
  $("statTeachers").textContent = load(TCH_KEY).filter(isToday).length;
}

// ---------- Students ----------
function renderStudents() {
  const list = $("studentList");
  const students = load(DB_KEY);
  $("studentCount").textContent = `${students.length} ${students.length === 1 ? "student" : "students"}`;
  list.innerHTML = "";
  if (!students.length) {
    list.innerHTML = '<ul class="list" style="grid-column:1/-1"><li class="empty">No students yet. Add one from New Account.</li></ul>';
  }
  students.forEach((s, idx) => {
    const card = document.createElement("div");
    card.className = "student-card";
    card.innerHTML = `
      <button class="del-btn" data-del="${idx}" title="Delete" aria-label="Delete ${esc(s.name)}">✕</button>
      <img class="avatar" src="${s.photo || avatar(s.name)}" alt="${esc(s.name)}" />
      <h3>${esc(s.name)}</h3>
      <p>ID: <strong>${esc(s.id)}</strong> | ${esc(s.batch)}</p>
      <div class="qr-box" id="qr-${idx}"></div>
    `;
    list.appendChild(card);
    if (window.QRCode) {
      new QRCode($(`qr-${idx}`), { text: s.id, width: 110, height: 110, colorDark: "#000000", colorLight: "#f4f4f4" });
    }
  });
}

$("studentList").addEventListener("click", (e) => {
  const b = e.target.closest("[data-del]");
  if (!b) return;
  const students = load(DB_KEY);
  const s = students[Number(b.dataset.del)];
  if (s && confirm(`Remove "${s.name}" from the list?`)) {
    students.splice(Number(b.dataset.del), 1);
    save(DB_KEY, students);
    renderStudents();
    renderStats();
  }
});

$("studentForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const id = $("stId").value.trim();
  const name = $("stName").value.trim();
  const batch = $("stBatch").value.trim();
  const file = $("stPhoto").files[0];
  const form = e.target;

  if (load(DB_KEY).some((s) => s.id.toLowerCase() === id.toLowerCase())) {
    toast("This ID already exists");
    return;
  }

  const pushStudent = (photo) => {
    const students = load(DB_KEY);
    students.push({ id, name, batch, photo });
    save(DB_KEY, students);
    form.reset();
    renderStudents();
    renderStats();
    toast("Student added");
    location.hash = "students";
  };

  if (file) {
    const reader = new FileReader();
    reader.onload = () => pushStudent(reader.result);
    reader.readAsDataURL(file);
  } else {
    pushStudent("");
  }
});

$("printCardsBtn").addEventListener("click", () => {
  document.body.classList.add("printing");
  window.print();
});
window.addEventListener("afterprint", () => document.body.classList.remove("printing"));

// ---------- Teachers ----------
$("teacherForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("teacherName").value.trim();
  const logs = load(TCH_KEY);
  logs.unshift({ name, ...nowStamp() });
  save(TCH_KEY, logs);
  e.target.reset();
  renderLogs();
  renderStats();
  toast("Teacher marked present");
});

// ---------- Report ----------
let reportFilter = "today";
document.querySelectorAll(".seg-btn").forEach((b) => {
  b.addEventListener("click", () => {
    reportFilter = b.dataset.filter;
    document.querySelectorAll(".seg-btn").forEach((x) => x.classList.toggle("active", x === b));
    renderLogs();
  });
});

function renderLogs() {
  let att = load(ATT_KEY);
  if (reportFilter === "today") att = att.filter(isToday);
  $("attendanceLog").innerHTML = att.length
    ? att
        .map(
          (x) => `<li>
            <div class="dot">${esc((x.name || "?").trim().charAt(0).toUpperCase())}</div>
            <div class="info"><strong>${esc(x.name)}</strong><small>${esc(x.id)} · ${esc(x.time)}</small></div>
            <span class="tag">Present</span>
          </li>`
        )
        .join("")
    : '<li class="empty">No attendance found.</li>';

  const tch = load(TCH_KEY);
  $("teacherLog").innerHTML = tch.length
    ? tch
        .map(
          (x) => `<li>
            <div class="dot">${esc((x.name || "?").trim().charAt(0).toUpperCase())}</div>
            <div class="info"><strong>${esc(x.name)}</strong><small>${esc(x.time)}</small></div>
            <span class="tag">Present</span>
          </li>`
        )
        .join("")
    : '<li class="empty">No teacher attendance yet.</li>';
}

// ---------- Scan ----------
let scanner = null;
let scanning = false;
const idleHtml = '<p class="reader-idle">Camera is off</p>';

function setScanUi(on) {
  $("startScanBtn").hidden = on;
  $("stopScanBtn").hidden = !on;
}

async function startScan() {
  const result = $("scanResult");
  if (!window.Html5Qrcode) {
    result.className = "notice warn";
    result.textContent = "Scanner could not load. Reload the page and try again.";
    return;
  }
  $("reader").innerHTML = "";
  scanner = new Html5Qrcode("reader");
  try {
    await scanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      (text) => markAttendance(text.trim()),
      () => {}
    );
    scanning = true;
    setScanUi(true);
  } catch (err) {
    scanner = null;
    $("reader").innerHTML = idleHtml;
    result.className = "notice warn";
    result.textContent = "Camera access was blocked. Allow camera permission for this site and try again.";
  }
}

async function stopScan() {
  if (!scanner) { setScanUi(false); return; }
  const s = scanner;
  scanner = null; scanning = false;
  try { await s.stop(); s.clear(); } catch (_) { /* already stopped */ }
  $("reader").innerHTML = idleHtml;
  setScanUi(false);
}

$("startScanBtn").addEventListener("click", startScan);
$("stopScanBtn").addEventListener("click", stopScan);

let lastScan = { id: "", at: 0 };
function markAttendance(scannedId) {
  const now = Date.now();
  if (scannedId === lastScan.id && now - lastScan.at < 4000) return; // ignore repeated reads of the same QR
  lastScan = { id: scannedId, at: now };

  const result = $("scanResult");
  const students = load(DB_KEY);
  const found = students.find((s) => s.id === scannedId);
  const logs = load(ATT_KEY);

  if (logs.some((x) => x.id === scannedId && isToday(x))) {
    result.className = "notice warn";
    result.textContent = `Already marked today: ${scannedId} (${found ? found.name : "Unknown"})`;
    toast("Already marked today");
    return;
  }

  logs.unshift({ id: scannedId, name: found ? found.name : "Unknown student", ...nowStamp() });
  save(ATT_KEY, logs);
  result.className = found ? "notice ok" : "notice warn";
  result.textContent = `Marked present: ${scannedId} (${found ? found.name : "Unknown"})`;
  beep();
  toast(found ? `${found.name} - present` : "Attendance recorded");
  renderLogs();
  renderStats();
}

// ---------- CSV ----------
$("exportCsvBtn").addEventListener("click", () => {
  const att = load(ATT_KEY);
  const rows = [["ID", "Name", "Time"], ...att.map((x) => [x.id, x.name, x.time])];
  const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "education-express-attendance.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

// ---------- PWA ----------
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

renderStudents();
renderLogs();
renderStats();
show(location.hash.slice(1));
