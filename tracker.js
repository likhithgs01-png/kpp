/* BishwasMedDiaries KPP Portal — Hardened Shared Private Tracker (v2) */
(function () {
  "use strict";

  const TRACKER_URL = "https://script.google.com/macros/s/AKfycbx8lTf0J_3DD-tXzHqw8C6qd2HCKhh6vRmQUd3gPd-7Nw6ts4NZB9gT9dsnhyVqsue0/exec";
  const NAME_KEY = "bmd_student_name_v1";
  const DEV_KEY = "bmd_device_id_v1";
  const DONE_KEY = "bmd_kpp_done_v1";

  function isValidEndpoint(u) {
    return typeof u === "string" && /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u);
  }

  // Cryptographically strong random ID (fallback to Math.random only if unavailable)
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

  function cleanName(raw) {
    return String(raw || "")
      .replace(/[\x00-\x1F\x7F<>]/g, "")
      .trim()
      .slice(0, 60);
  }

  function getSavedName() {
    return cleanName(localStorage.getItem(NAME_KEY) || "");
  }

  function saveName(name) {
    const clean = cleanName(name);
    if (clean.length >= 2) localStorage.setItem(NAME_KEY, clean);
    return clean;
  }

  function getDeviceType() {
    const ua = navigator.userAgent || "";
    if (/Mobi|Android|iPhone/i.test(ua)) return "Phone";
    if (/iPad|Tablet/i.test(ua)) return "Tablet";
    return "Laptop/PC";
  }

  function getScreenSize() {
    return (window.screen ? window.screen.width + "x" + window.screen.height : "");
  }

  function sendTrack(payload) {
    if (!isValidEndpoint(TRACKER_URL)) return;
    const body = JSON.stringify(Object.assign({
      name: getSavedName() || "Anonymous",
      deviceId: getDeviceId(),
      deviceType: getDeviceType(),
      screen: getScreenSize()
    }, payload));

    try {
      fetch(TRACKER_URL, {
        method: "POST",
        mode: "no-cors",
        keepalive: true,
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: body
      }).catch(function () {});
    } catch (e) {
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon(TRACKER_URL, new Blob([body], { type: "text/plain;charset=utf-8" }));
        }
      } catch (ignore) {}
    }
  }

  function injectStyles() {
    if (document.getElementById("bmd-tracker-css")) return;
    const st = document.createElement("style");
    st.id = "bmd-tracker-css";
    st.textContent = `
      .bmd-name-overlay {
        position: fixed; inset: 0; z-index: 9999;
        background: rgba(2, 6, 23, 0.86);
        backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
        display: flex; align-items: center; justify-content: center; padding: 16px;
      }
      .bmd-name-card {
        width: 100%; max-width: 410px; border-radius: 20px; padding: 26px 24px;
        background: linear-gradient(145deg, rgba(13,20,38,0.98), rgba(23,21,59,0.98));
        border: 1px solid rgba(56,189,248,0.45);
        box-shadow: 0 28px 65px rgba(0,0,0,0.75);
        color: #f8fafc; font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      }
      .bmd-name-kicker {
        display: inline-block; font-size: 11px; font-weight: 800; letter-spacing: 0.05em;
        text-transform: uppercase; padding: 3px 10px; border-radius: 999px;
        background: rgba(56,189,248,0.16); color: #7dd3fc; border: 1px solid rgba(56,189,248,0.38);
        margin-bottom: 10px;
      }
      .bmd-name-card h2 { font-size: 20px; font-weight: 900; margin-bottom: 6px; color: #fff; }
      .bmd-name-card p { font-size: 13px; color: #94a3b8; margin-bottom: 16px; line-height: 1.5; }
      .bmd-name-input {
        width: 100%; padding: 12px 14px; border-radius: 11px; font-size: 15px; font-weight: 600;
        background: #060b16; color: #fff; border: 1.5px solid rgba(56,189,248,0.45); outline: none;
        margin-bottom: 8px;
      }
      .bmd-name-input:focus { border-color: #38bdf8; box-shadow: 0 0 0 3px rgba(56,189,248,0.22); }
      .bmd-name-err { font-size: 12px; color: #fca5a5; min-height: 18px; margin-bottom: 10px; font-weight: 600; }
      .bmd-name-btn {
        width: 100%; padding: 12px 16px; border: none; border-radius: 11px; cursor: pointer;
        background: linear-gradient(135deg, #0284c7, #4f46e5, #9333ea);
        color: #fff; font-size: 14.5px; font-weight: 800;
        box-shadow: 0 8px 22px rgba(79,70,229,0.4);
      }
      .bmd-kpp-name-box {
        grid-column: 1 / -1;
        background: rgba(30, 41, 59, 0.92);
        border: 1.5px solid rgba(56, 189, 248, 0.45);
        border-radius: 10px;
        padding: 14px 16px;
      }
      .bmd-kpp-name-box label {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        font-size: 13px; font-weight: 700; color: #7dd3fc; margin-bottom: 8px;
      }
      .bmd-kpp-name-box input {
        width: 100%; background: #0b1120; color: #f8fafc;
        border: 1.5px solid #334155; border-radius: 8px; padding: 10px 12px;
        font-size: 15px; font-weight: 600; outline: none;
      }
      .bmd-kpp-name-box input:focus { border-color: #38bdf8; box-shadow: 0 0 0 3px rgba(56,189,248,0.18); }
      .bmd-kpp-name-box.err-shake {
        border-color: #ef4444;
        animation: bmdShake 0.32s ease;
      }
      .bmd-kpp-name-box.err-shake input { border-color: #ef4444; }
      .bmd-kpp-err-txt { color: #fca5a5; font-size: 12px; font-weight: 600; margin-top: 6px; display: none; }
      .bmd-sync-pill {
        display: inline-flex; align-items: center; gap: 5px;
        font-size: 11.5px; font-weight: 700; padding: 3px 10px; border-radius: 999px;
        background: rgba(34,197,94,0.14); color: #86efac; border: 1px solid rgba(34,197,94,0.38);
        margin-left: 8px; vertical-align: middle;
      }
      @keyframes bmdShake {
        0%, 100% { transform: translateX(0); }
        25% { transform: translateX(-6px); }
        75% { transform: translateX(6px); }
      }
    `;
    document.head.appendChild(st);
  }

  // XSS-safe modal: static skeleton + .value / .textContent only
  function showIndexNameModal(allowCancel, onDone) {
    injectStyles();
    const old = document.getElementById("bmd-name-overlay");
    if (old) old.remove();

    const cur = getSavedName();
    const wrap = document.createElement("div");
    wrap.id = "bmd-name-overlay";
    wrap.className = "bmd-name-overlay";
    wrap.innerHTML = `
      <div class="bmd-name-card">
        <span class="bmd-name-kicker">BishwasMedDiaries • NEET 2027</span>
        <h2 id="bmd-modal-h2"></h2>
        <p id="bmd-modal-p"></p>
        <input type="text" id="bmd-modal-name-inp" class="bmd-name-input" placeholder="e.g. Rahul Sharma" autocomplete="name" maxlength="60">
        <div class="bmd-name-err" id="bmd-modal-err"></div>
        <button type="button" class="bmd-name-btn" id="bmd-modal-save">Continue to KPP Portal →</button>
      </div>
    `;
    document.body.appendChild(wrap);

    document.getElementById("bmd-modal-h2").textContent = cur ? "Update Your Name" : "Enter Your Name";
    document.getElementById("bmd-modal-p").textContent = cur
      ? "Change your display name saved on this device."
      : "Enter your real name once to unlock the KPP CBT Portal. Saved automatically on your device.";

    const inp = document.getElementById("bmd-modal-name-inp");
    inp.value = cur;
    const err = document.getElementById("bmd-modal-err");

    if (allowCancel) {
      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.id = "bmd-modal-cancel";
      cancelBtn.textContent = "Cancel";
      cancelBtn.style.cssText = "width:100%;margin-top:8px;padding:9px;border-radius:9px;border:1px solid rgba(148,163,184,0.28);background:transparent;color:#94a3b8;font-weight:700;cursor:pointer;";
      cancelBtn.onclick = function () { wrap.remove(); };
      wrap.querySelector(".bmd-name-card").appendChild(cancelBtn);
    }

    setTimeout(function () { inp.focus(); inp.select(); }, 50);

    function submit() {
      const val = cleanName(inp.value);
      if (val.length < 2) {
        err.textContent = "Please enter at least 2 characters.";
        inp.focus();
        return;
      }
      saveName(val);
      wrap.remove();
      if (onDone) onDone(val);
    }

    document.getElementById("bmd-modal-save").onclick = submit;
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") submit(); });
  }

  // ==================== MODE A: INDEX PAGE ====================
  function initIndexTracker() {
    const actions = document.querySelector(".top-actions");
    let chip = null;
    if (actions) {
      chip = document.createElement("button");
      chip.type = "button";
      chip.className = "glass-chip-btn";
      chip.id = "bmd-user-chip";
      chip.title = "Click to edit your name";
      chip.onclick = function () {
        showIndexNameModal(true, function (newName) {
          chip.textContent = "👤 " + newName;
        });
      };
      actions.insertBefore(chip, actions.firstChild);
    }

    function onReady(name) {
      if (chip) chip.textContent = "👤 " + name;
      if (!sessionStorage.getItem("bmd_visit_index_logged")) {
        sessionStorage.setItem("bmd_visit_index_logged", "1");
        sendTrack({ type: "visit", name: name, page: "index.html" });
      }
    }

    const saved = getSavedName();
    if (!saved) {
      if (chip) chip.textContent = "👤 Set Name";
      showIndexNameModal(false, onReady);
    } else {
      onReady(saved);
    }
  }

  // ==================== MODE B: KPP TEST PAGE ====================
  function initKppTracker() {
    injectStyles();

    const kppLabel = (document.title || "KPP Test").replace(/\s*\|\s*NTA CBT Mode.*$/i, "").trim();
    const kppNumMatch = kppLabel.match(/KPP\s*0*(\d+)/i) || location.pathname.match(/kpp\s*0*(\d+)/i);
    const kppNo = kppNumMatch ? parseInt(kppNumMatch[1], 10) : null;

    const cfgGrid = document.querySelector("#start-screen .config-grid");
    let nameInp = null;
    let nameBox = null;
    let errTxt = null;

    if (cfgGrid && !document.getElementById("bmd-kpp-name")) {
      nameBox = document.createElement("div");
      nameBox.className = "bmd-kpp-name-box";
      nameBox.innerHTML = `
        <label for="bmd-kpp-name">
          <span>👤 Your Name (Required to Start)</span>
          <span style="font-size:11px; color:#94a3b8; font-weight:500;">Saved automatically on this device</span>
        </label>
        <input type="text" id="bmd-kpp-name" placeholder="Enter your full name (e.g. Rahul Sharma)..." autocomplete="name" maxlength="60">
        <div class="bmd-kpp-err-txt" id="bmd-kpp-name-err">Please enter your name (at least 2 letters) before starting the test.</div>
      `;
      cfgGrid.insertBefore(nameBox, cfgGrid.firstChild);
      nameInp = document.getElementById("bmd-kpp-name");
      // Set value via DOM property (XSS-safe)
      nameInp.value = getSavedName();
      errTxt = document.getElementById("bmd-kpp-name-err");

      nameInp.addEventListener("input", function () {
        const v = cleanName(nameInp.value);
        if (v.length >= 2) {
          saveName(v);
          nameBox.classList.remove("err-shake");
          errTxt.style.display = "none";
        }
      });
    }

    const openKey = "bmd_open_" + kppLabel;
    if (getSavedName() && !sessionStorage.getItem(openKey)) {
      sessionStorage.setItem(openKey, "1");
      sendTrack({ type: "kpp_open", kpp: kppLabel, page: kppLabel });
    }

    let submittedThisRun = false;

    if (typeof window.startTest === "function") {
      const origStart = window.startTest;
      window.startTest = function (resume) {
        const entered = cleanName(nameInp ? nameInp.value : getSavedName());
        if (entered.length < 2) {
          if (nameBox && errTxt && nameInp) {
            errTxt.style.display = "block";
            nameBox.classList.remove("err-shake");
            void nameBox.offsetWidth;
            nameBox.classList.add("err-shake");
            nameBox.scrollIntoView({ behavior: "smooth", block: "center" });
            nameInp.focus();
          } else {
            alert("Please enter your name before starting.");
          }
          return;
        }
        saveName(entered);
        submittedThisRun = false;

        let maxMarks = "";
        try {
          if (typeof QUESTIONS !== "undefined" && Array.isArray(QUESTIONS)) {
            maxMarks = QUESTIONS.length * 4;
          }
        } catch (e) {}

        sendTrack({
          type: "kpp_start",
          name: entered,
          kpp: kppLabel,
          maxMarks: maxMarks,
          mode: resume ? "Resume" : "Fresh"
        });

        return origStart.apply(this, arguments);
      };
    }

    if (typeof window.retakeTest === "function") {
      const origRetake = window.retakeTest;
      window.retakeTest = function () {
        submittedThisRun = false;
        return origRetake.apply(this, arguments);
      };
    }

    if (typeof window.finalizeTest === "function") {
      const origFinalize = window.finalizeTest;
      window.finalizeTest = function () {
        const ret = origFinalize.apply(this, arguments);
        if (submittedThisRun) return ret;
        submittedThisRun = true;

        try {
          let score = 0, maxMarks = 0, correct = 0, wrong = 0, skipped = 0, accuracy = 0, percentage = 0;
          let timeTaken = "00:00";

          if (Array.isArray(window._evals) && window._evals.length > 0) {
            const evals = window._evals;
            maxMarks = evals.length * 4;
            let sumSec = 0;
            evals.forEach(function (e) {
              score += Number(e.marks) || 0;
              sumSec += Number(e.t) || 0;
              if (!e.attempted) skipped++;
              else if (e.ok) correct++;
              else wrong++;
            });
            const att = correct + wrong;
            accuracy = att > 0 ? Math.round((correct / att) * 100) : 0;
            percentage = maxMarks > 0 ? Math.round((score / maxMarks) * 100) : 0;
            const mm = String(Math.floor(sumSec / 60)).padStart(2, "0");
            const ss = String(sumSec % 60).padStart(2, "0");
            timeTaken = mm + ":" + ss;
          }

          const scVals = document.querySelectorAll("#score-grid .score-card .sc-val");
          if (scVals.length >= 4 && /^\d{1,3}:\d{2}$/.test(scVals[3].textContent.trim())) {
            timeTaken = scVals[3].textContent.trim();
          }

          if (kppNo) {
            try {
              const doneArr = JSON.parse(localStorage.getItem(DONE_KEY) || "[]");
              if (!doneArr.includes(kppNo)) {
                doneArr.push(kppNo);
                localStorage.setItem(DONE_KEY, JSON.stringify(doneArr));
              }
            } catch (ignore) {}
          }

          sendTrack({
            type: "kpp_submit",
            name: getSavedName() || cleanName(nameInp ? nameInp.value : "") || "Anonymous",
            kpp: kppLabel,
            score: score,
            maxMarks: maxMarks,
            percentage: percentage,
            accuracy: accuracy,
            correct: correct,
            wrong: wrong,
            skipped: skipped,
            timeTaken: timeTaken
          });

          const resH1 = document.querySelector("#result-screen .res-header h1");
          if (resH1 && !document.getElementById("bmd-sync-pill") && isValidEndpoint(TRACKER_URL)) {
            const sp = document.createElement("span");
            sp.id = "bmd-sync-pill";
            sp.className = "bmd-sync-pill";
            sp.textContent = "✓ Result Recorded";
            resH1.appendChild(sp);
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