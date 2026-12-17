/* KPP & SKC Shared Engine v8 (Vault + Attempt History + Accidental Back Guard) — by likhith */
(function () {
  if (window.__KPP_TRACKER_LOADED__) return;
  window.__KPP_TRACKER_LOADED__ = true;

  const SCRIPT_URL = "";
  const VAULT_KEY = "kpp_global_vault_v2";
  const HIST_KEY = "kpp_attempt_history_v1";
  const SKC_RES_KEY = "skc_results_v1";
  const NAME_KEY = "kpp_student_name";
  const PAGE = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  const IS_HUB = PAGE === "" || PAGE === "index.html" || PAGE === "skc.html";
  const IS_KPP = /^kpp\d+\.html$/i.test(PAGE);

  function safeParse(str, fb) { try { return JSON.parse(str); } catch (e) { return fb; } }
  function getVault() { return safeParse(localStorage.getItem(VAULT_KEY) || "{}", {}); }
  function saveVault(v) { try { localStorage.setItem(VAULT_KEY, JSON.stringify(v)); } catch (e) {} }
  function getHistory() { return safeParse(localStorage.getItem(HIST_KEY) || "[]", []); }
  function saveHistory(arr) { try { localStorage.setItem(HIST_KEY, JSON.stringify(arr.slice(0, 80))); } catch (e) {} }
  function getSkcResults() { return safeParse(localStorage.getItem(SKC_RES_KEY) || "[]", []); }
  function getStudentName() { return (localStorage.getItem(NAME_KEY) || "").trim(); }

  function postSheet(payload) {
    if (!SCRIPT_URL || SCRIPT_URL.indexOf("http") !== 0) return;
    try {
      fetch(SCRIPT_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      }).catch(function () {});
    } catch (e) {}
  }

  window.KPPTracker = {
    logResult: function (info) {
      postSheet(Object.assign({ type: "result", name: getStudentName() || "Student" }, info));
      try {
        var hist = getHistory();
        hist.unshift(Object.assign({
          id: "h_" + Date.now(),
          ts: Date.now(),
          page: PAGE,
          url: info.analysisUrl || (location.pathname.split("/").pop() + location.search)
        }, info));
        saveHistory(hist);
      } catch (e) {}
    },
    reportError: function (testName, qid, issue) {
      postSheet({ type: "report", name: getStudentName() || "Student", test: testName, qid: qid, issue: issue });
    },
    getVault: getVault,
    saveVault: saveVault,
    getHistory: getHistory,
    upsertItem: function (key, patch) {
      var v = getVault();
      var cur = v[key] || { tags: [], note: "", wrong: false, srStage: 0, nextDue: 0, updatedAt: Date.now() };
      var merged = Object.assign({}, cur, patch, { updatedAt: Date.now() });
      if (merged.wrong || (merged.tags && (merged.tags.indexOf("tough") > -1 || merged.tags.indexOf("master") > -1))) {
        if (!merged.nextDue) {
          merged.srStage = merged.srStage || 1;
          merged.nextDue = Date.now() + 3 * 86400000;
        }
      }
      v[key] = merged;
      saveVault(v);
      return merged;
    }
  };

  var visitFlag = "kpp_visit_" + PAGE;
  if (!sessionStorage.getItem(visitFlag)) {
    sessionStorage.setItem(visitFlag, "1");
    postSheet({
      type: "visit",
      name: getStudentName() || "Visitor",
      page: PAGE,
      device: /Mobi|Android/i.test(navigator.userAgent) ? "Mobile" : "Desktop",
      ua: navigator.userAgent.slice(0, 120)
    });
  }

  // Universal Accidental Back-Button / Tab-Close Guard for KPP Exam Pages
  if (IS_KPP) {
    var kppGuardActive = false;
    function isExamVisible() {
      var ex = document.getElementById("examScreen") || document.getElementById("testScreen") || document.querySelector(".exam-layout");
      if (!ex) return false;
      var cs = window.getComputedStyle(ex);
      return cs.display !== "none" && cs.visibility !== "hidden" && !ex.classList.contains("hidden");
    }
    setInterval(function () {
      var active = isExamVisible();
      if (active && !kppGuardActive) {
        kppGuardActive = true;
        try { history.pushState({ kppGuard: 1 }, ""); } catch (e) {}
      } else if (!active && kppGuardActive) {
        kppGuardActive = false;
      }
    }, 1000);
    window.addEventListener("popstate", function () {
      if (isExamVisible()) {
        var leave = confirm("Hold on! Your KPP test is still in progress. Pressing Back will lose unsaved answers.\n\nPress Cancel to stay in the test, or OK to leave.");
        if (!leave) {
          try { history.pushState({ kppGuard: 1 }, ""); } catch (e) {}
        } else {
          kppGuardActive = false;
          history.back();
        }
      }
    });
    window.addEventListener("beforeunload", function (e) {
      if (isExamVisible()) {
        e.preventDefault();
        e.returnValue = "Your test is still in progress. Are you sure you want to leave?";
        return e.returnValue;
      }
    });
  }

  var st = document.createElement("style");
  st.textContent = [
    ".kpp-v-pill{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:9px;border:1px solid #334155;background:#111c33;color:#e2e8f0;font-size:12px;font-weight:700;cursor:pointer;font-family:system-ui,sans-serif;}",
    ".kpp-v-pill:hover{border-color:#38bdf8;color:#fff;}",
    ".kpp-v-drawer-bg{position:fixed;inset:0;background:rgba(2,6,23,.72);z-index:99998;display:none;justify-content:flex-end;backdrop-filter:blur(4px);}",
    ".kpp-v-drawer-bg.open{display:flex;}",
    ".kpp-v-drawer{width:min(540px,96vw);height:100%;background:#0b1224;border-left:1px solid #24324d;display:flex;flex-direction:column;color:#e2e8f0;font-family:system-ui,sans-serif;}",
    ".kpp-v-head{padding:16px 18px;border-bottom:1px solid #1e293b;display:flex;justify-content:space-between;align-items:center;}",
    ".kpp-v-tabs{display:flex;gap:6px;flex-wrap:wrap;padding:12px 18px;border-bottom:1px solid #1e293b;}",
    ".kpp-v-tab{padding:6px 11px;border-radius:999px;border:1px solid #334155;background:#111c33;color:#94a3b8;font-size:12px;font-weight:700;cursor:pointer;}",
    ".kpp-v-tab.active{background:#0284c7;color:#fff;border-color:#38bdf8;}",
    ".kpp-v-body{flex:1;overflow-y:auto;padding:14px 18px;}",
    ".kpp-v-card{background:#111c33;border:1px solid #24324d;border-radius:10px;padding:12px;margin-bottom:10px;}",
    ".kpp-v-foot{padding:12px 18px;border-top:1px solid #1e293b;display:flex;gap:8px;flex-wrap:wrap;align-items:center;}",
    ".kpp-pad-overlay{position:fixed;inset:0;z-index:99997;display:none;pointer-events:auto;}",
    ".kpp-pad-overlay.open{display:block;}",
    ".kpp-pad-bar{position:fixed;top:12px;left:50%;transform:translateX(-50%);background:#0f172a;border:1px solid #38bdf8;border-radius:12px;padding:8px 12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;z-index:99999;box-shadow:0 10px 30px rgba(0,0,0,.5);}",
    ".kpp-pad-btn{padding:5px 10px;border-radius:7px;border:1px solid #334155;background:#1e293b;color:#e2e8f0;font-size:12px;font-weight:700;cursor:pointer;}",
    ".kpp-pad-btn.act{border-color:#38bdf8;background:#0369a1;color:#fff;}"
  ].join("");
  document.head.appendChild(st);

  function fmtDur(sec) {
    sec = Number(sec) || 0;
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + "m " + String(s).padStart(2, "0") + "s";
  }

  function buildVaultDrawer() {
    if (document.getElementById("kppVaultBg")) return;
    var bg = document.createElement("div");
    bg.id = "kppVaultBg";
    bg.className = "kpp-v-drawer-bg";
    bg.innerHTML = [
      '<div class="kpp-v-drawer">',
      '  <div class="kpp-v-head">',
      '    <div><div style="font-weight:800;font-size:15px;">🌟 Revision Vault &amp; Saved Score Analysis</div>',
      '    <div style="font-size:12px;color:#94a3b8;">Saved SKC/KPP Analyses, ★/★★/🔥 Tags &amp; Margin Notes</div></div>',
      '    <button class="kpp-v-pill" id="kppVaultClose">✕ Close</button>',
      '  </div>',
      '  <div class="kpp-v-tabs" id="kppVaultTabs">',
      '    <button class="kpp-v-tab active" data-f="history">📊 My Analyses</button>',
      '    <button class="kpp-v-tab" data-f="due">🔔 Due Today</button>',
      '    <button class="kpp-v-tab" data-f="star">★ &amp; ★★ Starred</button>',
      '    <button class="kpp-v-tab" data-f="tough">🔥 Tough / Wrong</button>',
      '    <button class="kpp-v-tab" data-f="notes">✏️ Notes</button>',
      '  </div>',
      '  <div class="kpp-v-body" id="kppVaultBody"></div>',
      '  <div class="kpp-v-foot">',
      '    <button class="kpp-v-pill" id="kppExportCheat" style="background:#4c1d95;border-color:#8b5cf6;">📄 Export ★★ Cheat-Sheet</button>',
      '    <button class="kpp-v-pill" id="kppBackupJson">☁️ Backup JSON</button>',
      '    <button class="kpp-v-pill" id="kppRestoreJson">📥 Restore JSON</button>',
      '    <input type="file" id="kppRestoreInput" accept=".json" style="display:none;"/>',
      '    <span style="margin-left:auto;font-size:11px;color:#64748b;">Auto-saved on device</span>',
      '  </div>',
      '</div>'
    ].join("");
    document.body.appendChild(bg);

    var activeFilter = "history";
    function renderVaultList() {
      var body = document.getElementById("kppVaultBody");
      if (activeFilter === "history") {
        var skcRes = getSkcResults();
        var kppHist = getHistory().filter(function (h) { return !/^SKC /i.test(h.test || ""); });
        var html = "";
        if (skcRes.length) {
          html += '<div style="font-size:11px;font-weight:800;color:#38bdf8;letter-spacing:0.06em;margin-bottom:8px;">SAVED SKC SCORE &amp; FULL ANALYSIS REPORTS</div>';
          html += skcRes.map(function (r) {
            var dt = r.ts ? new Date(r.ts).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
            var href = "skc_player.html?data=" + encodeURIComponent(r.file) + "&viewResult=" + encodeURIComponent(r.id);
            return '<div class="kpp-v-card">' +
              '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:4px;">' +
              '  <span style="color:#fff;font-weight:800;font-size:13px;">Ch ' + r.chapterNo + ': ' + r.chapterTitle + '</span>' +
              '  <span style="font-size:11px;color:#94a3b8;">' + dt + '</span>' +
              '</div>' +
              '<div style="font-size:12px;color:#cbd5e1;margin-bottom:6px;">' + (r.label || "Section") + '</div>' +
              '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">' +
              '  <span style="font-size:12px;"><b style="color:#38bdf8;">' + r.score + '/' + r.maxMarks + '</b> &bull; <span style="color:#4ade80;">✓' + r.correct + '</span> <span style="color:#f87171;">✕' + r.wrong + '</span> <span style="color:#fbbf24;">⏭' + r.skipped + '</span> &bull; ' + r.acc + '% &bull; ' + fmtDur(r.mainSec) + '</span>' +
              '  <a href="' + href + '" class="kpp-v-pill" style="text-decoration:none;background:#0284c7;border-color:#38bdf8;color:#fff;font-size:11px;padding:5px 10px;">📊 Open Analysis &rarr;</a>' +
              '</div>' +
            '</div>';
          }).join("");
        }
        if (kppHist.length) {
          html += '<div style="font-size:11px;font-weight:800;color:#a78bfa;letter-spacing:0.06em;margin:14px 0 8px;">RECENT KPP ATTEMPTS</div>';
          html += kppHist.slice(0, 25).map(function (h) {
            var dt = h.ts ? new Date(h.ts).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
            return '<div class="kpp-v-card">' +
              '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:4px;">' +
              '  <span style="color:#fff;font-weight:700;font-size:13px;">' + (h.test || h.page) + '</span>' +
              '  <span style="font-size:11px;color:#94a3b8;">' + dt + '</span>' +
              '</div>' +
              '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">' +
              '  <span style="font-size:12px;"><b style="color:#38bdf8;">' + h.score + '/' + h.maxMarks + '</b> &bull; ✓' + h.correct + ' ✕' + h.wrong + ' ⏭' + h.skipped + ' &bull; ' + h.accuracy + '%</span>' +
              (h.url ? '<a href="' + h.url + '" class="kpp-v-pill" style="text-decoration:none;font-size:11px;padding:4px 9px;">Open &rarr;</a>' : '') +
              '</div>' +
            '</div>';
          }).join("");
        }
        body.innerHTML = html || '<div style="text-align:center;color:#94a3b8;padding:36px 12px;font-size:13px;">No submitted tests saved yet. After submitting any SKC section or KPP, your full Score &amp; Analysis will stay saved right here forever!</div>';
        return;
      }

      var v = getVault();
      var now = Date.now();
      var entries = Object.keys(v).map(function (k) { return Object.assign({ _k: k }, v[k]); });
      var filtered = entries.filter(function (it) {
        var tags = it.tags || [];
        if (activeFilter === "due") return it.nextDue && it.nextDue <= now;
        if (activeFilter === "star") return tags.indexOf("imp") > -1 || tags.indexOf("master") > -1;
        if (activeFilter === "tough") return it.wrong || tags.indexOf("tough") > -1;
        if (activeFilter === "notes") return it.note && it.note.trim().length > 0;
        return tags.length > 0 || it.wrong || (it.note && it.note.trim().length > 0);
      });
      if (!filtered.length) {
        body.innerHTML = '<div style="text-align:center;color:#94a3b8;padding:36px 12px;font-size:13px;">No saved questions in this filter yet. Tag questions with ★, ★★, 🔥 or add margin notes while solving!</div>';
        return;
      }
      body.innerHTML = filtered.map(function (it) {
        var badges = [];
        if ((it.tags || []).indexOf("master") > -1) badges.push('<span style="color:#f59e0b;font-weight:700;">★★ Master</span>');
        if ((it.tags || []).indexOf("imp") > -1) badges.push('<span style="color:#a78bfa;font-weight:700;">★ Imp</span>');
        if ((it.tags || []).indexOf("tough") > -1) badges.push('<span style="color:#fb923c;font-weight:700;">🔥 Tough</span>');
        if (it.wrong) badges.push('<span style="color:#f87171;font-weight:700;">✕ Wrong</span>');
        var srBtn = (it.nextDue && it.nextDue <= now)
          ? '<button class="kpp-v-pill" data-rev="' + it._k + '" style="background:#14532d;border-color:#22c55e;font-size:11px;padding:4px 9px;">✓ Mark Revised</button>'
          : '';
        var openLink = it.url ? '<a href="' + it.url + '" class="kpp-v-pill" style="text-decoration:none;font-size:11px;padding:4px 9px;">Open →</a>' : '';
        return '<div class="kpp-v-card">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px;">' +
          '  <span style="color:#38bdf8;font-weight:700;font-size:12px;">' + (it.label || it._k) + '</span>' +
          '  <span style="font-size:11px;display:flex;gap:8px;">' + badges.join(" • ") + '</span>' +
          '</div>' +
          '<div style="font-size:13px;color:#e2e8f0;margin-bottom:6px;">' + (it.preview || "") + '</div>' +
          (it.note ? '<div style="font-size:12px;color:#fde68a;background:#1e1b0f;border:1px solid #78350f;padding:6px 8px;border-radius:7px;margin-bottom:8px;">✏️ ' + it.note + '</div>' : '') +
          '<div style="display:flex;gap:8px;justify-content:flex-end;">' + srBtn + openLink + '</div>' +
        '</div>';
      }).join("");

      body.querySelectorAll("[data-rev]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var k = btn.getAttribute("data-rev");
          var vv = getVault();
          if (vv[k]) {
            var stg = (vv[k].srStage || 1) + 1;
            var days = stg === 2 ? 7 : (stg === 3 ? 21 : 0);
            vv[k].srStage = stg;
            vv[k].nextDue = days ? (Date.now() + days * 86400000) : 0;
            saveVault(vv);
            renderVaultList();
            updateHubCounters();
          }
        });
      });
    }

    document.getElementById("kppVaultClose").addEventListener("click", function () { bg.classList.remove("open"); });
    bg.addEventListener("click", function (e) { if (e.target === bg) bg.classList.remove("open"); });
    document.getElementById("kppVaultTabs").querySelectorAll(".kpp-v-tab").forEach(function (t) {
      t.addEventListener("click", function () {
        document.getElementById("kppVaultTabs").querySelectorAll(".kpp-v-tab").forEach(function (x) { x.classList.remove("active"); });
        t.classList.add("active");
        activeFilter = t.getAttribute("data-f");
        renderVaultList();
      });
    });

    document.getElementById("kppExportCheat").addEventListener("click", function () {
      var v = getVault();
      var items = Object.keys(v).map(function (k) { return v[k]; }).filter(function (it) {
        var tg = it.tags || [];
        return tg.indexOf("master") > -1 || tg.indexOf("imp") > -1 || (it.note && it.note.trim());
      });
      var frame = document.getElementById("kppCheatFrame");
      if (frame) frame.remove();
      frame = document.createElement("iframe");
      frame.id = "kppCheatFrame";
      frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
      document.body.appendChild(frame);
      var rows = items.map(function (it, idx) {
        return '<div style="border-bottom:1px solid #cbd5e1;padding:10px 0;page-break-inside:avoid;">' +
          '<div style="font-weight:700;color:#0f172a;">' + (idx + 1) + '. ' + (it.label || "Saved Question") + '</div>' +
          '<div style="margin:4px 0;color:#1e293b;">' + (it.preview || "") + '</div>' +
          (it.solution ? '<div style="font-size:13px;color:#334155;"><b>Key Solution:</b> ' + it.solution + '</div>' : '') +
          (it.note ? '<div style="font-size:13px;color:#92400e;margin-top:4px;"><b>My Note:</b> ' + it.note + '</div>' : '') +
        '</div>';
      }).join("");
      var doc = frame.contentWindow.document;
      doc.open();
      doc.write('<!DOCTYPE html><html><head><title>Last-Day ★★ Revision Cheat-Sheet</title><style>body{font-family:system-ui,sans-serif;max-width:820px;margin:20px auto;padding:0 16px;color:#0f172a;}.frac{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;line-height:1.05;margin:0 2px;font-size:0.88em;}.frac .num{border-bottom:1px solid currentColor;padding:0 2px;}.frac .den{padding:0 2px;}</style></head><body>' +
        '<div style="border-bottom:2px solid #0f172a;padding-bottom:10px;margin-bottom:16px;">' +
        '<h2 style="margin:0;">Last-Day ★ &amp; ★★ Revision Cheat-Sheet</h2>' +
        '<div style="font-size:12px;color:#475569;margin-top:4px;">Prepared for ' + (getStudentName() || "NEET Aspirant") + ' • ' + items.length + ' High-Yield Items • by likhith</div>' +
        '</div>' + (rows || '<p>No ★ / ★★ items saved yet.</p>') + '</body></html>');
      doc.close();
      setTimeout(function () { frame.contentWindow.focus(); frame.contentWindow.print(); }, 250);
    });

    document.getElementById("kppBackupJson").addEventListener("click", function () {
      var data = { exportedAt: new Date().toISOString(), studentName: getStudentName(), vault: getVault(), skcResults: getSkcResults(), history: getHistory() };
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "neet_portal_backup_" + new Date().toISOString().slice(0, 10) + ".json";
      a.click();
    });

    document.getElementById("kppRestoreJson").addEventListener("click", function () {
      document.getElementById("kppRestoreInput").click();
    });
    document.getElementById("kppRestoreInput").addEventListener("change", function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      f.text().then(function (txt) {
        var d = JSON.parse(txt);
        if (d) {
          if (d.vault) saveVault(Object.assign({}, getVault(), d.vault));
          if (Array.isArray(d.skcResults)) localStorage.setItem(SKC_RES_KEY, JSON.stringify(d.skcResults));
          if (Array.isArray(d.history)) saveHistory(d.history);
          if (d.studentName) localStorage.setItem(NAME_KEY, d.studentName);
          renderVaultList();
          updateHubCounters();
          alert("Backup restored successfully!");
        }
      }).catch(function () { alert("Invalid backup JSON file."); });
    });

    window.openKppVault = function (tab) {
      activeFilter = tab || "history";
      document.getElementById("kppVaultTabs").querySelectorAll(".kpp-v-tab").forEach(function (x) {
        x.classList.toggle("active", x.getAttribute("data-f") === activeFilter);
      });
      renderVaultList();
      bg.classList.add("open");
    };
  }

  function updateHubCounters() {
    var v = getVault();
    var now = Date.now();
    var total = 0, due = 0;
    Object.keys(v).forEach(function (k) {
      var it = v[k];
      if ((it.tags && it.tags.length) || it.wrong || (it.note && it.note.trim())) total++;
      if (it.nextDue && it.nextDue <= now) due++;
    });
    var histCnt = getSkcResults().length + getHistory().filter(function (h) { return !/^SKC /i.test(h.test || ""); }).length;
    var hb = document.getElementById("kppHubHistBtn");
    var vb = document.getElementById("kppHubVaultBtn");
    var db = document.getElementById("kppHubDueBtn");
    if (hb) hb.textContent = "📊 Analysis (" + histCnt + ")";
    if (vb) vb.textContent = "🌟 Vault (" + total + ")";
    if (db) db.textContent = "🔔 Due (" + due + ")";
  }

  window.toggleRoughPad = function () {
    var ov = document.getElementById("kppPadOverlay");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "kppPadOverlay";
      ov.className = "kpp-pad-overlay";
      ov.innerHTML = '<canvas id="kppPadCanvas" style="width:100%;height:100%;background:rgba(2,6,23,0.45);touch-action:none;"></canvas>' +
        '<div class="kpp-pad-bar">' +
        '<button class="kpp-pad-btn act" data-c="#38bdf8">Cyan</button>' +
        '<button class="kpp-pad-btn" data-c="#fbbf24">Yellow</button>' +
        '<button class="kpp-pad-btn" data-c="#4ade80">Green</button>' +
        '<button class="kpp-pad-btn" data-c="#f87171">Red</button>' +
        '<button class="kpp-pad-btn" data-c="eraser">Eraser</button>' +
        '<button class="kpp-pad-btn" id="kppPadUndo">Undo</button>' +
        '<button class="kpp-pad-btn" id="kppPadClear">Clear</button>' +
        '<button class="kpp-pad-btn" id="kppPadClose" style="background:#991b1b;border-color:#ef4444;">✕ Close Pad</button>' +
        '</div>';
      document.body.appendChild(ov);

      var canvas = document.getElementById("kppPadCanvas");
      var ctx = canvas.getContext("2d");
      var drawing = false, color = "#38bdf8", strokes = [], curStroke = null;
      function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        redraw();
      }
      function redraw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        strokes.forEach(function (s) {
          ctx.save();
          ctx.lineCap = "round"; ctx.lineJoin = "round";
          ctx.lineWidth = s.c === "eraser" ? 22 : 3;
          ctx.globalCompositeOperation = s.c === "eraser" ? "destination-out" : "source-over";
          ctx.strokeStyle = s.c === "eraser" ? "#000" : s.c;
          ctx.beginPath();
          s.pts.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
          ctx.stroke();
          ctx.restore();
        });
      }
      window.addEventListener("resize", resize);
      resize();

      function pt(e) { return [e.clientX, e.clientY]; }
      canvas.addEventListener("pointerdown", function (e) {
        drawing = true; curStroke = { c: color, pts: [pt(e)] }; strokes.push(curStroke);
      });
      canvas.addEventListener("pointermove", function (e) {
        if (!drawing || !curStroke) return;
        curStroke.pts.push(pt(e));
        redraw();
      });
      window.addEventListener("pointerup", function () { drawing = false; curStroke = null; });

      ov.querySelectorAll("[data-c]").forEach(function (b) {
        b.addEventListener("click", function () {
          ov.querySelectorAll("[data-c]").forEach(function (x) { x.classList.remove("act"); });
          b.classList.add("act");
          color = b.getAttribute("data-c");
        });
      });
      document.getElementById("kppPadUndo").addEventListener("click", function () { strokes.pop(); redraw(); });
      document.getElementById("kppPadClear").addEventListener("click", function () { strokes = []; redraw(); });
      document.getElementById("kppPadClose").addEventListener("click", function () { ov.classList.remove("open"); });
    }
    ov.classList.toggle("open");
  };

  document.addEventListener("DOMContentLoaded", function () {
    buildVaultDrawer();
    if (IS_HUB) {
      var bar = document.getElementById("skcVaultSlot") || document.querySelector("header .actions, header .nav-actions, .topbar-right, .top-actions, header");
      if (bar && !document.getElementById("kppHubVaultBtn")) {
        var wrap = document.createElement("div");
        wrap.style.cssText = "display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap;margin-left:8px;";
        wrap.innerHTML = '<button class="kpp-v-pill" id="kppHubHistBtn" style="border-color:#38bdf8;color:#7dd3fc;">📊 Analysis (0)</button>' +
                         '<button class="kpp-v-pill" id="kppHubVaultBtn">🌟 Vault (0)</button>' +
                         '<button class="kpp-v-pill" id="kppHubDueBtn">🔔 Due (0)</button>';
        bar.appendChild(wrap);
        document.getElementById("kppHubHistBtn").addEventListener("click", function () { window.openKppVault("history"); });
        document.getElementById("kppHubVaultBtn").addEventListener("click", function () { window.openKppVault("star"); });
        document.getElementById("kppHubDueBtn").addEventListener("click", function () { window.openKppVault("due"); });
        updateHubCounters();
      }
    }
  });
})();
