/* BishwasMedDiaries KPP Portal — Phase 1 Upgrade + Hardened Private Tracker (v4) */
(function () {
  "use strict";

  const TRACKER_URL = "https://script.google.com/macros/s/AKfycbx8lTf0J_3DD-tXzHqw8C6qd2HCKhh6vRmQUd3gPd-7Nw6ts4NZB9gT9dsnhyVqsue0/exec";
  const NAME_KEY = "bmd_student_name_v1";
  const DEV_KEY = "bmd_device_id_v1";
  const DONE_KEY = "bmd_kpp_done_v1";
  const P1_GLOBAL_KEY = "bmd_p1_kpp_data_v1";

  const TAG_DEFS = [
    { id: "fast",   icon: "⚡", label: "<20s",    title: "Speed Sitter (solvable in < 20s)", color: "#38bdf8", bg: "rgba(56,189,248,0.16)" },
    { id: "r1skip", icon: "🔄", label: "R1 Skip", title: "Skipped in Round 1 — revisit in Round 2", color: "#fbbf24", bg: "rgba(245,158,11,0.16)" },
    { id: "star1",  icon: "★",  label: "Imp",     title: "Important question", color: "#a78bfa", bg: "rgba(167,139,250,0.18)" },
    { id: "star2",  icon: "★★", label: "Master",  title: "Very Important / Multi-concept (revises whole chapter)", color: "#f472b6", bg: "rgba(244,114,182,0.18)" },
    { id: "tough",  icon: "🔥", label: "Tough",   title: "Difficult / Parked — couldn't solve, re-attempt later", color: "#f87171", bg: "rgba(239,68,68,0.18)" }
  ];

  function isValidEndpoint(u) { return typeof u === "string" && /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u); }

  function getDeviceId() {
    let id = localStorage.getItem(DEV_KEY);
    if (!id || !/^DEV-[A-Z0-9]{6}$/.test(id)) {
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      let code = "";
      if (window.crypto && window.crypto.getRandomValues) {
        const arr = new Uint8Array(6);
        window.crypto.getRandomValues(arr);
        for (let i = 0; i < 6; i++) code += chars[arr[i] % chars.length];
      } else {
        for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
      }
      id = "DEV-" + code;
      localStorage.setItem(DEV_KEY, id);
    }
    return id;
  }

  function cleanName(raw) { return String(raw || "").replace(/[\x00-\x1F\x7F<>]/g, "").trim().slice(0, 60); }
  function getSavedName() { return cleanName(localStorage.getItem(NAME_KEY) || ""); }
  function saveName(name) { const clean = cleanName(name); if (clean.length >= 2) localStorage.setItem(NAME_KEY, clean); return clean; }
  function getDeviceType() { const ua = navigator.userAgent || ""; return /Mobi|Android|iPhone/i.test(ua) ? "Phone" : /iPad|Tablet/i.test(ua) ? "Tablet" : "Laptop/PC"; }
  function getScreenSize() { return window.screen ? window.screen.width + "x" + window.screen.height : ""; }

  function sendTrack(payload) {
    if (!isValidEndpoint(TRACKER_URL)) return;
    const body = JSON.stringify(Object.assign({ name: getSavedName() || "Anonymous", deviceId: getDeviceId(), deviceType: getDeviceType(), screen: getScreenSize() }, payload));
    try { fetch(TRACKER_URL, { method: "POST", mode: "no-cors", keepalive: true, headers: { "Content-Type": "text/plain;charset=utf-8" }, body: body }).catch(function () {}); }
    catch (e) { try { if (navigator.sendBeacon) navigator.sendBeacon(TRACKER_URL, new Blob([body], { type: "text/plain;charset=utf-8" })); } catch (ignore) {} }
  }

  function stripHtml(s) { return String(s || "").replace(/<svg[\s\S]*?<\/svg>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(); }

  function getStrategyPointer(q) {
    if (!q) return { type: "pyq", badge: "🎯 High-Yield PYQ", targetSec: 60, tip: "Standard exam question — focus on clean setup and unit checks." };
    if (q.pointer && q.pointer.badge) return q.pointer;
    const txt = stripHtml(q.text), sol = stripHtml(q.solution), form = stripHtml(q.formula);
    const hasSvg = !!(q.svg && String(q.svg).includes("<svg"));
    const hasTable = /<table/i.test(String(q.text || ""));
    const isMulti = String(q.type || "").toLowerCase() === "mmcq";
    const isNum = String(q.type || "").toLowerCase() === "num" || String(q.type || "").toLowerCase() === "numerical";

    if (hasTable || isMulti || /match\s+the|statement[\s-]i|assertion/i.test(txt)) {
      return { type: "multi", badge: "🔗 Multi-Concept / Lengthy", targetSec: 110, tip: "Evaluates multiple statements/columns together. Eliminate two options first to save time." };
    }
    const stepHints = (sol.match(/⇒|∴|step|first|next|substituting|combining/gi) || []).length;
    if (stepHints >= 3 || sol.length > 260 || (hasSvg && isNum)) {
      return { type: "core", badge: "🧠 Core Concept Revisor", targetSec: 95, tip: "Multi-step conceptual problem — revises the core chapter principle end-to-end." };
    }
    const isRatioOrConceptual = /\b(ratio|proportional|become|which of the following|is correct|true|false|possible|remains|independent)\b/i.test(txt);
    if (!isNum && !hasSvg && txt.length < 185 && sol.length < 165 && (isRatioOrConceptual || form.length < 55)) {
      return { type: "sitter", badge: "⚡ Speed Sitter (<20s)", targetSec: 20, tip: "Direct formula or proportionality ratio — aim to solve mentally under 20 seconds!" };
    }
    return { type: "pyq", badge: "🎯 High-Yield PYQ", targetSec: 60, tip: "Classic NEET/JEE pattern — check units and sign conventions before locking your answer." };
  }

  function loadAllP1Data() { try { return JSON.parse(localStorage.getItem(P1_GLOBAL_KEY) || "{}"); } catch (e) { return {}; } }
  function saveAllP1Data(obj) { try { localStorage.setItem(P1_GLOBAL_KEY, JSON.stringify(obj)); } catch (e) {} }
  function getKppStore(kppId) { const all = loadAllP1Data(); if (!all[kppId]) all[kppId] = { tags: {}, notes: {}, lastWrong: [], lastSkipped: [] }; return all[kppId]; }
  function updateKppStore(kppId, mutator) { const all = loadAllP1Data(); if (!all[kppId]) all[kppId] = { tags: {}, notes: {}, lastWrong: [], lastSkipped: [] }; mutator(all[kppId]); saveAllP1Data(all); return all[kppId]; }

  function injectStyles() {
    if (document.getElementById("bmd-tracker-css")) return;
    const st = document.createElement("style");
    st.id = "bmd-tracker-css";
    st.textContent = `
      .bmd-name-overlay { position: fixed; inset: 0; z-index: 9999; background: rgba(2, 6, 23, 0.86); backdrop-filter: blur(8px); display: flex; align-items: center; justify-content: center; padding: 16px; }
      .bmd-name-card { width: 100%; max-width: 430px; border-radius: 20px; padding: 24px; background: linear-gradient(145deg, rgba(13,20,38,0.98), rgba(23,21,59,0.98)); border: 1px solid rgba(56,189,248,0.45); box-shadow: 0 28px 65px rgba(0,0,0,0.75); color: #f8fafc; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
      .bmd-name-kicker { display: inline-block; font-size: 11px; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; padding: 3px 10px; border-radius: 999px; background: rgba(56,189,248,0.16); color: #7dd3fc; border: 1px solid rgba(56,189,248,0.38); margin-bottom: 10px; }
      .bmd-name-card h2 { font-size: 19px; font-weight: 900; margin-bottom: 6px; color: #fff; }
      .bmd-name-card p { font-size: 13px; color: #94a3b8; margin-bottom: 14px; line-height: 1.5; }
      .bmd-name-input { width: 100%; padding: 11px 13px; border-radius: 11px; font-size: 14.5px; font-weight: 600; background: #060b16; color: #fff; border: 1.5px solid rgba(56,189,248,0.45); outline: none; margin-bottom: 8px; font-family: inherit; }
      .bmd-name-err { font-size: 12px; color: #fca5a5; min-height: 18px; margin-bottom: 8px; font-weight: 600; }
      .bmd-name-btn { width: 100%; padding: 11px 16px; border: none; border-radius: 11px; cursor: pointer; background: linear-gradient(135deg, #0284c7, #4f46e5, #9333ea); color: #fff; font-size: 14px; font-weight: 800; }
      .bmd-kpp-name-box { grid-column: 1 / -1; background: rgba(30, 41, 59, 0.92); border: 1.5px solid rgba(56, 189, 248, 0.45); border-radius: 10px; padding: 14px 16px; }
      .bmd-kpp-name-box label { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; font-weight: 700; color: #7dd3fc; margin-bottom: 8px; }
      .bmd-kpp-name-box input { width: 100%; background: #0b1120; color: #f8fafc; border: 1.5px solid #334155; border-radius: 8px; padding: 10px 12px; font-size: 15px; font-weight: 600; outline: none; }
      .bmd-kpp-name-box.err-shake { border-color: #ef4444; animation: bmdShake 0.32s ease; }
      .bmd-kpp-err-txt { color: #fca5a5; font-size: 12px; font-weight: 600; margin-top: 6px; display: none; }
      .bmd-sync-pill { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; font-weight: 700; padding: 3px 10px; border-radius: 999px; background: rgba(34,197,94,0.14); color: #86efac; border: 1px solid rgba(34,197,94,0.38); margin-left: 8px; vertical-align: middle; }
      .bmd-report-btn { display: inline-flex; align-items: center; gap: 5px; background: rgba(239, 68, 68, 0.13); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.38); padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; cursor: pointer; }
      .bmd-report-btn:hover { background: rgba(239, 68, 68, 0.25); color: #fff; border-color: #ef4444; }
      .bmd-issue-grid { display: flex; flex-wrap: wrap; gap: 7px; margin-bottom: 12px; }
      .bmd-issue-chip { padding: 6px 11px; border-radius: 999px; font-size: 12px; font-weight: 700; background: rgba(15, 23, 42, 0.9); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.28); cursor: pointer; }
      .bmd-issue-chip.selected { background: rgba(239, 68, 68, 0.22); color: #fecaca; border-color: #ef4444; }
      .bmd-toast { position: fixed; bottom: 22px; left: 50%; transform: translateX(-50%); z-index: 10000; padding: 10px 18px; border-radius: 12px; background: rgba(15, 23, 42, 0.96); color: #86efac; border: 1px solid rgba(34, 197, 94, 0.5); box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55); font-size: 13px; font-weight: 700; }
      .bmd-p1-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 8px 14px; background: rgba(15, 23, 42, 0.88); border-bottom: 1px solid rgba(148, 163, 184, 0.16); }
      .bmd-p1-lbl { font-size: 11px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.04em; margin-right: 2px; }
      .bmd-tag-btn { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 700; background: rgba(30, 41, 59, 0.9); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.25); cursor: pointer; }
      .bmd-tag-btn:hover { border-color: #38bdf8; color: #fff; }
      .bmd-tag-btn.active { border-color: var(--tc, #38bdf8); background: var(--tbg, rgba(56,189,248,0.18)); color: var(--tc, #7dd3fc); box-shadow: 0 0 0 1px var(--tc, #38bdf8); }
      .bmd-ptr-banner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 14px; background: linear-gradient(90deg, rgba(56,189,248,0.10), rgba(168,85,247,0.10)); border-bottom: 1px solid rgba(56,189,248,0.22); font-size: 12px; color: #e2e8f0; }
      .bmd-ptr-pill { display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 800; background: rgba(56,189,248,0.16); color: #7dd3fc; border: 1px solid rgba(56,189,248,0.35); }
      .bmd-note-wrap { margin-top: 14px; max-width: 760px; background: rgba(15, 23, 42, 0.65); border: 1px dashed rgba(148, 163, 184, 0.3); border-radius: 10px; padding: 8px 12px; display: flex; align-items: center; gap: 8px; }
      .bmd-note-wrap input { flex: 1; background: transparent; border: none; outline: none; color: #fde68a; font-size: 12.5px; font-weight: 600; }
      .bmd-pal-tag { position: absolute; top: -4px; left: -4px; font-size: 9.5px; line-height: 1; padding: 1px 3px; border-radius: 4px; background: #0f172a; color: #fbbf24; border: 1px solid rgba(251,191,36,0.55); pointer-events: none; }
      .bmd-round-pill { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 8px; font-size: 12px; font-weight: 800; background: rgba(245, 158, 11, 0.16); color: #fcd34d; border: 1px solid rgba(245, 158, 11, 0.4); cursor: pointer; }
      .bmd-round-pill.r2 { background: rgba(168, 85, 247, 0.2); color: #e9d5ff; border-color: rgba(168, 85, 247, 0.5); }
      .bmd-ego-nudge { display: none; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 8px 14px; background: rgba(245, 158, 11, 0.16); border-bottom: 1px solid rgba(245, 158, 11, 0.45); color: #fde68a; font-size: 12.5px; font-weight: 700; }
      .bmd-ego-nudge.show { display: flex; }
      .bmd-subset-box { grid-column: 1 / -1; background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(168, 85, 247, 0.35); border-radius: 12px; padding: 14px 16px; }
      .bmd-subset-grid { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
      .bmd-sub-chip { padding: 7px 12px; border-radius: 9px; font-size: 12px; font-weight: 700; background: #1e293b; color: #cbd5e1; border: 1px solid #334155; cursor: pointer; }
      .bmd-sub-chip.selected { background: rgba(168, 85, 247, 0.22); border-color: #a855f7; color: #f3e8ff; }
      .bmd-sub-chip:disabled { opacity: 0.4; cursor: not-allowed; }
      .bmd-resolve-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; background: rgba(30, 41, 59, 0.85); border: 1px solid rgba(56, 189, 248, 0.32); border-radius: 12px; padding: 12px 16px; margin-bottom: 18px; }
      @keyframes bmdShake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
    `;
    document.head.appendChild(st);
  }

  function showToast(msg) {
    const old = document.getElementById("bmd-toast"); if (old) old.remove();
    const t = document.createElement("div"); t.id = "bmd-toast"; t.className = "bmd-toast"; t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { if (t.parentNode) t.remove(); }, 3200);
  }

  function showIndexNameModal(allowCancel, onDone) {
    injectStyles();
    const old = document.getElementById("bmd-name-overlay"); if (old) old.remove();
    const cur = getSavedName();
    const wrap = document.createElement("div"); wrap.id = "bmd-name-overlay"; wrap.className = "bmd-name-overlay";
    wrap.innerHTML = `<div class="bmd-name-card"><span class="bmd-name-kicker">BishwasMedDiaries • NEET 2027</span><h2 id="bmd-modal-h2"></h2><p id="bmd-modal-p"></p><input type="text" id="bmd-modal-name-inp" class="bmd-name-input" placeholder="e.g. Rahul Sharma" autocomplete="name" maxlength="60"><div class="bmd-name-err" id="bmd-modal-err"></div><button type="button" class="bmd-name-btn" id="bmd-modal-save">Continue to KPP Portal →</button></div>`;
    document.body.appendChild(wrap);
    document.getElementById("bmd-modal-h2").textContent = cur ? "Update Your Name" : "Enter Your Name";
    document.getElementById("bmd-modal-p").textContent = cur ? "Change your display name saved on this device." : "Enter your real name once to unlock the KPP CBT Portal. Saved automatically on your device.";
    const inp = document.getElementById("bmd-modal-name-inp"); inp.value = cur;
    const err = document.getElementById("bmd-modal-err");
    if (allowCancel) {
      const cancelBtn = document.createElement("button"); cancelBtn.type = "button"; cancelBtn.textContent = "Cancel";
      cancelBtn.style.cssText = "width:100%;margin-top:8px;padding:9px;border-radius:9px;border:1px solid rgba(148,163,184,0.28);background:transparent;color:#94a3b8;font-weight:700;cursor:pointer;";
      cancelBtn.onclick = function () { wrap.remove(); };
      wrap.querySelector(".bmd-name-card").appendChild(cancelBtn);
    }
    setTimeout(function () { inp.focus(); inp.select(); }, 50);
    function submit() {
      const val = cleanName(inp.value);
      if (val.length < 2) { err.textContent = "Please enter at least 2 characters."; inp.focus(); return; }
      saveName(val); wrap.remove(); if (onDone) onDone(val);
    }
    document.getElementById("bmd-modal-save").onclick = submit;
    inp.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Enter") submit(); });
  }

  const recentReports = {};
  function showReportErrorModal(kppLabel, qLabel, contextLabel) {
    injectStyles();
    const old = document.getElementById("bmd-report-overlay"); if (old) old.remove();
    const issues = ["Missing Data / Value", "Wrong Answer Key", "Diagram / Graph Error", "Typo / Formula Glitch", "Wrong Solution", "Other"];
    let selectedIssue = issues[0];
    const wrap = document.createElement("div"); wrap.id = "bmd-report-overlay"; wrap.className = "bmd-name-overlay";
    wrap.onclick = function (e) { if (e.target === wrap) wrap.remove(); };
    const card = document.createElement("div"); card.className = "bmd-name-card"; card.style.borderColor = "rgba(239, 68, 68, 0.45)";
    card.addEventListener("keydown", function (e) { e.stopPropagation(); });
    const kicker = document.createElement("span"); kicker.className = "bmd-name-kicker";
    kicker.style.cssText = "background:rgba(239,68,68,0.16);color:#fca5a5;border-color:rgba(239,68,68,0.4);";
    kicker.textContent = "🚩 Report Question Issue";
    const h2 = document.createElement("h2"); h2.textContent = kppLabel + " • " + qLabel;
    const p = document.createElement("p"); p.textContent = "Spot a missing value, wrong key, or diagram glitch? Tap an issue below and send it straight to the admin sheet.";
    const chipGrid = document.createElement("div"); chipGrid.className = "bmd-issue-grid";
    issues.forEach(function (iss, idx) {
      const b = document.createElement("button"); b.type = "button";
      b.className = "bmd-issue-chip" + (idx === 0 ? " selected" : ""); b.textContent = iss;
      b.onclick = function () { selectedIssue = iss; chipGrid.querySelectorAll(".bmd-issue-chip").forEach(function (x) { x.classList.remove("selected"); }); b.classList.add("selected"); };
      chipGrid.appendChild(b);
    });
    const noteInp = document.createElement("textarea"); noteInp.className = "bmd-name-input"; noteInp.rows = 3; noteInp.maxLength = 240; noteInp.placeholder = "Optional note...";
    const errDiv = document.createElement("div"); errDiv.className = "bmd-name-err";
    const btnRow = document.createElement("div"); btnRow.style.cssText = "display:flex; gap:8px;";
    const cancelBtn = document.createElement("button"); cancelBtn.type = "button"; cancelBtn.textContent = "Cancel";
    cancelBtn.style.cssText = "flex:0 0 auto;padding:11px 16px;border-radius:11px;border:1px solid rgba(148,163,184,0.3);background:transparent;color:#cbd5e1;font-weight:700;cursor:pointer;";
    cancelBtn.onclick = function () { wrap.remove(); };
    const sendBtn = document.createElement("button"); sendBtn.type = "button"; sendBtn.className = "bmd-name-btn";
    sendBtn.style.background = "linear-gradient(135deg, #dc2626, #ea580c)"; sendBtn.textContent = "🚩 Submit Error Report";
    sendBtn.onclick = function () {
      const dedupKey = kppLabel + "|" + qLabel; const now = Date.now();
      if (recentReports[dedupKey] && now - recentReports[dedupKey] < 60000) { errDiv.textContent = "Already reported this question just now — thank you!"; return; }
      const noteClean = String(noteInp.value || "").replace(/[\x00-\x1F\x7F]/g, " ").trim().slice(0, 240);
      recentReports[dedupKey] = now;
      sendTrack({ type: "report_error", kpp: kppLabel, question: qLabel, issue: selectedIssue, note: noteClean || "(No extra note)", context: contextLabel });
      wrap.remove(); showToast("🚩 Reported " + qLabel + " — thanks for helping improve the portal!");
    };
    btnRow.appendChild(cancelBtn); btnRow.appendChild(sendBtn);
    card.appendChild(kicker); card.appendChild(h2); card.appendChild(p); card.appendChild(chipGrid); card.appendChild(noteInp); card.appendChild(errDiv); card.appendChild(btnRow);
    wrap.appendChild(card); document.body.appendChild(wrap);
  }

  function initIndexTracker() {
    const actions = document.querySelector(".top-actions");
    let chip = null;
    if (actions) {
      chip = document.createElement("button"); chip.type = "button"; chip.className = "glass-chip-btn"; chip.id = "bmd-user-chip";
      chip.onclick = function () { showIndexNameModal(true, function (newName) { chip.textContent = "👤 " + newName; }); };
      actions.insertBefore(chip, actions.firstChild);
    }
    function onReady(name) {
      if (chip) chip.textContent = "👤 " + name;
      if (!sessionStorage.getItem("bmd_visit_index_logged")) { sessionStorage.setItem("bmd_visit_index_logged", "1"); sendTrack({ type: "visit", name: name, page: "index.html" }); }
    }
    const saved = getSavedName();
    if (!saved) { if (chip) chip.textContent = "👤 Set Name"; showIndexNameModal(false, onReady); }
    else onReady(saved);
  }

  function initKppTracker() {
    injectStyles();
    const kppLabel = (document.title || "KPP Test").replace(/\s*\|\s*NTA CBT Mode.*$/i, "").trim();
    const kppNumMatch = kppLabel.match(/KPP\s*0*(\d+)/i) || location.pathname.match(/kpp\s*0*(\d+)/i);
    const kppNo = kppNumMatch ? parseInt(kppNumMatch[1], 10) : null;
    const kppId = kppNo ? ("kpp" + String(kppNo).padStart(2, "0")) : kppLabel.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    const ALL_QUESTIONS = (typeof QUESTIONS !== "undefined" && Array.isArray(QUESTIONS)) ? QUESTIONS.slice() : [];
    let selectedSubset = "all", showPointersLive = false, egoGuardianOn = true, currentRound = 1;

    const cfgGrid = document.querySelector("#start-screen .config-grid");
    let nameInp = null, nameBox = null, errTxt = null;

    function computeSubsetIds(mode) {
      const st = getKppStore(kppId), tags = st.tags || {};
      if (mode === "wrong_skip") { const set = new Set([...(st.lastWrong || []), ...(st.lastSkipped || [])]); return ALL_QUESTIONS.filter(q => set.has(q.id)).map(q => q.id); }
      if (mode === "starred") return ALL_QUESTIONS.filter(q => { const arr = tags[q.id] || []; return arr.includes("star1") || arr.includes("star2"); }).map(q => q.id);
      if (mode === "tough") return ALL_QUESTIONS.filter(q => (tags[q.id] || []).includes("tough")).map(q => q.id);
      if (mode === "r1skip") return ALL_QUESTIONS.filter(q => (tags[q.id] || []).includes("r1skip")).map(q => q.id);
      return ALL_QUESTIONS.map(q => q.id);
    }

    function refreshSubsetChips() {
      const box = document.getElementById("bmd-subset-box"); if (!box) return;
      const counts = { all: ALL_QUESTIONS.length, wrong_skip: computeSubsetIds("wrong_skip").length, starred: computeSubsetIds("starred").length, tough: computeSubsetIds("tough").length, r1skip: computeSubsetIds("r1skip").length };
      box.querySelectorAll(".bmd-sub-chip").forEach(btn => {
        const m = btn.dataset.mode, c = counts[m] || 0;
        btn.disabled = (m !== "all" && c === 0);
        btn.classList.toggle("selected", selectedSubset === m);
        btn.textContent = btn.dataset.base + " (" + c + ")";
      });
    }

    if (cfgGrid && !document.getElementById("bmd-kpp-name")) {
      nameBox = document.createElement("div"); nameBox.className = "bmd-kpp-name-box";
      nameBox.innerHTML = `<label for="bmd-kpp-name"><span>👤 Your Name (Required to Start)</span><span style="font-size:11px; color:#94a3b8; font-weight:500;">Saved automatically on this device</span></label><input type="text" id="bmd-kpp-name" placeholder="Enter your full name (e.g. Rahul Sharma)..." autocomplete="name" maxlength="60"><div class="bmd-kpp-err-txt" id="bmd-kpp-name-err">Please enter your name (at least 2 letters) before starting the test.</div>`;
      cfgGrid.insertBefore(nameBox, cfgGrid.firstChild);
      nameInp = document.getElementById("bmd-kpp-name"); nameInp.value = getSavedName(); errTxt = document.getElementById("bmd-kpp-name-err");
      nameInp.addEventListener("input", function () { const v = cleanName(nameInp.value); if (v.length >= 2) { saveName(v); nameBox.classList.remove("err-shake"); errTxt.style.display = "none"; } });

      const subBox = document.createElement("div"); subBox.className = "bmd-subset-box"; subBox.id = "bmd-subset-box";
      subBox.innerHTML = `
        <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
          <span style="font-size:13px; font-weight:800; color:#e9d5ff;">🎯 Practice Scope &amp; Paper-Style Modes</span>
          <span style="font-size:11.5px; color:#94a3b8;">Tag questions with ★ / ★★ / 🔥 / 🔄 while solving</span>
        </div>
        <div class="bmd-subset-grid">
          <button type="button" class="bmd-sub-chip selected" data-mode="all" data-base="Full KPP">Full KPP (${ALL_QUESTIONS.length})</button>
          <button type="button" class="bmd-sub-chip" data-mode="wrong_skip" data-base="❌ Wrong + Skipped">❌ Wrong + Skipped (0)</button>
          <button type="button" class="bmd-sub-chip" data-mode="starred" data-base="★ & ★★ Starred">★ &amp; ★★ Starred (0)</button>
          <button type="button" class="bmd-sub-chip" data-mode="tough" data-base="🔥 Tough / Parked">🔥 Tough / Parked (0)</button>
          <button type="button" class="bmd-sub-chip" data-mode="r1skip" data-base="🔄 R1 Skipped">🔄 R1 Skipped (0)</button>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:16px; margin-top:12px; padding-top:10px; border-top:1px solid rgba(148,163,184,0.16); font-size:12.5px; color:#cbd5e1;">
          <label style="display:inline-flex; align-items:center; gap:7px; cursor:pointer;"><input type="checkbox" id="bmd-chk-live-ptr" style="accent-color:#38bdf8; width:15px; height:15px;"><span>💡 Show Strategy Pointers Live (Practice Mode)</span></label>
          <label style="display:inline-flex; align-items:center; gap:7px; cursor:pointer;"><input type="checkbox" id="bmd-chk-ego" checked style="accent-color:#f59e0b; width:15px; height:15px;"><span>⏱️ Ego-Trap Guardian (gentle nudge at 120s on 1 Q)</span></label>
        </div>`;
      cfgGrid.appendChild(subBox);
      subBox.querySelectorAll(".bmd-sub-chip").forEach(btn => { btn.onclick = function () { if (!btn.disabled) { selectedSubset = btn.dataset.mode; refreshSubsetChips(); } }; });
      refreshSubsetChips();
    }

    const qHeader = document.querySelector("#test-screen .q-header");
    const qScroll = document.getElementById("q-scroll-area");
    if (qHeader && !document.getElementById("bmd-p1-bar")) {
      const tagBar = document.createElement("div"); tagBar.className = "bmd-p1-bar"; tagBar.id = "bmd-p1-bar";
      tagBar.innerHTML = `<span class="bmd-p1-lbl">Pen Tag:</span>` + TAG_DEFS.map(t => `<button type="button" class="bmd-tag-btn" data-tag="${t.id}" title="${t.title}" style="--tc:${t.color};--tbg:${t.bg};">${t.icon} ${t.label}</button>`).join("");
      qHeader.insertAdjacentElement("afterend", tagBar);

      const ptrBanner = document.createElement("div"); ptrBanner.className = "bmd-ptr-banner hidden"; ptrBanner.id = "bmd-ptr-banner";
      tagBar.insertAdjacentElement("afterend", ptrBanner);

      const egoBanner = document.createElement("div"); egoBanner.className = "bmd-ego-nudge"; egoBanner.id = "bmd-ego-nudge";
      egoBanner.innerHTML = `<span>⏱️ <b>2+ min spent on this question!</b> Park it for Round 2 so you don't miss easy sitters ahead?</span><button type="button" id="bmd-ego-skip-btn" style="padding:4px 10px;border-radius:7px;background:#f59e0b;color:#0b1120;font-weight:800;font-size:11.5px;">🔄 Tag R1 Skip &amp; Next →</button>`;
      ptrBanner.insertAdjacentElement("afterend", egoBanner);

      document.getElementById("bmd-ego-skip-btn").onclick = function () {
        const q = getCurrentQ(); if (q) setQuestionTag(q.id, "r1skip", true);
        egoBanner.classList.remove("show");
        if (typeof window.markAndNext === "function") window.markAndNext();
      };
      tagBar.querySelectorAll(".bmd-tag-btn").forEach(btn => {
        btn.onclick = function () { const q = getCurrentQ(); if (!q) return; toggleQuestionTag(q.id, btn.dataset.tag); renderLiveTagAndNote(); decoratePaletteBadges(); };
      });
    }

    const topRight = document.querySelector("#test-screen .top-right");
    if (topRight && !document.getElementById("bmd-round-btn")) {
      const rPill = document.createElement("button"); rPill.type = "button"; rPill.id = "bmd-round-btn"; rPill.className = "bmd-round-pill"; rPill.textContent = "Round 1 • Finish R1 →";
      rPill.onclick = function () {
        if (currentRound === 1) {
          currentRound = 2; rPill.classList.add("r2"); rPill.textContent = "Round 2 (Review)";
          const st = getKppStore(kppId);
          const r2Idx = (typeof QUESTIONS !== "undefined" ? QUESTIONS : []).findIndex((q, idx) => {
            const tgs = st.tags[q.id] || [];
            const s = (typeof state !== "undefined" && state.statuses) ? state.statuses[idx] : "";
            return tgs.includes("r1skip") || s === "marked" || s === "ans-marked";
          });
          if (r2Idx >= 0 && typeof window.jumpTo === "function") { window.jumpTo(r2Idx); showToast("🔄 Round 2 started — jumped to your first skipped/marked question!"); }
          else showToast("🔄 Round 2 active — check purple/🔄 badges in Question Palette!");
        } else { currentRound = 1; rPill.classList.remove("r2"); rPill.textContent = "Round 1 • Finish R1 →"; }
      };
      topRight.insertBefore(rPill, topRight.firstChild);
    }

    const metaRight = document.querySelector("#test-screen .q-meta-right");
    if (metaRight && !document.getElementById("bmd-live-report-btn")) {
      const rBtn = document.createElement("button"); rBtn.type = "button"; rBtn.id = "bmd-live-report-btn"; rBtn.className = "bmd-report-btn"; rBtn.textContent = "🚩 Report";
      rBtn.onclick = function () { const q = getCurrentQ(); showReportErrorModal(kppLabel, q ? ("Q" + q.id) : "Current Q", "Live Test (" + getDeviceType() + ")"); };
      metaRight.appendChild(rBtn);
    }

    function getCurrentQ() {
      if (typeof QUESTIONS === "undefined" || !Array.isArray(QUESTIONS)) return null;
      const idx = (typeof state !== "undefined" && typeof state.currentIdx === "number") ? state.currentIdx : 0;
      return QUESTIONS[idx] || null;
    }

    function toggleQuestionTag(qId, tagId) {
      updateKppStore(kppId, st => { const cur = Array.isArray(st.tags[qId]) ? st.tags[qId] : []; st.tags[qId] = cur.includes(tagId) ? cur.filter(x => x !== tagId) : [...cur, tagId]; });
    }
    function setQuestionTag(qId, tagId, val) {
      updateKppStore(kppId, st => { const cur = Array.isArray(st.tags[qId]) ? st.tags[qId] : []; if (val && !cur.includes(tagId)) st.tags[qId] = [...cur, tagId]; if (!val) st.tags[qId] = cur.filter(x => x !== tagId); });
    }

    function renderLiveTagAndNote() {
      const q = getCurrentQ(); if (!q) return;
      const st = getKppStore(kppId), qTags = st.tags[q.id] || [];
      const bar = document.getElementById("bmd-p1-bar");
      if (bar) bar.querySelectorAll(".bmd-tag-btn").forEach(b => b.classList.toggle("active", qTags.includes(b.dataset.tag)));

      const ptrBanner = document.getElementById("bmd-ptr-banner");
      if (ptrBanner) {
        if (showPointersLive) {
          const ptr = getStrategyPointer(q);
          ptrBanner.innerHTML = `<span class="bmd-ptr-pill">${ptr.badge} • Target ≤ ${ptr.targetSec}s</span><span style="color:#cbd5e1;">${ptr.tip}</span>`;
          ptrBanner.classList.remove("hidden");
        } else ptrBanner.classList.add("hidden");
      }

      if (qScroll) {
        let noteBox = document.getElementById("bmd-live-note-box");
        if (!noteBox) {
          noteBox = document.createElement("div"); noteBox.id = "bmd-live-note-box"; noteBox.className = "bmd-note-wrap";
          noteBox.innerHTML = `<span style="font-size:13px;">✏️</span><input type="text" id="bmd-live-note-inp" maxlength="160">`;
          qScroll.appendChild(noteBox);
          const nInp = document.getElementById("bmd-live-note-inp");
          nInp.addEventListener("keydown", e => e.stopPropagation());
          nInp.addEventListener("input", () => {
            const curQ = getCurrentQ(); if (!curQ) return;
            updateKppStore(kppId, s => { const v = nInp.value.trim(); if (v) s.notes[curQ.id] = v; else delete s.notes[curQ.id]; });
          });
        }
        const nInp = document.getElementById("bmd-live-note-inp");
        if (nInp) { nInp.placeholder = "Pencil margin note for Q" + q.id + " (saved automatically on this device)..."; nInp.value = st.notes[q.id] || ""; }
      }
      const ego = document.getElementById("bmd-ego-nudge");
      if (ego) ego.classList.remove("show");
    }

    function decoratePaletteBadges() {
      const grid = document.getElementById("palette-grid");
      if (!grid || typeof QUESTIONS === "undefined") return;
      const st = getKppStore(kppId);
      grid.querySelectorAll("button").forEach((btn, idx) => {
        const q = QUESTIONS[idx]; if (!q) return;
        const old = btn.querySelector(".bmd-pal-tag"); if (old) old.remove();
        const tgs = st.tags[q.id] || [];
        if (tgs.length > 0) {
          const badge = document.createElement("span"); badge.className = "bmd-pal-tag";
          badge.textContent = tgs.includes("star2") ? "★★" : tgs.includes("star1") ? "★" : tgs.includes("tough") ? "🔥" : tgs.includes("r1skip") ? "🔄" : "⚡";
          btn.appendChild(badge);
        }
      });
    }

    setInterval(function () {
      if (typeof state === "undefined" || !state.started || state.submitted) return;
      const q = getCurrentQ(); if (!q) return;
      const t = (state.times && state.times[state.currentIdx]) || 0;
      const pill = document.getElementById("q-time-lbl");
      if (pill) { pill.style.color = t >= 120 ? "#f87171" : t >= 75 ? "#fbbf24" : ""; }
      const ego = document.getElementById("bmd-ego-nudge");
      if (ego && egoGuardianOn && t === 120) ego.classList.add("show");
    }, 1000);

    if (typeof window.renderQuestion === "function") {
      const origRenderQ = window.renderQuestion;
      window.renderQuestion = function () { const res = origRenderQ.apply(this, arguments); renderLiveTagAndNote(); decoratePaletteBadges(); return res; };
    }
    if (typeof window.buildPalette === "function") {
      const origBuildPal = window.buildPalette;
      window.buildPalette = function () { const res = origBuildPal.apply(this, arguments); decoratePaletteBadges(); return res; };
    }

    function attachReviewEnhancements() {
      const cards = document.querySelectorAll("#review-list .rev-card");
      const st = getKppStore(kppId);
      cards.forEach(function (card) {
        const m = (card.id || "").match(/rev-q-(\d+)/); if (!m) return;
        const qId = parseInt(m[1], 10);
        const qObj = ALL_QUESTIONS.find(x => x.id === qId) || (typeof QUESTIONS !== "undefined" ? QUESTIONS.find(x => x.id === qId) : null);
        const evalObj = Array.isArray(window._evals) ? window._evals.find(e => e.q && e.q.id === qId) : null;

        const solBox = card.querySelector(".sol-box");
        if (solBox && !solBox.querySelector(".bmd-rev-ptr") && qObj) {
          const ptr = getStrategyPointer(qObj);
          const timeTaken = evalObj ? evalObj.t : null;
          let paceHtml = "";
          if (timeTaken !== null) {
            const fast = timeTaken <= ptr.targetSec;
            paceHtml = `<span style="margin-left:8px;font-size:11.5px;font-weight:700;color:${fast ? "#4ade80" : "#fbbf24"};">(${fast ? "⚡ On-pace" : "🐢 Slow"}: ${timeTaken}s vs ${ptr.targetSec}s target)</span>`;
          }
          const ptrDiv = document.createElement("div"); ptrDiv.className = "bmd-rev-ptr";
          ptrDiv.style.cssText = "margin-bottom:8px;padding:6px 10px;border-radius:7px;background:rgba(168,85,247,0.12);border:1px solid rgba(168,85,247,0.3);font-size:12.5px;color:#e9d5ff;";
          ptrDiv.innerHTML = `<b>${ptr.badge}</b>${paceHtml} — <span style="color:#cbd5e1;">${ptr.tip}</span>`;
          solBox.insertBefore(ptrDiv, solBox.firstChild);
        }

        const targetRow = card.querySelector(".mistake-row") || card.querySelector(".rev-top");
        if (!targetRow || card.querySelector(".bmd-rev-tools")) return;

        const tools = document.createElement("div"); tools.className = "bmd-rev-tools";
        tools.style.cssText = "width:100%;margin-top:10px;padding-top:10px;border-top:1px dashed rgba(148,163,184,0.2);display:flex;flex-direction:column;gap:8px;";

        const qTags = st.tags[qId] || [];
        const tagRow = document.createElement("div"); tagRow.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:6px;";
        tagRow.innerHTML = `<span style="font-size:11.5px;color:#94a3b8;font-weight:700;">Paper Tags:</span>` +
          TAG_DEFS.map(t => `<button type="button" class="bmd-tag-btn ${qTags.includes(t.id) ? "active" : ""}" data-tag="${t.id}" style="--tc:${t.color};--tbg:${t.bg};">${t.icon} ${t.label}</button>`).join("");

        const repBtn = document.createElement("button"); repBtn.type = "button"; repBtn.className = "bmd-report-btn bmd-rev-report-btn"; repBtn.style.marginLeft = "auto"; repBtn.textContent = "🚩 Report Error";
        repBtn.onclick = function () { showReportErrorModal(kppLabel, "Q" + qId, "Review Screen (" + getDeviceType() + ")"); };
        tagRow.appendChild(repBtn);

        tagRow.querySelectorAll(".bmd-tag-btn").forEach(b => {
          b.onclick = function () { toggleQuestionTag(qId, b.dataset.tag); const updated = getKppStore(kppId).tags[qId] || []; b.classList.toggle("active", updated.includes(b.dataset.tag)); refreshSubsetChips(); };
        });

        const noteRow = document.createElement("div"); noteRow.className = "bmd-note-wrap"; noteRow.style.marginTop = "0";
        noteRow.innerHTML = `<span style="font-size:13px;">✏️</span><input type="text" maxlength="160" placeholder="Add your personal revision trick / margin note for Q${qId}...">`;
        const rNoteInp = noteRow.querySelector("input"); rNoteInp.value = st.notes[qId] || "";
        rNoteInp.addEventListener("input", () => { updateKppStore(kppId, s => { const v = rNoteInp.value.trim(); if (v) s.notes[qId] = v; else delete s.notes[qId]; }); });

        tools.appendChild(tagRow); tools.appendChild(noteRow);
        targetRow.insertAdjacentElement("afterend", tools);
      });
    }

    if (typeof window.renderReviewList === "function") {
      const origRev = window.renderReviewList;
      window.renderReviewList = function () { const res = origRev.apply(this, arguments); attachReviewEnhancements(); return res; };
    }

    function injectResultResolveBar() {
      const scoreGrid = document.getElementById("score-grid");
      if (!scoreGrid || document.getElementById("bmd-resolve-bar")) return;
      const bar = document.createElement("div"); bar.id = "bmd-resolve-bar"; bar.className = "bmd-resolve-bar";
      bar.innerHTML = `<span style="font-size:13px;font-weight:800;color:#7dd3fc;">🎯 Next Step — Targeted Re-Solve:</span><button type="button" class="bmd-sub-chip" data-r="wrong_skip">❌ Re-Solve Wrong + Skipped</button><button type="button" class="bmd-sub-chip" data-r="starred">★ &amp; ★★ Re-Solve Starred</button><button type="button" class="bmd-sub-chip" data-r="tough">🔥 Re-Solve Tough / Parked</button>`;
      scoreGrid.insertAdjacentElement("afterend", bar);
      bar.querySelectorAll("button").forEach(btn => {
        btn.onclick = function () {
          const mode = btn.dataset.r, ids = computeSubsetIds(mode);
          if (ids.length === 0) { showToast("No questions in that bucket yet — tag questions with ★ / 🔥 first!"); return; }
          selectedSubset = mode;
          if (typeof window.retakeTest === "function") window.retakeTest();
          refreshSubsetChips(); window.startTest(false);
        };
      });
    }

    const openKey = "bmd_open_" + kppLabel;
    if (getSavedName() && !sessionStorage.getItem(openKey)) { sessionStorage.setItem(openKey, "1"); sendTrack({ type: "kpp_open", kpp: kppLabel, page: kppLabel }); }

    let submittedThisRun = false;

    if (typeof window.startTest === "function") {
      const origStart = window.startTest;
      window.startTest = function (resume) {
        const entered = cleanName(nameInp ? nameInp.value : getSavedName());
        if (entered.length < 2) {
          if (nameBox && errTxt && nameInp) { errTxt.style.display = "block"; nameBox.classList.remove("err-shake"); void nameBox.offsetWidth; nameBox.classList.add("err-shake"); nameBox.scrollIntoView({ behavior: "smooth", block: "center" }); nameInp.focus(); }
          return;
        }
        saveName(entered); submittedThisRun = false; currentRound = 1;
        const rPill = document.getElementById("bmd-round-btn");
        if (rPill) { rPill.classList.remove("r2"); rPill.textContent = "Round 1 • Finish R1 →"; }

        const ptrChk = document.getElementById("bmd-chk-live-ptr"), egoChk = document.getElementById("bmd-chk-ego");
        showPointersLive = !!(ptrChk && ptrChk.checked);
        egoGuardianOn = !egoChk || egoChk.checked;

        if (!resume && typeof QUESTIONS !== "undefined" && Array.isArray(QUESTIONS) && ALL_QUESTIONS.length > 0) {
          const allowedIds = new Set(computeSubsetIds(selectedSubset));
          const filtered = selectedSubset === "all" ? ALL_QUESTIONS : ALL_QUESTIONS.filter(q => allowedIds.has(q.id));
          if (filtered.length > 0) { QUESTIONS.length = 0; filtered.forEach(q => QUESTIONS.push(q)); }
        }

        const maxMarks = (typeof QUESTIONS !== "undefined" && Array.isArray(QUESTIONS)) ? QUESTIONS.length * 4 : "";
        sendTrack({ type: "kpp_start", name: entered, kpp: selectedSubset === "all" ? kppLabel : kppLabel + " [" + selectedSubset + "]", maxMarks: maxMarks, mode: resume ? "Resume" : "Fresh" });

        const out = origStart.apply(this, arguments);
        if (!resume && selectedSubset !== "all" && typeof state !== "undefined") state.totalDurationSec = Math.max(5, QUESTIONS.length * 2) * 60;
        renderLiveTagAndNote(); decoratePaletteBadges();
        return out;
      };
    }

    if (typeof window.retakeTest === "function") {
      const origRetake = window.retakeTest;
      window.retakeTest = function () {
        submittedThisRun = false;
        if (typeof QUESTIONS !== "undefined" && Array.isArray(QUESTIONS) && ALL_QUESTIONS.length > 0) { QUESTIONS.length = 0; ALL_QUESTIONS.forEach(q => QUESTIONS.push(q)); }
        const res = origRetake.apply(this, arguments); refreshSubsetChips(); return res;
      };
    }

    if (typeof window.finalizeTest === "function") {
      const origFinalize = window.finalizeTest;
      window.finalizeTest = function () {
        const ret = origFinalize.apply(this, arguments);
        injectResultResolveBar(); attachReviewEnhancements();
        if (submittedThisRun) return ret;
        submittedThisRun = true;

        try {
          let score = 0, maxMarks = 0, correct = 0, wrong = 0, skipped = 0, accuracy = 0, percentage = 0, timeTaken = "00:00";
          const wrongIds = [], skipIds = [];
          if (Array.isArray(window._evals) && window._evals.length > 0) {
            const evals = window._evals; maxMarks = evals.length * 4; let sumSec = 0;
            evals.forEach(function (e) {
              score += Number(e.marks) || 0; sumSec += Number(e.t) || 0;
              if (!e.attempted) { skipped++; if (e.q) skipIds.push(e.q.id); }
              else if (e.ok) correct++;
              else { wrong++; if (e.q) wrongIds.push(e.q.id); }
            });
            const att = correct + wrong;
            accuracy = att > 0 ? Math.round((correct / att) * 100) : 0;
            percentage = maxMarks > 0 ? Math.round((score / maxMarks) * 100) : 0;
            timeTaken = String(Math.floor(sumSec / 60)).padStart(2, "0") + ":" + String(sumSec % 60).padStart(2, "0");

            updateKppStore(kppId, st => {
              if (selectedSubset === "all") { st.lastWrong = wrongIds; st.lastSkipped = skipIds; }
              else {
                const cleared = new Set(evals.filter(e => e.ok).map(e => e.q.id));
                st.lastWrong = Array.from(new Set([...(st.lastWrong || []).filter(id => !cleared.has(id)), ...wrongIds]));
                st.lastSkipped = Array.from(new Set([...(st.lastSkipped || []).filter(id => !cleared.has(id)), ...skipIds]));
              }
            });
            refreshSubsetChips();
          }

          const scVals = document.querySelectorAll("#score-grid .score-card .sc-val");
          if (scVals.length >= 4 && /^\d{1,3}:\d{2}$/.test(scVals[3].textContent.trim())) timeTaken = scVals[3].textContent.trim();

          if (kppNo && selectedSubset === "all") {
            try { const doneArr = JSON.parse(localStorage.getItem(DONE_KEY) || "[]"); if (!doneArr.includes(kppNo)) { doneArr.push(kppNo); localStorage.setItem(DONE_KEY, JSON.stringify(doneArr)); } } catch (ignore) {}
          }

          sendTrack({ type: "kpp_submit", name: getSavedName() || cleanName(nameInp ? nameInp.value : "") || "Anonymous", kpp: selectedSubset === "all" ? kppLabel : kppLabel + " [" + selectedSubset + "]", score: score, maxMarks: maxMarks, percentage: percentage, accuracy: accuracy, correct: correct, wrong: wrong, skipped: skipped, timeTaken: timeTaken });

          const resH1 = document.querySelector("#result-screen .res-header h1");
          if (resH1 && !document.getElementById("bmd-sync-pill") && isValidEndpoint(TRACKER_URL)) {
            const sp = document.createElement("span"); sp.id = "bmd-sync-pill"; sp.className = "bmd-sync-pill"; sp.textContent = "✓ Result Recorded"; resH1.appendChild(sp);
          }
        } catch (err) {}
        return ret;
      };
    }
  }

  function boot() {
    const isKpp = !!document.getElementById("start-screen") && typeof window.startTest === "function";
    const isIndex = !!document.getElementById("portal-sections") && !isKpp;
    if (isKpp) initKppTracker();
    else if (isIndex) initIndexTracker();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();