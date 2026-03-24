// Content script — injected into every page.
// Listens for commands from the background script to click the download button.

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "CLICK_DOWNLOAD") {
    const btn =
      document.querySelector('button.gay-button') ||
      document.querySelector('button.link-button.gay-button') ||
      Array.from(document.querySelectorAll('button')).find(b =>
        b.textContent.trim().toUpperCase() === 'DOWNLOAD'
      );

    if (btn) {
      btn.click();
      sendResponse({ clicked: true });
    } else {
      sendResponse({ clicked: false });
    }
  }
  return true;
});
