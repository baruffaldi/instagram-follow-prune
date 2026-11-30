# Instagram Follow Prune

🇬🇧 English · [🇮🇹 Italiano](README.it.md)

A script you paste into your browser console to help you tidy up the profiles you follow on Instagram:

1. **cancel all the follow requests you sent that were never accepted, in a single click**;
2. **see, with photo, name and username, the people you follow who don't follow you back**, so you can choose whom to unfollow just by clicking on cards;
3. **keep aside the profiles Instagram can't find anymore** (deleted, renamed, or that blocked you) in a dedicated section, and look them up again later.

It works starting from Instagram's official data export (a `.zip` file in JSON format): no password needed, nothing to install, and no server involved.

> ⚠️ **Warnings**
>
> - Independent project, **not affiliated with or endorsed by Instagram / Meta**.
> - Automating actions on your account may conflict with Instagram's Terms of Use and may lead to temporary restrictions or, in the worst case, account blocks. **Use it at your own risk.**
> - The script uses internal, undocumented Instagram endpoints that can change at any time (see [Maintenance](#maintenance)).

---

## Table of contents

- [Features](#features)
- [Requirements](#requirements)
- [1. Requesting the data export](#1-requesting-the-data-export)
- [2. Using the script](#2-using-the-script)
- [How it works (and why it is slow on purpose)](#how-it-works-and-why-it-is-slow-on-purpose)
- [Privacy and security](#privacy-and-security)
- [Known limitations](#known-limitations)
- [Troubleshooting](#troubleshooting)
- [Maintenance](#maintenance)
- [Contributing](#contributing)
- [License](#license)

---

## Features

- 📁 **Reads Instagram's export `.zip` directly** (drag and drop or pick the file): it extracts following, followers, pending requests and close friends, and works out on its own who doesn't follow you back. No data to copy by hand.
- 🧹 **Cancels all pending follow requests** with a single button.
- 🖼️ **Cards with photo, name and @username** (clickable to open the profile) for each person you follow who doesn't follow you back, with the date since you've been following them.
- ✅ **Quick selection**: click the cards you want to remove, or use "Select the whole page" and deselect only the ones to keep. Search, sorting (oldest first, most recent first, A → Z) and a filter to hide close friends.
- 🔎 **"Users not found" section**: profiles Instagram can't find (no ID, or no name/photo data) are moved out of the other lists into their own tab, without causing errors and without any action being sent to them. A button looks them up again and, if they're back, sends each one back to the list it came from.
- 🛡️ **Cautious removal**: one person at a time, with a state check before acting, random pauses and an automatic stop on errors.
- 💾 **Resume where you left off**: selections, removals already done, the "not found" list and the last loaded export are kept in the browser.

## Requirements

- A **recent desktop browser** (up-to-date Chrome, Edge or Firefox). `DecompressionStream` support is needed to read the zip.
- Be **logged in to instagram.com** in the browser where you paste the script.
- The **Instagram data export in JSON format** (see below).

## 1. Requesting the data export

1. From Instagram go to **Accounts Center → Your information and permissions → Export your information** (menu names may change over time).
2. Create a new export for your profile.
3. Among the information to include, select at least **Followers and following** (that's enough: the export will be lighter and faster to generate).
4. As the format choose **JSON** (not HTML).
5. When Instagram tells you it's ready, download the `.zip`.

The script looks for these files inside the zip (in the `connections/followers_and_following/` folder):

| File | Content |
|---|---|
| `following.json` | people you follow |
| `followers_1.json` (and following ones) | people who follow you |
| `pending_follow_requests.json` | requests you sent that haven't been accepted yet |
| `close_friends.json` | close friends (optional, only used to flag them) |

## 2. Using the script

> ℹ️ The script's interface is currently in Italian. The on-screen labels are quoted below with their English meaning.

1. Open **https://www.instagram.com** on your computer, already logged in.
2. Open the developer tools console (`F12`, **Console** tab).
3. Open [ig-follow-prune.js](ig-follow-prune.js), copy **all** of its content and paste it into the console. If the browser asks, first type `allow pasting` and press enter. Then press enter.
4. A grey pill appears at the bottom right. **Click on any profile** (even your own): the script needs to see a real request from the site to copy its session parameters. As soon as it's ready, the panel opens by itself.
5. **Load the export `.zip`**: drag it into the dashed area or click the area to choose it. You'll see the summary (following, followers, pending, don't follow you back, close friends); then press **Continua** (Continue).

The panel has three tabs, each showing how many profiles it contains:

| Tab | Label on screen | Content |
|---|---|---|
| 1 | **1 · Richieste pendenti** (Pending requests) | follow requests you sent that were never accepted |
| 2 | **2 · Non ti seguono** (Don't follow you back) | people you follow who don't follow you back |
| 3 | **3 · Utenti non trovati** (Users not found) | profiles Instagram couldn't find, kept aside |

### Tab 1 — Pending requests

Press **"Annulla tutte le N richieste pendenti"** (Cancel all N pending requests), confirm and leave the tab open. The estimated time is shown in the confirmation (tens of minutes for a few hundred requests).

### Tab 2 — Don't follow you back

1. Cards load in pages of 40; names and photos show up in about 10 seconds.
2. Click the cards of the people you want to remove: they turn red with the **DA TOGLIERE** (to be removed) label. To go faster you can use "Seleziona tutta la pagina" (Select the whole page) and then click only the people you want to **keep**.
3. When you're done press **"Smetti di seguire i N selezionati"** (Unfollow the N selected) and confirm.

The **"▾ Riduci"** (Minimize) button hides the panel so you can browse Instagram while the work continues; the **"⏹ Stop"** button interrupts the removal after the action in progress.

> 💡 **Tip:** proceed in batches (for example 100-150 people per day) and stop at the first warning from Instagram, instead of emptying everything at once. For the first test, use a single person.

### Tab 3 — Users not found

Whenever Instagram can't find a profile, it is moved here automatically, out of tab 1 or tab 2. This happens both while previews are loading and during a removal, and in both cases **no action is sent** to that profile.

Each row shows the @username (a link to the profile), the name if known, where the profile came from (**"richiesta pendente"**, pending request, or **"non ti segue"**, doesn't follow you back) and, for the latter, since when you've been following it.

The **"🔄 Cerca di nuovo tutti"** (Search again all) button looks each profile up again, one at a time and with the usual pauses (about 3 minutes for 30 profiles). The ones that are available again go back to the list they came from, with their photo; the others stay here. You can run it as often as you like, and **"⏹ Stop"** interrupts it.

## How it works (and why it is slow on purpose)

The script doesn't know your password. To act on your account it **reuses the parameters of the requests your own browser is already making** (this is why you need to click on a profile at startup) and sends them with the same headers as the site.

For each person to be removed it performs, in this order:

1. **looks up the ID** of that person (as when you open their profile);
2. **reads the current state** (if you already don't follow them anymore, or the request is no longer pending, it skips without doing anything; if the state can't be read, it touches nothing);
3. **performs the action** and checks from Instagram's response that it went through;
4. moves on to the next person.

If at step 1 or 2 Instagram can't find the person (no ID, or no data for name/photo), **nothing is done to them**: they're moved to tab 3 and the script continues with the next one.

Pauses and safeguards:

| What | Behavior |
|---|---|
| Removal actions | 9-15 seconds between one and the next |
| Long pause | every 6-12 removals, a random 30-90 seconds (can be interrupted with Stop) |
| Previews (photos/names) | faster pace, about 5 requests/second for ~10 seconds per page; adjustable with the `FAST` constant at the top of the code |
| Errors | automatic stop after 2 failed removals in a row, or after 3 errors in the previews |
| Profiles not found | not counted as errors; during a removal the script stops after 3 in a row (it may be an Instagram problem rather than real missing profiles); in the previews, if 6 or more profiles of a single group are all "not found" at once, they are not moved and the script stops with a message |
| Rate limit (HTTP 429) | all requests stay on hold for 90 seconds |
| Bursts | every request goes through a single point that enforces the minimum pause, even in case of error |

## Privacy and security

- The `.zip` is **read only in your browser**: it isn't uploaded anywhere. The script reads only the zip index and the few JSON files it needs.
- The only network requests are to `instagram.com`, the same ones the site would make.
- Only the following is saved in instagram.com's `localStorage`: the processed list (usernames, names, dates), the selections, the removals already done and the list of users not found. To delete them: `localStorage.removeItem('igc_data_v1'); localStorage.removeItem('igc_v2');` from the console.
- **Don't paste into the console scripts whose code you can't read.** This is a single readable file: review it before using it.
- If you share a HAR file / network recording to report a problem, **delete it or export it in sanitized form**: it contains session tokens.

## Known limitations

- Works only on **desktop**, on instagram.com, and only if the browser supports zip decompression.
- The **tab must be kept open** while removal is in progress.
- A profile can be flagged as **"not found" by mistake** if Instagram gives an anomalous or temporary response. That's what "Cerca di nuovo tutti" in tab 3 is for.
- When removal ends the page refreshes and the log of the last run is no longer visible.
- The project was verified on real data and responses from an export and with a simulated browser/Instagram; live behavior may vary over time.
- The script's interface is currently in Italian.

## Troubleshooting

| Problem | What to do |
|---|---|
| The pill stays grey | Click on a profile or browse Instagram a bit; the script needs to intercept a request from the site. If you reloaded the page after pasting the script, paste it again. |
| "Nello zip non trovo following.json…" (I can't find following.json in the zip…) | The export isn't in **JSON** format or doesn't include "Followers and following". Request it again. |
| "Questo browser non sa decomprimere gli zip" (This browser can't decompress zips) | Update Chrome/Edge/Firefox. |
| `HTTP 4xx` errors / "2 errori di fila: mi fermo" (2 errors in a row: I'm stopping) | Instagram has limited the action or the internal identifiers have changed. Wait a few hours; if it persists see [Maintenance](#maintenance). |
| "3 profili non trovati di fila…" (3 profiles not found in a row…) / "troppi profili non trovati in un colpo" (too many profiles not found at once) | Probably Instagram changed something, rather than that many profiles really being gone. The ones already moved are in tab 3: wait a bit and press "Cerca di nuovo tutti". If they all stay "not found", see [Maintenance](#maintenance). |
| "Instagram chiede di rallentare" (Instagram asks to slow down) | Automatic 90-second pause: let it run. Consider raising the `FAST` values if it concerns the previews. |
| Photos don't load | Loading is suspended after 3 errors; reload the panel page (switch tab and come back) after a few minutes. |

## Maintenance

The script relies on three internal Instagram calls. The first two are in plain sight in the code:

| Purpose | Request | Identifier in the code |
|---|---|---|
| From username to user ID | `POST /ajax/bulk-route-definitions/` | route `/<username>/` |
| Photo, name and follow state | GraphQL `PolarisUserHoverCardContentV2Query` | `doc_id` `28949219061332276` |
| Unfollow / cancel a request | GraphQL `usePolarisUnfollowMutation` | `doc_id` `27789106940691111` |

The `doc_id` values change when Instagram updates the site. If calls start failing (404, GraphQL errors), to update them:

1. Open the developer tools → **Network** tab, with **Preserve log** on and the **Fetch/XHR** filter.
2. Perform the action by hand (unfollow one person; hover over a profile for the preview card).
3. Look for the requests to `/api/graphql` and read `fb_api_req_friendly_name` and `doc_id` in the body.
4. Replace the values in the code and check that the responses still contain the fields read by the parsers (`parseRoute`, `parseHover`, `parseUnfollow`).

## Contributing

Issues and pull requests are welcome, in particular for:

- updating the identifiers when they change;
- supporting exports in other languages or formats;
- improving the interface.

If you report a problem, **don't attach HAR files or non-anonymized personal data**.

## License

Distributed under the [MIT](https://opensource.org/licenses/MIT) license (add a `LICENSE` file to the repository). The software is provided "as is", without any warranty.
