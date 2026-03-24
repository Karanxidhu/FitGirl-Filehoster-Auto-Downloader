// ─── State ───────────────────────────────────────────────────────────────────
let state = {
  running: false,
  tabIds: [],
  currentIndex: 0,
  phase: "idle",   // idle | clicking | waitingPopup | closingPopup | clickingAgain | waitingDownload | done
  originalTabId: null,
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function getPublicState() {
  return {
    running: state.running,
    phase: state.phase,
    currentIndex: state.currentIndex,
    totalTabs: state.tabIds.length,
  };
}

function broadcastStatus() {
  chrome.runtime.sendMessage({ type: "STATUS_UPDATE", state: getPublicState() }).catch(() => {});
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ─── Click the download button via executeScript ─────────────────────────────
async function clickDownloadOnTab(tabId) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        // Try multiple selectors
        const btn =
          document.querySelector('button.gay-button') ||
          document.querySelector('.gay-button') ||
          document.querySelector('button.link-button') ||
          Array.from(document.querySelectorAll('button')).find(b =>
            b.textContent.trim().toUpperCase().includes('DOWNLOAD')
          ) ||
          Array.from(document.querySelectorAll('a')).find(a =>
            a.textContent.trim().toUpperCase().includes('DOWNLOAD')
          );
        if (btn) {
          btn.click();
          return { clicked: true, text: btn.textContent.trim() };
        }
        return { clicked: false };
      },
    });
    const result = results?.[0]?.result;
    console.log("[AutoDL] Click result on tab", tabId, result);
    return result?.clicked || false;
  } catch (e) {
    console.error("[AutoDL] executeScript failed on tab", tabId, e.message);
    return false;
  }
}

// ─── Main: process current tab ───────────────────────────────────────────────
async function processCurrentTab() {
  if (!state.running) return;

  // All tabs done?
  if (state.currentIndex >= state.tabIds.length) {
    state.phase = "done";
    state.running = false;
    broadcastStatus();
    console.log("[AutoDL] All tabs processed!");
    return;
  }

  const tabId = state.tabIds[state.currentIndex];
  console.log("[AutoDL] Processing tab", tabId, "index", state.currentIndex);

  // Check tab still exists
  try {
    await chrome.tabs.get(tabId);
  } catch {
    console.log("[AutoDL] Tab", tabId, "no longer exists, skipping");
    state.currentIndex++;
    return processCurrentTab();
  }

  // Activate the tab
  await chrome.tabs.update(tabId, { active: true });
  state.originalTabId = tabId;

  // ── PHASE 1: First click (opens a popup/ad tab) ──
  // Set up the new-tab listener BEFORE clicking so we never miss the popup
  state.phase = "clicking";
  broadcastStatus();

  const popupPromise = waitForNewTab(4000);

  await delay(300);
  const clicked = await clickDownloadOnTab(tabId);

  if (!clicked) {
    console.log("[AutoDL] No download button found on tab", tabId, "— skipping");
    state.currentIndex++;
    return processCurrentTab();
  }

  // ── PHASE 2: Wait for popup tab & close it ──
  state.phase = "waitingPopup";
  broadcastStatus();
  console.log("[AutoDL] Waiting for popup tab...");

  const popupTabId = await popupPromise;

  if (popupTabId) {
    state.phase = "closingPopup";
    broadcastStatus();
    console.log("[AutoDL] Popup tab detected:", popupTabId, "— closing it instantly");
    try {
      await chrome.tabs.remove(popupTabId);
    } catch {
      console.log("[AutoDL] Popup tab already closed");
    }
    await delay(150);
  } else {
    console.log("[AutoDL] No popup tab appeared, continuing...");
  }

  if (!state.running) return;

  // Re-activate the original tab
  try {
    await chrome.tabs.update(tabId, { active: true });
  } catch {
    console.log("[AutoDL] Original tab gone, skipping");
    state.currentIndex++;
    return processCurrentTab();
  }

  // ── PHASE 3: Second click (starts the actual download) ──
  state.phase = "clickingAgain";
  broadcastStatus();
  console.log("[AutoDL] Clicking download again...");

  await delay(400);
  await clickDownloadOnTab(tabId);

  // ── PHASE 4: Wait for download to begin ──
  state.phase = "waitingDownload";
  broadcastStatus();
  console.log("[AutoDL] Waiting for download to start...");

  const downloadStarted = await waitForDownload(8000);
  console.log("[AutoDL] Download started:", downloadStarted);

  if (!state.running) return;

  // ── Move to next tab ──
  state.currentIndex++;
  console.log("[AutoDL] Moving to next tab, index:", state.currentIndex);
  await delay(500);
  return processCurrentTab();
}

// ─── Wait for a new tab to be created ────────────────────────────────────────
function waitForNewTab(timeoutMs) {
  return new Promise(resolve => {
    let resolved = false;

    const listener = (tab) => {
      if (resolved) return;
      resolved = true;
      chrome.tabs.onCreated.removeListener(listener);
      clearTimeout(timer);
      resolve(tab.id);
    };

    chrome.tabs.onCreated.addListener(listener);

    const timer = setTimeout(() => {
      if (resolved) return;
      resolved = true;
      chrome.tabs.onCreated.removeListener(listener);
      resolve(null);
    }, timeoutMs);
  });
}

// ─── Wait for a download to start ───────────────────────────────────────────
function waitForDownload(timeoutMs) {
  return new Promise(resolve => {
    let resolved = false;

    const listener = (downloadItem) => {
      if (resolved) return;
      resolved = true;
      chrome.downloads.onCreated.removeListener(listener);
      clearTimeout(timer);
      resolve(true);
    };

    chrome.downloads.onCreated.addListener(listener);

    const timer = setTimeout(() => {
      if (resolved) return;
      resolved = true;
      chrome.downloads.onCreated.removeListener(listener);
      resolve(false);
    }, timeoutMs);
  });
}

// ─── Message handler (from popup) ────────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "START") {
    sendResponse({ ok: true });
    // Use setTimeout to run async work after sendResponse
    setTimeout(() => handleStart(), 0);
  } else if (msg.type === "PAUSE") {
    state.running = false;
    state.phase = "idle";
    broadcastStatus();
    sendResponse({ ok: true });
  } else if (msg.type === "GET_STATUS") {
    sendResponse(getPublicState());
  }
  return false;
});

// ─── Start handler ───────────────────────────────────────────────────────────
async function handleStart() {
  if (state.running) return;

  // If paused mid-run with tabs remaining, resume
  if (state.tabIds.length > 0 && state.currentIndex < state.tabIds.length) {
    console.log("[AutoDL] Resuming from tab index", state.currentIndex);
    state.running = true;
    state.phase = "clicking";
    broadcastStatus();
    processCurrentTab();
    return;
  }

  // Fresh start: gather all tabs in the current window, sorted by index
  const tabs = await chrome.tabs.query({ currentWindow: true });
  console.log("[AutoDL] Found tabs:", tabs.length);

  // Find the currently active tab
  const activeTab = tabs.find(t => t.active);
  const activeIndex = activeTab ? activeTab.index : 0;
  console.log("[AutoDL] Active tab index:", activeIndex);

  // Filter eligible tabs and only keep tabs from the active tab onwards
  const eligibleTabs = tabs
    .sort((a, b) => a.index - b.index)
    .filter(t => {
      if (t.index < activeIndex) return false;  // skip tabs before current
      if (!t.url) return false;
      if (t.url.startsWith("chrome://")) return false;
      if (t.url.startsWith("chrome-extension://")) return false;
      if (t.url.startsWith("about:")) return false;
      if (t.url.startsWith("edge://")) return false;
      return true;
    });

  state.tabIds = eligibleTabs.map(t => t.id);
  console.log("[AutoDL] Eligible tabs (from current onwards):", state.tabIds.length);

  if (state.tabIds.length === 0) {
    state.phase = "done";
    broadcastStatus();
    return;
  }

  state.currentIndex = 0;
  state.running = true;
  state.phase = "clicking";
  broadcastStatus();
  processCurrentTab();
}

console.log("[AutoDL] Service worker loaded");
