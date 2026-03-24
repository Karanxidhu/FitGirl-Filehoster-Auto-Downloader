const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const statusEl = document.getElementById("status");
const counterEl = document.getElementById("counter");
const progressWrap = document.getElementById("progressWrap");
const progressBar = document.getElementById("progressBar");

const PHASE_LABELS = {
  idle: "Ready",
  clicking: "Clicking download…",
  waitingPopup: "Waiting for popup tab…",
  closingPopup: "Closing popup tab…",
  clickingAgain: "Clicking download again…",
  waitingDownload: "Waiting for download to start…",
  done: "✅ All tabs processed!",
};

// ─── Refresh UI ──────────────────────────────────────────────────────────────
function updateUI(s) {
  statusEl.textContent = PHASE_LABELS[s.phase] || s.phase;
  statusEl.className = "status" + (s.running ? " active" : s.phase === "done" ? " done" : "");

  startBtn.disabled = s.running;
  pauseBtn.disabled = !s.running;

  if (s.totalTabs > 0) {
    progressWrap.style.display = "block";
    const pct = Math.round((s.currentIndex / s.totalTabs) * 100);
    progressBar.style.width = pct + "%";
    counterEl.textContent = `Tab ${Math.min(s.currentIndex + 1, s.totalTabs)} of ${s.totalTabs}`;
  } else {
    progressWrap.style.display = "none";
    counterEl.textContent = "";
  }
}

// ─── Poll status ─────────────────────────────────────────────────────────────
function pollStatus() {
  chrome.runtime.sendMessage({ type: "GET_STATUS" }, (response) => {
    if (response) updateUI(response);
  });
}

// Initial fetch
pollStatus();

// Listen for live updates from background
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "STATUS_UPDATE") {
    updateUI(msg.state);
  }
});

// Poll every second as backup
setInterval(pollStatus, 1000);

// ─── Button handlers ─────────────────────────────────────────────────────────
startBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "START" }, () => {
    pollStatus();
  });
});

pauseBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "PAUSE" }, () => {
    pollStatus();
  });
});
