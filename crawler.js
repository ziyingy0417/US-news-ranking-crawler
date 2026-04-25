// ================================================================
// U.S. News Graduate Rankings Crawler — Browser Console Version
// ================================================================
// Usage:
//   1. Open a U.S. News ranking page in Chrome
//      e.g. https://www.usnews.com/best-graduate-schools/top-science-schools/physics-rankings
//   2. Log in if required
//   3. F12 → Console tab → paste this entire script → Enter
//   4. "Load More" clicks run automatically; CSV downloads when done
//   5. Navigate to the next subject page and repeat
// ================================================================

(async () => {
  console.clear();
  console.log("US News Rankings Crawler started");

  // ── Detect subject from URL ───────────────────────────
  const subjectFromURL = () => {
    const path = location.pathname;
    const m = path.match(/\/([a-z\-]+)-rankings/);
    if (m) return m[1].replace(/-/g, "_");
    return "rankings";
  };
  const SUBJECT = subjectFromURL();
  console.log(`Subject: ${SUBJECT}`);

  let forceStop = false;

  // ── UI overlay ─────────────────────────────────────────
  const ui = document.createElement("div");
  ui.style.cssText = `
    position:fixed; bottom:20px; left:20px; padding:20px;
    background:rgba(0,0,0,0.85); color:#fff;
    border:2px solid #fff; border-radius:15px;
    z-index:999999; font-family:sans-serif;
    box-shadow:0 10px 15px rgba(0,0,0,0.5);
    min-width:300px;
  `;

  const statusDisplay = document.createElement("div");
  statusDisplay.style.cssText = "margin-bottom:12px; font-weight:bold; font-size:15px; line-height:1.6;";
  statusDisplay.innerText = "Preparing...";

  const stopBtn = document.createElement("button");
  stopBtn.innerText = "Stop & Save";
  stopBtn.style.cssText = `
    padding:10px 18px; background:#0078D4; color:#fff;
    border:none; border-radius:8px; cursor:pointer;
    font-weight:bold; font-size:14px; width:100%;
  `;
  stopBtn.onclick = () => {
    forceStop = true;
    stopBtn.innerText = "Saving...";
    stopBtn.style.background = "#d83b01";
  };

  ui.appendChild(statusDisplay);
  ui.appendChild(stopBtn);
  document.body.appendChild(ui);

  const updateStatus = (msg) => { statusDisplay.innerText = msg; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const jitter = (base, range) => base + Math.floor(Math.random() * range);
  const getScrollRoot = () => document.scrollingElement || document.documentElement || document.body;
  const getScrollMetrics = () => {
    const root = getScrollRoot();
    return {
      top: root.scrollTop || window.pageYOffset || 0,
      height: Math.max(root.scrollHeight || 0, document.body.scrollHeight || 0),
      viewport: window.innerHeight || document.documentElement.clientHeight || 0,
    };
  };
  const scrollPageTo = async (top, pauseBase = 700, pauseRange = 250) => {
    window.scrollTo(0, Math.max(0, top));
    await sleep(jitter(pauseBase, pauseRange));
    dismissModals();
  };

  // ── Dismiss modals / popups ────────────────────────────
  const dismissModals = () => {
    // Press Escape
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));

    const closeSelectors = [
      '[aria-label*="close" i]',
      '[aria-label*="Close" i]',
      'button.bx-close',
      'button[id^="bx-close"]',
      '[id^="bx-close"]',
      '[role="dialog"] button',
    ];
    const closeTexts = ["close", "no thanks", "maybe later", "dismiss", "not now"];

    for (const sel of closeSelectors) {
      try {
        const el = document.querySelector(sel);
        if (el && el.offsetParent !== null) { el.click(); return true; }
      } catch {}
    }

    // Text-based button search
    for (const btn of document.querySelectorAll("button")) {
      const t = (btn.textContent || "").trim().toLowerCase();
      if (closeTexts.some((ct) => t.includes(ct)) && btn.offsetParent !== null) {
        btn.click();
        return true;
      }
    }
    return false;
  };

  // ── Find Load More button ──────────────────────────────
  const findLoadMoreBtn = () => {
    // 1) By data-testid / aria-label
    for (const sel of [
      "[data-testid*='load-more']",
      "[data-test*='load-more']",
      "button[aria-label*='load more' i]",
    ]) {
      const el = document.querySelector(sel);
      if (el && el.offsetParent !== null) return el;
    }
    // 2) By button text
    for (const btn of document.querySelectorAll("button")) {
      const t = (btn.textContent || "").trim().toLowerCase();
      if ((t.includes("load more") || t.includes("show more")) && btn.offsetParent !== null) {
        return btn;
      }
    }
    return null;
  };

  // ── Count loaded ranking cards ─────────────────────────
  const countCards = () => {
    const selectors = [
      '.item-list__ListItemStyled-sc-18yjqdy-1',
      'div[class*="Card__Container"]',
      'li',
      'article',
    ];
    for (const sel of selectors) {
      let n = 0;
      for (const el of document.querySelectorAll(sel)) {
        const text = (el.innerText || "").replace(/\u00a0/g, " ").trim();
        if (!text || text.length < 20) continue;
        if (!/VIEW SCHOOL PROFILE|PEER ASSESSMENT SCORE/i.test(text)) continue;
        if (!/^#?\s*\d+/m.test(text)) continue;
        n++;
      }
      if (n > 0) return n;
    }
    return 0;
  };

  const clickButton = async (btn) => {
    try {
      btn.scrollIntoView({ block: "center" });
      await sleep(jitter(300, 200));
      btn.click();
    } catch {
      try { btn.dispatchEvent(new MouseEvent("click", { bubbles: true })); } catch {}
    }
  };

  const waitForGrowth = async (beforeCount, maxChecks = 16) => {
    let afterCount = beforeCount;
    let bestHeight = getScrollMetrics().height;

    for (let w = 0; w < maxChecks; w++) {
      await sleep(500);
      dismissModals();
      afterCount = countCards();
      const { height } = getScrollMetrics();
      if (afterCount > beforeCount) break;
      if (height > bestHeight + 50) {
        bestHeight = height;
        break;
      }
      bestHeight = Math.max(bestHeight, height);
    }

    return afterCount;
  };

  const probeForMoreContent = async (reason, maxAttempts = 8) => {
    const beforeCount = countCards();
    let bestCount = beforeCount;
    let bestHeight = getScrollMetrics().height;
    let stableChecks = 0;

    updateStatus(`Checking for more schools...\nLoaded: ${beforeCount}`);

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (forceStop) break;

      const { height, viewport } = getScrollMetrics();
      const nearBottom = Math.max(0, height - Math.max(240, Math.floor(viewport * 0.3)));
      await scrollPageTo(nearBottom, 850, 250);
      await scrollPageTo(getScrollMetrics().height, 1100, 450);

      const btn = findLoadMoreBtn();
      const afterCount = countCards();
      const afterHeight = getScrollMetrics().height;

      console.log(`[probe ${attempt}] ${reason} | button=${!!btn} | cards=${afterCount} | height=${afterHeight}`);

      if (btn && !btn.disabled) {
        return { foundMore: true, count: afterCount, via: "button" };
      }

      if (afterCount > bestCount || afterHeight > bestHeight + 50) {
        return { foundMore: true, count: Math.max(afterCount, bestCount), via: "scroll" };
      }

      if (afterCount === bestCount && Math.abs(afterHeight - bestHeight) < 50) {
        stableChecks++;
      } else {
        stableChecks = 0;
      }

      bestCount = Math.max(bestCount, afterCount);
      bestHeight = Math.max(bestHeight, afterHeight);

      if (stableChecks >= 2) break;
    }

    return { foundMore: false, count: bestCount, via: "none" };
  };

  // ── Phase 1: Click Load More repeatedly ────────────────
  updateStatus("Clicking Load More...");
  let clickCount = 0;
  let noGrowth = 0;
  const MAX_NO_GROWTH = 5;

  for (let round = 1; round <= 300; round++) {
    if (forceStop) break;

    dismissModals();
    const btn = findLoadMoreBtn();
    if (!btn) {
      const probe = await probeForMoreContent("button missing");
      if (probe.foundMore) {
        console.log(`[${round}] More content surfaced via ${probe.via} after button-missing check`);
        noGrowth = 0;
        continue;
      }
      console.log(`[${round}] Load More button not found after bottom probe — done loading`);
      break;
    }
    if (btn.disabled) {
      const probe = await probeForMoreContent("button disabled");
      if (probe.foundMore) {
        console.log(`[${round}] More content surfaced via ${probe.via} after disabled-button check`);
        noGrowth = 0;
        continue;
      }
      console.log(`[${round}] Button disabled after bottom probe — done loading`);
      break;
    }

    const before = countCards();

    // Try clicking (normal → dispatchEvent fallback)
    await clickButton(btn);
    clickCount++;

    // Wait for card count to increase (up to 8s)
    const after = await waitForGrowth(before);

    if (after > before) {
      noGrowth = 0;
    } else {
      noGrowth++;
      console.log(`[${round}] No new cards (${noGrowth}/${MAX_NO_GROWTH})`);
      if (noGrowth >= MAX_NO_GROWTH) {
        const probe = await probeForMoreContent("no growth");
        if (probe.foundMore) {
          console.log(`[${round}] More content surfaced via ${probe.via} after no-growth check`);
          noGrowth = 0;
          continue;
        }
        console.log("Consecutive no-growth limit reached — stopping");
        break;
      }
    }

    updateStatus(`Load More clicks: ${clickCount}\nSchools loaded: ${after}`);
    console.log(`[${round}] Clicks: ${clickCount} | Cards: ${after}`);

    // Human-like pause
    if (round % 15 === 0) {
      updateStatus(`Pausing briefly... (${after} loaded)`);
      await sleep(jitter(5000, 3000));
    } else {
      await sleep(jitter(1200, 800));
    }
  }

  console.log(`Load More done: ${clickCount} total clicks`);

  // ── Phase 2: Extract data ─────────────────────────────
  updateStatus("Extracting data...");

  const LOCATION_RE = /^[A-Za-z][A-Za-z .'\-]+,\s*(?:[A-Z]{2}|District of Columbia)$/;
  const RANK_RE = /^#?\s*(\d+)\s*(?:\(?\s*(?:tie|tied)\s*\)?)?$/i;
  const SCORE_RE = /peer assessment score[^:]*?[:：]?\s*([0-9]+(?:\.[0-9]+)?|N\/?A)/i;
  const PHOTO_RE = /^View all \d+ photos$/i;
  const ACTION_RE = /^(?:add to compare|compare|share|view school profile|save(?: to my schools)?|load more|show more|sign in|log in)$/i;
  const SCORE_ONLY_RE = /^(?:[0-9]+(?:\.[0-9]+)?|N\/?A)$/i;

  const normalizeText = (s) => (s || "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  const normalizeLocation = (s) => normalizeText(s).replace(/\s+,/g, ",");

  const isSchoolNameCandidate = (value) => {
    const t = normalizeText(value);
    if (!t || t.length < 3 || t.length > 140) return false;
    if (PHOTO_RE.test(t)) return false;
    if (ACTION_RE.test(t)) return false;
    if (RANK_RE.test(t) || /^#?\s*\d+/.test(t)) return false;
    if (/peer assessment/i.test(t)) return false;
    if (SCORE_ONLY_RE.test(t)) return false;
    if (LOCATION_RE.test(normalizeLocation(t))) return false;
    return true;
  };

  const extractLocation = (candidates, schoolName) => {
    for (const candidate of candidates) {
      const t = normalizeLocation(candidate).replace(/^photos/i, "").trim();
      if (!t) continue;
      if (schoolName && t.startsWith(schoolName)) continue;
      if (LOCATION_RE.test(t)) return t;
    }

    if (!schoolName) return "";

    for (const candidate of candidates) {
      let t = normalizeLocation(candidate);
      if (!t) continue;
      t = t.replace(/^photos/i, "").trim();
      if (!t.startsWith(schoolName)) continue;

      const stripped = normalizeLocation(t.slice(schoolName.length));
      if (LOCATION_RE.test(stripped)) return stripped;
    }

    return "";
  };

  const seen = new Map();

  const cardSelectors = [
    '.item-list__ListItemStyled-sc-18yjqdy-1',
    'div[class*="Card__Container"]',
    'li',
    'article',
  ];

  const extractVisibleCards = () => {
    for (const sel of cardSelectors) {
      let selectorMatched = false;

      for (const el of document.querySelectorAll(sel)) {
        const text = (el.innerText || "").replace(/\u00a0/g, " ").trim();
        if (!text || text.length < 20) continue;
        if (!/VIEW SCHOOL PROFILE|PEER ASSESSMENT SCORE/i.test(text)) continue;
        if (!/^#?\s*\d+/m.test(text)) continue;

        selectorMatched = true;

        // Dedup key
        const key = text.replace(/\s/g, "").substring(0, 80);
        if (seen.has(key)) continue;

        const lines = text.split(/\n+/).map(normalizeText).filter(Boolean);

        // ── Rank ──
        let rank = "";
        let rankNum = Infinity;
        // Try DOM elements first
        for (const n of el.querySelectorAll('[data-testid*="rank"],[class*="rank"],strong,span')) {
          const t = (n.textContent || "").replace(/\s+/g, " ").trim();
          const m = t.match(RANK_RE);
          if (m) { rank = t; rankNum = parseInt(m[1], 10); break; }
        }
        // Text fallback
        if (!rank) {
          for (const line of lines.slice(0, 6)) {
            const m = line.match(RANK_RE);
            if (m) { rank = line; rankNum = parseInt(m[1], 10); break; }
          }
        }
        if (!rank) {
          const m = text.match(/^#?\s*(\d+)\s*(?:\(?\s*(?:tie|tied)\s*\)?)?/im);
          if (m) { rank = m[0].trim(); rankNum = parseInt(m[1], 10); }
        }
        if (!rank) continue;

        // ── School Name ──
        let schoolName = "";
        for (const line of lines) {
          if (!isSchoolNameCandidate(line)) continue;
          schoolName = line;
          break;
        }

        if (!schoolName) {
          for (const n of el.querySelectorAll("h1,h2,h3,h4,h5,a,strong")) {
            const t = normalizeText(n.textContent || "");
            if (!isSchoolNameCandidate(t)) continue;
            schoolName = t;
            break;
          }
        }

        if (!schoolName) {
          for (const line of lines) {
            if (!isSchoolNameCandidate(line)) continue;
            schoolName = line;
            break;
          }
        }
        if (!schoolName) continue;

        // ── Location ──
        let location = extractLocation(lines, schoolName);
        if (!location) {
          const domCandidates = [...el.querySelectorAll("p,span,div")].map((n) => n.textContent || "");
          location = extractLocation(domCandidates, schoolName);
        }

        // ── Peer Assessment Score ──
        let score = "";
        const sm = text.match(SCORE_RE);
        if (sm) score = sm[1];

        // ── Tie ──
        const tie = /\b(tie|tied)\b/i.test(rank + " " + text);

        seen.set(key, { rank, rankNum, schoolName, location, score, tie });
      }

      if (selectorMatched && seen.size > 0) break;
    }
  };

  const sweepPageForCards = async () => {
    updateStatus("Sweeping page for lazy-loaded cards...");
    let lastSeenSize = -1;
    let stablePasses = 0;

    for (let pass = 1; pass <= 3; pass++) {
      if (forceStop) break;
      let reachedBottom = false;

      await scrollPageTo(0, 700, 150);
      extractVisibleCards();

      for (let step = 1; step <= 250; step++) {
        if (forceStop) break;

        dismissModals();
        extractVisibleCards();

        const btn = findLoadMoreBtn();
        if (btn && !btn.disabled) {
          const before = countCards();
          await clickButton(btn);
          await waitForGrowth(before, 12);
          extractVisibleCards();
        }

        const { top, height, viewport } = getScrollMetrics();
        const maxTop = Math.max(0, height - viewport);
        if (top >= maxTop - 10) {
          reachedBottom = true;
          break;
        }

        const nextTop = Math.min(maxTop, top + Math.max(500, Math.floor(viewport * 0.85)));
        if (nextTop === top) break;
        await scrollPageTo(nextTop, 650, 200);
      }

      extractVisibleCards();
      console.log(`[sweep ${pass}] collected ${seen.size} schools`);

      if (!forceStop && reachedBottom) {
        const probe = await probeForMoreContent(`after sweep ${pass}`, 3);
        if (!probe.foundMore) {
          console.log(`[sweep ${pass}] No more content after bottom confirmation — saving`);
          break;
        }
        console.log(`[sweep ${pass}] More content appeared via ${probe.via} — continuing`);
      }

      if (seen.size === lastSeenSize) {
        stablePasses++;
      } else {
        stablePasses = 0;
      }

      lastSeenSize = seen.size;
      if (stablePasses >= 1) break;
    }

    await scrollPageTo(0, 500, 150);
  };

  await sweepPageForCards();

  // Sort by rank number, then school name
  const data = [...seen.values()].sort((a, b) => {
    if (a.rankNum !== b.rankNum) return a.rankNum - b.rankNum;
    return a.schoolName.localeCompare(b.schoolName);
  });

  console.log(`Extraction done: ${data.length} schools`);
  updateStatus(`Extracted: ${data.length} schools\nSaving...`);

  if (data.length === 0) {
    alert("No data found! Make sure this is a ranking page.");
    ui.remove();
    return;
  }

  // ── Phase 3: Download CSV ──────────────────────────────
  // UTF-8 BOM + header
  let csv = "\uFEFF";
  csv += "subject,rank,school_name,location,peer_assessment_score,tie_flag\n";

  for (const row of data) {
    const esc = (s) => `"${(s || "").replace(/"/g, '""')}"`;
    csv += [
      esc(SUBJECT),
      esc(row.rank),
      esc(row.schoolName),
      esc(row.location),
      esc(row.score),
      row.tie ? "TRUE" : "FALSE",
    ].join(",") + "\n";
  }

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `usnews_${SUBJECT}_${data.length}schools.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();

  // ── Done ───────────────────────────────────────────────
  updateStatus(`Done! ${data.length} schools saved\nFile: usnews_${SUBJECT}_${data.length}schools.csv`);
  stopBtn.innerText = "Close";
  stopBtn.style.background = "#107c10";
  stopBtn.onclick = () => ui.remove();

  console.log(`Done! ${data.length} schools → usnews_${SUBJECT}_${data.length}schools.csv`);
})();
