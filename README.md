# Endless_Frontier_Ressources_Tracker

## ⬇️ Herunterladen und starten

**[Tracker als ZIP herunterladen](https://github.com/MartinJosefReschreiter/Endless_Frontier_Ressources_Tracker/releases/latest/download/Endless-Frontier-Tracker.zip)**

1. ZIP herunterladen und entpacken.
2. Im entpackten Ordner auf `index.html` doppelklicken. Der Tracker öffnet sich in deinem Standard-Browser.

Ohne Download geht es auch direkt im Browser: **[Tracker online öffnen](https://martinjosefreschreiter.github.io/Endless_Frontier_Ressources_Tracker/)**

Deine Einträge bleiben nur in deinem Browser gespeichert. Screenshots lesen geht außerhalb von claude.ai nur mit einem eigenen Anthropic-API-Schlüssel (Einstellungen), sonst trägst du die Werte von Hand ein.

A 25-language companion tracker for Endless Frontier 2: log resources, track waves and medals from screenshots (charts, 24h forecast), practice relic forging, follow event guides, and simulate battles with a built-in attack calculator. Owners/VIPs sync via artifact storage; guests save locally.
This is a single-page companion app for the mobile game Endless Frontier 2, built as a published artifact. It is available in 25 languages (German is the source language and the only legally binding one for the terms). Everything is open to all users. The login only decides where data is stored: the owner and VIPs save to the artifact's storage, so their data follows them across devices, while guests save locally in the browser.

**Resource tracker**
- Log resources (diamonds, coins, dungeon materials and so on) by uploading game screenshots, which are read automatically, or by entering them by hand.
- A collapsed manual-entry panel lets you add runs and resources without screenshots.
- History charts show how each resource develops over time.

**Wave Tracker**
- Upload screenshots of the rebirth record list and the castle-siege dialog. The tracker extracts each run's wave, time, diamond bonus and angel bonus, plus medals and the medal bonus percentage.
- It calculates per-run waves, duration, waves per minute (WPM), medals and medals per wave.
- Runs that deviate strongly from the median (wave, waves cleared, duration or WPM) are flagged and excluded from the averages.
- A medal efficiency factor on a 0–10 scale rates how well medals are being earned.
- Charts cover max wave, WPM, medals, medals per wave, the medal factor (daily average from 00:00 UTC), total medals and total waves. Flagged runs and outliers are smoothed in the charts using the mean of the surrounding regular runs, so dips don't distort the picture.
- Ranking screenshots (Total Medals, Total Waves, Max Wave) set a reference point. The newest upload replaces the old one. Earlier runs are calculated backwards from it and later runs are added, so the curve always ends on the real in-game value.
- A 24-hour overview shows medals and waves for the last 24 hours, since 00:00 UTC and as a daily average. It has a per-day bar chart, a switch between the last 30 days and all time, and a forecast of the expected total by the end of the UTC day.
- Medals per run follow the game's exact formula: base medals = ROUND(c × S^p), where S is the wave rounded down to tens, then multiplied by (1 + medal bonus %). The curve was seeded from measured data points and refines itself with every new castle-siege screenshot or manual entry (up to wave 100,000).

**Relic Forge trainer**
- A practice tool for relic forging with level images that load in the background.
- The fix for brief number flashes means numbers no longer appear in place of the images while they load.

**Attack calculator (battle simulator)**
- A full embedded calculator in 25 languages that simulates fights from your team setups.
- It recognises line-ups from screenshots and from video recordings, including the "Infinite Ranking" (PvP) mode, and predicts win chances.
- A video calibration compares predictions with real results over time, and a window explains what the calibration changed. A known weakness is that the simulator tends to overrate your own side in lost fights.

**Event guides and other pages**
- Bingo cards, a shopping plan, fossil data and other event guides, with your marks and entries saved.
- An information page and settings, including account and role handling (owner, VIP, guest).

**Maintenance and legal**
- Every change gets a changelog entry in German and English with a version number, and the current version is 6.52.1.
- After each update there is a short update lock screen for guests and VIPs, while the owner can preview the result.
- Terms (AGB), privacy policy and imprint are fully translated into all 25 languages, worded the same in each, and were updated to the state of 04.12.2026.
