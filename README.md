# FitGirl Filehoster Auto-Downloader

A Chrome/Edge browser extension that automates the tedious process of downloading multi-part files from file hosting sites like "fucking fast filehoster" (often used on game repack sites like FitGirl).

This extension automates clicking the download button, instantly closing the popup/ad tabs that appear on the first click, clicking the real download button again, waiting for the download to start, and then automatically moving to the next tab to repeat the process.

## Features

- **Popup Blocking built-in:** Instantly detects and closes the popup/ad tab that filehosters open on the first click.
- **Auto-Cycle Tabs:** Automatically moves to the next tab once the current download starts.
- **Smart Starting Point:** Starts processing from your currently active tab, ignoring any tabs to the left.
- **Pause & Resume:** Stop checking at any point and resume right where you left off.
- **Robust Detection:** Uses multiple CSS selectors and partial text matching to reliably find the "DOWNLOAD" button.

## How to Install (Developer Mode)

1. Download or clone this repository to a folder on your computer.
2. Open Google Chrome or Microsoft Edge.
3. Type `chrome://extensions/` (or `edge://extensions/`) in your address bar and hit Enter.
4. Turn on **Developer mode** (a toggle switch, usually in the top right corner).
5. Click **Load unpacked**.
6. Select the folder where you saved this extension's code.

## Usage Guide (FitGirl / Fucking Fast Filehoster)

1. Go to the FitGirl repack page.
2. Find the "fucking fast filehoster" section.
3. Hold `Ctrl` (or `Cmd` on Mac) and click on **all** the 500MB part links to open them in new tabs.
4. Click on the **first open tab** of those filehoster links so it is your active tab.
5. Click the Extension icon in your browser toolbar.
6. Click **▶ Start**.

The extension will now:
- Click the download button (which usually triggers a popup ad).
- Instantly close the popup ad tab.
- Click the download button again (which starts the actual file download).
- Wait for the browser to register the download starting.
- Automatically switch to the next tab and repeat until all tabs are processed.
