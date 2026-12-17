# Changelog

## 0.14.32 — 2026-12-17

### Month end
- **Closing balances reconcile by the bank's date.** A charge deferred with *Counts in* (say to the 1st of next month) is still on TD's statement for the month it was made, so the reconciliation now places it there, and the Visa agrees with TD. Under each account it says how many rows count in a later month, and their total. Spending, Budget and the forecast still go by *Counts in*. The same goes for rows moved by an early *Closed on* date.

## 0.14.31 — 2026-12-17

### Weekly check-in
- **No balance ticks in the weekly read.** Reading the TD folder brings in the new transactions and pending charges with one button; each account's balance is still shown, but nothing is recorded and there is nothing to tick. Closing balances are recorded in Month end, step 4, as before (all ticked for you there). The weekly "Record closing balances for" month choice is gone with it.

## 0.14.30 — 2026-12-03

### Weekly check-in
- **Pending card charges are in "Need a look".** A charge still pending at TD that the rules couldn't file (e.g. a new merchant) showed in Transactions as Uncategorized but never in the File transactions step, or its count. It now does, marked *Pending*. Filing it works as in Transactions: it counts at once and is carried onto the posted row when it arrives.

## 0.14.29 — 2026-12-02

### Transactions
- **The running column can add up every row.** Its heading is now a choice: *Budget spend so far* (as before) or *Every row so far* — all rows shown, reimbursable ones included, charges adding and refunds taking off. Filter to a card and a month and tick off its bill item by item; the top row's figure matches Money out less Money in.

## 0.14.28 — 2026-12-02

### Transactions
- **Tag filter: "No tag"**, for rows with no tag at all.
- **"Spend" is now "Budget spend"**, to say it counts only what the Budget tab counts (no reimbursables, transfers or card payments). **Money out** adds up every row shown, reimbursable ones included — e.g. all of a card's charges for the month.

## 0.14.27 — 2026-12-02

### Month end
- **Adjustments to the travel transfer.** For money in a month-end balance that isn't that month's — e.g. a reimbursement sent too high on the last day and returned after month end — *Add an adjustment* in the Travel transfer step takes it off (or adds it), with a note saying why. The next month's transfer reverses it automatically, so each month's recorded transfer is its own savings.

## 0.14.26 — 2026-12-02

### Month end
- **Only advances paid from the funding account (Seniors chequing) or a main card (the Aeroplan Visa) are reimbursed.** An advance paid straight from any other account — e.g. moving costs out of Capital — is already paid and owed to nobody: Reimbursements lists it under that account as "not reimbursed", and Settle up, the CSV and the travel transfer's late-reimbursement line leave it out. A card is reimbursed only if it is marked as a main card in Accounts.

## 0.14.25 — 2026-12-02

### Month end
- **Reimbursements are grouped by the account the money goes back to**, then by who owes it. Advances on any family account, the Aeroplan Visa included, go back to the funding account (Seniors chequing), which pays the Visa in full; own accounts keep theirs. Each bucket shows what each account paid, e.g. "$40.00 paid from Seniors chequing + $7.18 paid from TD Aeroplan Visa". Buckets ticked as checked before this change need ticking again.

## 0.14.24 — 2026-11-30

### Month end
- **A reimbursement counts in the month of the charges it pays back.** When a month's *Reimbursed on* date (Mark reimbursed) falls after the month's last day — a weekend, a slow transfer — the money isn't in the month-end balance yet. The travel transfer now adds it, as *Reimbursed after month end*, and the next month's takes it off again, as *Last month's reimbursement*, since by then it is in that month's balance. Each month's transfer is then its own savings.

## 0.14.23 — 2026-11-13

### Forecast
- **"Forecast follows my plan"**, for a cost you know has changed before history can show it (a cheaper storage unit, a two-month discount). Turn it on in a category's forecast explanation (click its Forecast figure). Every month's forecast then becomes that month's plan, one-month plan changes included, and the range used for Risk is the plan too. This month's forecast is still never less than what has already been spent. Turn it off to let history decide again.

## 0.14.22 — 2026-11-11

### Security
- **The assistant no longer saves expense answers.** Anything asked or answered while expense tracking is unlocked can quote expense totals, so it stays for the open session only and goes when Expenses locks; the chat store on the device isn't encrypted. Plain budget questions are saved as before. On a device with expense tracking, chats saved by earlier versions are cleared once, since they can't be told apart.
- **Erase removes everything Expenses kept on the device**: besides the vault and the statement folder, also the backup folder, the last-backup time, the newer-backup note, "done for this week", the automatic-backup and downloader settings, and the last-use time.

## 0.14.21 — 2026-11-11

### Security
- **Browser security headers.** Tidewater may now load code, styles and images only from its own site, and may send data only to itself and to Anthropic or OpenAI (the assistant, with your own key): code that somehow got into the page could not send your data anywhere else. No other site may show Tidewater in a frame, links don't pass Tidewater's address on, and the browser won't guess file types or offer camera, microphone or location.

## 0.14.20 — 2026-11-11

### Security
- **Expenses locks after 15 minutes without use** — no tap, click, key or scroll anywhere in Tidewater — and asks for the expense key again. Checked as the app comes back into view, so a Mac or iPad waking from sleep locks at once.
- **"Stay unlocked" lasts 12 hours at most**, then the kept key is deleted from the browser's files, so an older copy of them (a Time Machine backup, a copied browser profile) no longer opens the vault. Fifteen minutes without use drops it too, closed app included. A key kept more than 12 hours ago by an earlier version is dropped on the first open.

## 0.14.19 — 2026-11-11

### Changed
- **Past months' Plan vs forecast has an Actual column.** Each category's posted spend for that month sits beside its plan and forecast, with a total; sort by it and the running total adds it up. Click a figure for that category's window with that month's transactions open. The current month keeps Actual to today; future months have none.

## 0.14.18 — 2026-11-11

### Changed
- **Download progress only waits for accounts the downloader fetches.** An account none of the last three downloads fetched (a card from another bank, an account not in the downloader’s list, the US Dollar card while TD cancels its export) is no longer counted as “not downloaded”; it is listed on its own line as entered by hand.

## 0.14.17 — 2026-11-11

### Changed
- **Plan vs forecast’s running total follows the sort.** Sorted by Plan it adds up the plan, by Actual to today what has been spent, by Forecast the forecast, and by Difference (or category, or the default order) the differences. The heading names which (“of plan”), and the Total row’s figure under it matches its column.

## 0.14.16 — 2026-11-11

### Changed
- **Plan vs forecast keeps its column headings in view.** Scrolling down the table, the headings stay just under the page’s bar, and sorting still works from them. On a narrow screen the table scrolls sideways as before.

## 0.14.15 — 2026-11-11

### Added
- **Edit a card charge while it is still pending.** Pending rows now have Edit: merchant, comment, category, tags and splits, counted straight away (remembering a rule waits until it posts, since TD's pending wording can differ).
  - **Posts for the same amount** (within a week): the edit is carried onto the posted row by itself, marked “Carried over from your edit while pending”.
  - **Posts for another amount** (a tip, a gas pump hold): File transactions offers your edit with the split scaled to the posted total, to check and save — or drop.
  - **Never posts**: File transactions says so once, with Dismiss.

## 0.14.14 — 2026-11-11

### Changed
- **Transactions says “Spend”, not “Budget”.** The running column is now “Spend so far” and the total above it “Spend (CAD)”; what they count is unchanged.

## 0.14.13 — 2026-11-06

### Added
- **Expenses always says which rows are counting.** A status in the header reads “Counting: TD · from <date>” when this copy has switched over, and stands out in colour when it hasn’t: Monarch, a date still to come, or only some accounts on TD. Clicking it opens Settings.
- **Lists say why a row has no Edit.** Rows in category and Month end lists are labelled “Pending at TD — edit it once it posts” or “From Monarch”.

## 0.14.12 — 2026-11-06

### Fixed
- **Opening the installed app on the Mac no longer starts a second window.** Launching Tidewater while it is already open brings the open window forward, so an unlocked session stays as it is. (Chrome only; the iPad already opens a single copy.)

## 0.14.11 — 2026-11-05

### Added
- **A warning on card balances read too soon after a month ends.** TD can take a few days to post a card’s last charges, so a balance read from a download taken before the 3rd of the next month may be missing some (October 2026’s Aeroplan: $123.45 from Oct 30–31). Read statement folder says so on the card’s row, and Month end’s Closing balances and an off reconcile say which download it came from and the day to read the month again from. Only after the month has ended, only for cards, and never for a balance typed by hand.

## 0.14.10 — 2026-11-05

### Fixed
- **A card’s month-end balance from a later download.** Reading a past month’s closing balances from a file that runs past the month now closes a card on its last row in the month — as bank accounts already did — when the file’s running balances chain row to row (checked, not assumed). Before, a card always took the file’s latest balance and was flagged “outside the month”, so October could only be read from a download taken right at month end, which can miss the last days’ charges (October’s Aeroplan was $123.45 short: four charges from Oct 30–31 posted after the Oct 31 download). A card file whose balances don’t chain still warns.

## 0.14.9 — 2026-11-05

### Added
- **EasyWeb’s card balance, beside the export’s.** The downloader (0.4.1) now reads each card’s current balance and last payment with its pending charges. When EasyWeb’s balance differs from the one in the export, Read statement folder says so on the card’s row — naming the payment when that is the reason (a payment TD has applied but not yet exported). The balance recorded stays the one the card’s rows explain.
- **Month end’s travel transfer uses EasyWeb’s card balance** from a reading taken on the month’s last day or within a week after, less card charges posted after the month — so a payment made before the month ended but posted after it is counted. Pending charges are added as before.

## 0.14.8 — 2026-11-04

### Changed
- **Plan edits on the dashboard keep earlier months' plans** while expense tracking is unlocked — the same as a change made in Expenses: an amount, an every-N-weeks schedule, a new line or a removed one changes the plan from this month on, and every earlier month keeps what it had (so past months' plan vs actual no longer shift). Dragging a slider records only the first change of the month. With expense tracking locked, or in the light version, the dashboard behaves exactly as before.

## 0.14.7 — 2026-11-04

### Changed
- Every transaction drill-down names each row's account and category — Budget's groups and categories, the dashboard's category drill-down, Overview's category window and Actual to today, Month end's lists and reimbursements.

## 0.14.6 — 2026-11-04

### Changed
- Month end → Tidy and Closing balances' "Largest rows to check": each row says which account it is on, and its category (e.g. "Chris's account · Financial Fees").

## 0.14.5 — 2026-11-04

### Changed
- Month end → Tidy: every row has **Edit** — Monarch rows too (before the switch-over date they came from Monarch, and only TD rows could be edited) — and **Skip** for one that is fine as it is (e.g. a personal purchase on a card you usually claim from). Skipped rows leave the list and the count; "Show them again" brings back the month's. Editing a Monarch row warns that Monarch's next import puts its own category and tags back unless it's changed there too.

## 0.14.4 — 2026-11-04

### Changed
- **Month end** is now a routine like the Weekly check-in — each step says Done / Needs you / Not needed, for the month picked on the year strip (it opens on the month just ended during the first half of a month):
  1. **Tidy** — uncategorized or bucket-less reimbursable rows, each with **Edit**.
  2. **Reimbursements** — laid out like the reimbursements sheet: each paying account, then each bucket with its rows and sum; tick a bucket once checked; **Edit** any row and the sums follow; **Export to CSV**.
  3. **Mark reimbursed** — Settle up (owed back by paying account, own accounts, *Reimbursed on*).
  4. **Closing balances** — read the TD statements for that month, or record by hand; then whether the transactions explain them.
  5. **Close the month** — the Closed-on date and Close this month.
  6. **Travel transfer** — Expense account − float − the Visa's balance and pending charges (now filled from the downloader's pending reading for charges dated in the month), beside the travel goal's monthly amount; **I transferred $X** records it.
  7. **Back up**.
- Reimbursable bucket settings (who owes each, what to call it, the tag prefix) moved to **Settings → Reimbursable buckets**.

### Removed
- The Reimbursable tab (its parts are in Month end and Settings) and Month end's old "Mark asked for" pivot and Monthly savings / Reconcile layout.

## 0.14.3 — 2026-11-04

### Changed
- **Weekly check-in** shows where each step stands — **Done**, **Needs you** or **Not needed** — with the count beside it ("12 to file", "2 to check"). Steps that need you start open; the rest fold away and open on a tap. A badge on the tab counts the steps that need you. **Done for this week** starts the next check-in from today (remembered on this device).
  - Read: done once a TD file (or a pending reading) from this week is in.
  - File: rows needing a look this month and last.
  - Compare with Monarch: shown only while Monarch exports are still being brought in.
  - Back up: done when nothing has changed since the last backup.
- TD statements: balances start **unticked** for a month still in progress, so a weekly read doesn't record mid-month figures as closing balances; pick an ended month and they start ticked as before.
- One status line at the top of Expenses: "Data on this …", when it was last backed up (and whether it changed since), **Back up now** when it did, and *Allow backups to …* when Chrome is waiting — replacing the separate backup and permission strips.

## 0.14.2 — 2026-11-04

### Removed
- Overview → the month card's "How that leftover adds up" list (each category's "How was this forecast worked out?" still shows its steps).

## 0.14.1 — 2026-11-04

### Changed
- Overview → Travel saving: choose which goal is your travel saving (a goal named with "vacation" or "travel" is found by itself); the choice is kept with the forecast settings. A goal with no monthly contribution says so.

### Removed
- Overview → the month card's "How this forecast is built" list (the Plan vs forecast table shows the same; pinned costs keep their own list with Remove).

## 0.14.0 — 2026-11-04

First step of the Expenses rewrite into a weekly and monthly routine (Tidewater's own home screen — dashboard, goals, the light version — is unchanged).

### Changed
- Expenses tabs are now **Overview · Weekly check-in · Month end · Reimbursable · Budget · Transactions · Settings**, and Expenses opens on **Overview**.
- **Overview** (was Forecast) starts with **Travel saving**: this month's forecast saving (planned income − forecast spending) against the Vacation goal's monthly contribution — green covers it, amber within 5%, red short — and the next five months as chips (tap one to read that month). Then Assumptions to revisit, the timeline, the month card, Plan vs forecast and Risk.
- **Weekly check-in** gathers the routine in order: 1 Download and read the TD statements · 2 Possible duplicates · 3 File the transactions · 4 Compare with Monarch (day by day, Rules vs Monarch, Monarch export and Past imports — until Dec 1) · 5 Back up. Replaces the Review and Import tabs.
- **Accounts** moved into Settings.

### Removed
- Forecast → Last month, Household categories (Change type is still in each category's "How was this forecast worked out?"), Household goals and the Vacation card; "Tagging still open" (tidy is in Month end).
- Budget → "What you chose to budget".

## 0.13.48 — 2026-11-04

### Fixed
- Import → TD statements: the pending card charges line showed totals as negative ("−$432.36"); it now reads "$432.36".

## 0.13.47 — 2026-11-04

### Added
- **Pending card charges.** TD's export holds posted transactions only, so card purchases went missing for the day or three they're pending. td-downloader 0.3.0 reads each card's *Pending Transactions* list off its EasyWeb page into `TD-pending-<date>.json` (and `npm run pending` refreshes just that). Import → TD statements reads it with the transactions file ("Pending card charges — counted until they post"), and the pending charges — filed by the same rules as TD rows — count in the dashboard, Budget, Forecast and Transactions (tagged "Pending at TD · counts until it posts", no Edit). They never count in balances or the month-end reconciliation. Each drops away by itself when its posted copy comes in; a reading older than the latest download is ignored. Only from the switch-over.

## 0.13.46 — 2026-11-04

### Added
- Transactions → **TD vs Monarch, day by day** (tap Show): for the period, budget spend each day as Monarch would count it beside as TD would — whichever feed the budget is on — with the month's totals and difference. *Only days that differ* is on by default. Tap a day for its rows side by side: the same purchase from both feeds on one line, rows only one feed has ("Only in Monarch — pending, or not in TD's file"; "Only in TD"), rows the two share (hand-entered, or an account with no TD feed), and the lines that make the difference first and marked: *Filed differently*, or *Dated differently — counts in another month on one side*.

## 0.13.45 — 2026-11-04

### Fixed
- Transactions → *Also show TD copies*: a TD copy you split in Tidewater shows its parts (e.g. $200.00 Cash for spending and $48.54 Groceries), each marked "Split 1 of 2", "Split 2 of 2", instead of one row for the whole amount.

### Added
- With *Also show TD copies* ticked, a line shows how many TD copies each account has in the period, so a missing account's TD file stands out.

## 0.13.44 — 2026-11-04

### Fixed
- Transactions → *Also show TD copies*: a TD copy now always shows under its Monarch row when that row is shown, even when the rules filed it differently (e.g. Transfer, with *Include transfers* off, or a category filter that only matches Monarch's category). Pairing now looks at the whole period, so a copy can't pair with a lookalike just because its real partner is filtered out.

## 0.13.43 — 2026-11-04

### Changed
- Transactions → *Also show TD copies*: each TD copy sits directly under the Monarch row (or split rows) it matches, marked "↳ TD copy of the row above · not counted". Copies with no Monarch partner keep their place by date. Uses the same matching as Review → Rules vs Monarch.

## 0.13.42 — 2026-11-04

### Added
- Transactions: *Also show TD copies (not counted until the switch-over)* lists the TD rows next to Monarch's, each with **Edit** (category, tags, split, comment).
- The transaction editor shows the rules of yours that already cover the bank text, highlights one that files it differently, and offers to leave the rules, update that rule, or make a new one.

## 0.13.41 — 2026-11-04

### Added
- Plan lines (spending and income) can be paid **every N weeks** — every week up to every 8 weeks — not only every two weeks: storage billed every 4 weeks, allowances every 2. In the Budget, *Paid every few weeks?* → **Every [N] weeks** and **A payment date**; the amount is per payment, and each month counts its own payment dates. Lines already paid every two weeks carry on unchanged.
- Forecast → <Category> by month: a line paid every few weeks shows its schedule at the top, and the editor asks for the amount **per payment**, with the month worked out beside it ("$350.00 × 1 payment in February = $350.00 · about $379.17 in an average month").
- **← →** step between months: in the by-month window, and on the Forecast page when no window is open (not while typing in a field).

### Fixed
- Changing the plan of a line paid every few weeks — from a month on, or one month only — now keeps the earlier (and surrounding) months' own payments; before, they were flattened to the monthly average.
- The dashboard's note about an extra payment now works for any spacing (e.g. two payments in a month for something billed every 4 weeks).

## 0.13.40 — 2026-11-04

### Added
- Forecast → Plan vs forecast: tapping a category's **Plan** figure opens **<Category> by month** — a strip of the timeline's months with the plan beside what was spent (past, and this month so far) or forecast (ahead). • marks where a plan change starts, ✎ a change with a note.
- Tap a month in the strip to see it. This month and later can be changed — **From <month> on** or **<month> only** — with **Why?** and **Review by**. Past months are the record and can't be changed there.
- Each month (past or this one) can show its transactions; tapping **Actual to today** opens the same window on this month with its transactions listed.
- The category's standing note and every change to its plan, each with its note, sit at the bottom. *Change plan* under Assumptions to revisit opens this window.

### Changed
- The plan form and note panel that opened under a row are replaced by this window; ✎ beside a Plan figure still marks a category with notes. Raise stays as the quick way to add to a month.

## 0.13.39 — 2026-11-04

### Added
- Forecast: the bar at the top always says which month you're looking at — **"Showing January 2027 · not this month"**, with ‹ › to step a month and **Back to <this month>**. Once the household timeline scrolls out of view, a slim strip of all 24 months appears in the bar to jump between them.

### Fixed
- The Forecast bar no longer slides under the Expenses header when the header wraps onto two lines (iPad); it now sits just below it.

## 0.13.38 — 2026-10-31

### Fixed
- Closing balances for a bank account now close the month on its own last row. TD dates weekend and holiday activity on a chequing account with the next business day (a Saturday ATM withdrawal shows as Monday) and its running balance already includes it, so a download made on the weekend ran ahead of the month's rows and the month wouldn't reconcile. The balance recorded is now the one after the month's last row, marked "Month-end balance", with a note of how many rows TD dated into the next month — they count there. Card files keep the "Outside the month" warning.

## 0.13.37 — 2026-10-28

### Changed
- Backup files are named by day **and time** (e.g. `tidewater-backup-2026-10-28-2022.json`), so every backup is its own file and two devices can't hold different versions of "today's" file. Automatic backups during one visit keep updating that visit's file, so a run of imports and reviews adds one file, not one per edit. Older files are never deleted by Tidewater.

## 0.13.36 — 2026-10-28

### Fixed
- Check the latest backup: when the backup and this device carry the same "last changed" time but different data (the first record on each device is dated by its last import), the backup file's save time now decides, instead of wrongly saying this device is newer.

## 0.13.35 — 2026-10-28

### Added
- Expenses opens with **Data on this device**: how far its TD and Monarch rows reach, and when and on which device its data last changed (e.g. "TD to Oct 28 · Monarch to Oct 28 · last changed Oct 28, 9:16 AM on Mac · Chrome").
- **Check the latest backup**: pick the newest backup file (iCloud → Tidewater/Backups) and Tidewater says whether it holds the same data, newer data (with a Restore button), or older data than this device. In Chrome on the Mac, with the backup folder allowed, it checks the folder by itself on opening.
- Backups now carry that record in plain text — dates and a device name only, no amounts, merchants or accounts — and restoring one carries it over, so the iPad shows the Mac's date after a restore. Backups made before this release can't be compared; their file date is the guide.

## 0.13.34 — 2026-10-28

### Fixed
- Transactions → Budget so far now adds up in the order shown (newest first, by merchant within a day), so each figure is that row plus everything below it and the top row is the period's total. Before, rows within a day were added in an internal order, so the figures looked jumbled even though the totals were right.

## 0.13.33 — 2026-10-28

### Added
- Notes on the plan. Changing a Plan figure (now a small form under the row) or Raising it has an optional **Why?** — the assumption behind it — and an optional **Review by** month.
- A note mark beside each Plan figure in Plan vs forecast: tap it for why the plan is what it is this month — the category's standing note (e.g. "Seasonal: higher Jun–Sep"), the change that set this month's amount with its note, and the full history of changes. Earlier changes show "No note yet" with Add.
- **Assumptions to revisit** at the top of the Forecast tab once a note's review month arrives: **Still right** (pick the next review month, or none) or **Change plan** (opens that category's Plan form).
- Notes are kept encrypted with the forecast settings and travel in backups. A comment on an old plan pin carries over as its raise's note.

### Changed
- A plan change from a month on drops the notes on the later changes it replaces.

## 0.13.32 — 2026-10-28

### Added
- Reimbursable → Export to CSV: every reimbursable transaction in the period, on all accounts (own accounts and USD included), one line per row or split part. Columns: date, account, merchant, category, bucket, tags, amount advanced (refunds negative), currency, paid from (family account, owed back / own account, not owed), reimbursement (covered on the recorded day, or still to reimburse), notes and statement text.

### Fixed
- The version in the header said 0.13.30 after the 0.13.31 release.

## 0.13.31 — 2026-10-28

### Added
- Forecast → Plan vs forecast by category: click Category, Plan, Actual to today, Forecast or Difference to sort by it; click again to reverse. The running total follows the order shown.

### Fixed
- A category whose plan is set to $0 from a month on no longer disappears from the table for those months, so it can be planned again for any later month (no need for a $1 placeholder).

## 0.13.30 — 2026-10-28

### Fixed
- Trips: a purchase the trip refiles (fuel → Transportation, phone → travel data) now always gets the trip tag, even at a merchant you use regularly — fuel at your usual station on a trip is trip spending. Regular merchants the trip does not refile (a subscription that bills during a trip) are still left untagged.

## 0.13.29 — 2026-10-28

### Added
- Reimbursable → Settle up (one month at a time): what is owed back, by the account that paid (e.g. TD Aeroplan Visa, the Costco card, the expense account), and what is on your own accounts — "to pay on this card" for a personal card, "already paid from this account" for a personal bank account.
- "Reimbursed on": record the day the month's reimbursements were made (a few days before month end). Advances up to it show as covered by that reimbursement; later ones as still to reimburse, with their transactions listed; anything still open after last month's day carries into this month.

## 0.13.28 — 2026-10-28

### Fixed
- Reimbursable: a bucket's total counted charges on accounts kept out of the family budget (a personal card) while its list left them out, so a bucket could show an amount over an empty list (Chris Business: $72.88, no rows).

### Changed
- Reimbursable now splits every bucket, and the totals, by who paid: "owed" — paid from accounts that count in the family budget, the amount to transfer back — and "on your own accounts" — charged to an account kept out of the budget and settled there directly, not owed to the family accounts. Each bucket's list shows both, under those headings.

## 0.13.27 — 2026-10-26

### Changed
- Restoring says what the backup holds: "only the plan … the expense data on this device stays as it is" for a plan-only file, or "the plan and expense data … unlock afterwards with the key it was made with" for a full one.
- Backup files are named by what is inside: tidewater-backup-<day>.json for plan + expense data, tidewater-plan-only-<day>.json when there is no expense data — dated by the local day everywhere, including Your data → Download JSON.

## 0.13.26 — 2026-10-26

### Changed
- The unlock, set-up and Change key forms carry a hidden username, "expense-key", so password managers save the expense key as one entry under that name and fill it in on unlock, instead of asking for a username.

## 0.13.25 — 2026-10-26

### Added
- Settings → Expense key → "Change key…": while unlocked, re-encrypts everything on this device under a new key, then makes a backup with it. Every record is opened with the current key first and only then written back, in one step, so a failure leaves the vault as it was. "Stay unlocked" carries over to the new key. Backups made before the change still need the old key. For when the key in the password manager turns out not to be the one in use.

## 0.13.24 — 2026-10-22

### Added
- Settings → Backups: "Restore from a backup…", beside Back up now — the same restore as Your data → Restore a full backup.

### Changed
- Restoring a backup asks first, naming the file and when it was saved, and says that it replaces the plan (and all expense data on this device, when the file has them). Cancelling changes nothing.

## 0.13.23 — 2026-10-21

### Added
- Settings → Backups: choose a backup folder once (Chrome on the Mac), e.g. iCloud Drive → Tidewater → Backups. "Back up now" writes there, and Tidewater backs up there automatically about 15 seconds after each import and review session — one file a day, rewritten with that day's latest. If Chrome needs its permission again, a strip offers "Allow backups to …". Safari and the iPad keep the download and the weekly reminder.

### Fixed
- Backup files are named by the local date, so an evening backup is no longer filed under the next day.

## 0.13.22 — 2026-10-21

### Added
- Forecast, current month: "Coming in this month" (planned income, with every-two-weeks pay counted for the month) and "Forecast savings" — coming in less the forecast to month-end — set against the goals' monthly contributions, which are named in brackets. Green when it covers them, yellow when within 5% short, red when more than 5% short.

## 0.13.21 — 2026-10-21

### Fixed
- Add a transaction: the Amount field dropped a decimal point as it was typed ("12." became 12), so cents could not be entered. It now keeps what is typed, and takes sums like =9.95+13% as the split fields do.

## 0.13.20 — 2026-10-21

### Added
- Split amounts can be sums: start with = and use + − × ÷, brackets and %, e.g. =9.95+13% (price plus HST → 11.24) or =9.95+5.95+1.95 (three items → 17.85). Like a calculator, "+ 13%" adds 13% of what comes before it. The result shows beside the field as you type and replaces the sum when you leave the field; what is still to place updates live. Anything unreadable is outlined and counts as nothing — it is never run as code.

### Changed
- Split by %: tapping % starts the parts as equal shares (50/50, thirds as 33.33/33.33/33.34…), ready to adjust.

## 0.13.19 — 2026-10-21

### Changed
- Review: a split suggestion ("Split: Gifts + Groceries…") no longer files and confirms the row in one tap with amounts guessed from a past split. It opens the split form with those parts' categories and tags filled in and the amounts blank, so you enter them; it shows what is still to place until they add up. Single-category suggestions are still one tap.

## 0.13.18 — 2026-10-16

### Added
- Review → Possible duplicates also lists a purchase entered by hand that an import brought in too — same account and exact amount within three days, against a Monarch or TD row that counts (e.g. a Costco card charge typed in while Monarch still imports that card). "Keep this one" on the imported copy stops the hand-entered one counting; "Not a duplicate" is remembered. A TD row that is still a shadow (before the switch-over) is never paired.

## 0.13.17 — 2026-10-16

### Fixed
- Transactions: "Remove" on a hand-entered transaction that was split did nothing — it looked for the part, not the stored transaction. It now removes the whole transaction (all its parts), asks first, and says what it removed. The button no longer looks greyed out.

## 0.13.16 — 2026-10-14

### Fixed
- The dashboard's planned spend now matches the Forecast's Plan for this month. While expense tracking is unlocked, "Living", "Unspoken for", the ring and the group bars include this month's one-month plan changes (a Raise for this month only, e.g. Gas) and dated costs pinned on the month; the note under the ring lists them. Goal suggestions still use an average month. With expense tracking locked or off, the dashboard shows the budget's own lines as before.

## 0.13.15 — 2026-10-14

### Changed
- The dashboard shows this month as it will fall: "Living", "Unspoken for", the ring, the group totals and "What arrives" count this month's real payments on lines paid every two weeks (three in some months), not their average. Goal suggestions still use an average month, since a goal contribution repeats every month; the note under the ring gives that figure.
- Wording: expense lines paid every two weeks talk about payments ("per payment", "a payment date", "3 payments this month"); "payday" is kept for income.

## 0.13.14 — 2026-10-14

### Added
- Plan lines paid every two weeks — an allowance every other Thursday, a biweekly payroll, an accelerated mortgage. On any expense line (in its group) or income line ("What arrives"), "Paid every two weeks?" sets an amount per payday and a payday date. Most months have two paydays and two a year have three.
- The dashboard, "Unspoken for" and goal room use the true monthly average (26 paydays ÷ 12). The Budget tab and the Forecast use each month's real paydays, so a three-payday month shows its higher plan without a raise.
- In a month with a third payday, a note under the dashboard ring says how much more goes out (or comes in) than an average month and what is unspoken for this month.
- A plan change on a line paid every two weeks keeps the schedule and sets a new payment per payday.

## 0.13.13 — 2026-10-14

### Added
- Forecast, "Plan vs forecast by category" (any month): click a category's Forecast figure to see how it was worked out. The pop-up says what type the category is treated as and how sure that is ("Spent in 11 of the last 12 months, usually about $360"), then the steps from history to the figure — the typical amount and how it was chosen, inflation, any dated cost pinned on the month — adding up to the number you clicked. A plan raise on the month is noted; it moves Plan, not Forecast.
- This month: the month-end rule is spelled out with the category's numbers — "$X spent so far + $Y still expected = $Z", or "already over: spending so far is the forecast". The rule itself is unchanged.
- Month by month: the history the forecast learned from, newest first. Click an amount to see that month's transactions (Edit on TD and hand-entered rows). "Ignore this month" leaves a month out of what the category learns from — a one-off spike, say — and "Use this month" brings it back; its spend still counts as actual. The forecast recalculates straight away.
- "Change type" at the top of the pop-up uses the same type setting as Household categories.

## 0.13.12 — 2026-10-14

### Fixed
- Forecast, "Plan vs forecast by category": raising a category's plan now changes the plan itself, so the Forecast's Plan, the Budget tab, the dashboard's "Unspoken for" and the goal suggestion all show the same figure. Before, a pin raised Plan only inside the Forecast (Forecast said $6,202 while the Budget still said $5,902, and the goal suggestion offered $300 too much).
- The row button is now Raise, with "<Month> only" (that month's plan, nothing else) or "From <Month> on" (the same as editing the Plan figure, so the dashboard and goal suggestion move with it).
- Existing plan-only pins are moved, once, into a plan change for their month only; the pins list no longer shows them. Pinned dated costs (on Plan and Forecast) are unchanged.

## 0.13.11 — 2026-10-14

### Added
- Forecast, "Plan vs forecast by category" (this month): click a figure in "Actual to today" to see that category's transactions for the month, newest first. The running column adds them up oldest first, so the top row shows the figure you clicked. They are the forecast's own rows (household spend, CAD, counted in the month its close date or "Count in" date puts it). TD and hand-entered rows have Edit, which opens the usual editor and saves into the day's review session.

## 0.13.10 — 2026-10-14

### Fixed
- Savings goals: "$X in N months · $Y of it is growth" counts growth up to the month the target is reached, not over the chart's time scale (a goal reached in 7 months showed 12 months of growth).
- Debt goals: "Clear in N months · $Y interest" counts interest up to payoff whatever the time scale, and the last payment is only what is left, so interest is no longer overstated by the unused part of that payment.

## 0.13.9 — 2026-10-14

### Fixed
- Monarch import recognises a transaction by Monarch's own id as well as by its date, amount and bank text. A pending charge that posts with a new date, amount or text (or one re-dated by hand in Monarch) now updates the row already here instead of arriving as a second copy; the import says how many were matched this way, and Undo puts the old version back.
- The first import after this release notes Monarch's id on the rows already here (no visible change, not counted as updates). Copies left by earlier imports are still listed under "No longer in Monarch".

## 0.13.8 — 2026-10-14

### Fixed
- Monarch import: rows already here that Monarch no longer has — a pending charge it re-dated or re-priced when it posted, or a purchase it re-split — are listed as "No longer in Monarch" and can be removed with the import, so the purchase is not counted twice. Only Monarch rows inside the file's dates (after its first day) and accounts are considered; TD and hand-entered rows are never touched. Ticked for a few (pending charges), unticked for many (a filtered export). Undo under Past imports puts them back.
- Review suggestions: a card refund is never offered a past split, only single categories; split parts filed exactly alike (three Groceries lines) are one part; the same choice is never offered twice.
- Keywords: "Brasseur" and "Brasserie" read as restaurants.

### Changed
- Review tab: each row says "Filed as:" with the rule that filed it in plain words ("from history", "by kind of merchant", "by your rule"), a "Confirm as filed" button, and the suggestions under "Or file as:" — a suggestion that matches the filing is not shown.

## 0.13.7 — 2026-10-08

### Added
- Expense tracking asks the browser to keep its storage permanently, so it is not cleared to free up space; Settings → Backups shows whether the browser agreed.
- Settings → Backups: when the last backup was made, and "Back up now" — the same file as Your data → Download JSON (the plan plus the encrypted expense vault). In Chrome, with the TD statement folder chosen, it is written into that folder's "Tidewater backups" subfolder; otherwise it downloads.
- A reminder strip across expense tracking when there is no backup yet, or the last one is a week old, with its own "Back up now".

## 0.13.6 — 2026-10-08

### Added
- Month end: "When this month was closed". If a month was closed before its last day (a weekend), transactions dated after the close count from the first of the next month — for every account, automatically.
- Edit: a "Count in" date for a single transaction that belongs to another month; it wins over the month's close.
- Bank dates are never changed (they are how a row is recognised across downloads); Transactions shows "bank date …" under any row counted on another day.

## 0.13.5 — 2026-10-07

### Added
- Review tab: "Possible duplicates" — TD rows with the same bank text on the same account, within three days and a quarter of each other's amount, from two different downloads (a card charge whose date or amount changed when it posted). "Keep this one" marks the other as a duplicate: it stops counting and drops out of review and the comparison, but stays stored so re-reading a file cannot bring it back, and the day's Review session can undo it. "Not a duplicate" is remembered. Identical charges within one download are never flagged.

## 0.13.4 — 2026-10-07

### Fixed
- "Remember for next time" now keeps the comment too — the transaction's and each split part's — and writes it on matching TD rows from then on (never over a comment already there).

### Changed
- Taught rules in Settings read as a sentence: which bank text (and amount) they match, the merchant name, the category or the split with its percentages or amounts, tags and comments.

## 0.13.3 — 2026-10-07

### Changed
- Each part of a split is back on one line in the editor — amount, category, tags and a short comment — in a wider Edit window.

## 0.13.2 — 2026-10-07

### Changed
- Tags are picked, not typed: chips with × to remove and an "Add tag…" list of existing tags (or "New tag…"), in Edit and in "Add a transaction".
- Category is a list of existing categories (or "New category…"), in Edit and in "Add a transaction".
- A split can be entered by % as well as by amount; percentages must add up to 100%, rounding goes to the last part, and each part's amount is shown as you type.
- Each part of a split can have its own comment.
- Split rows are marked "Split 1 of 2", "Split 2 of 2" in Transactions, and "Split in 2" on the Review tab.

## 0.13.1 — 2026-10-07

### Added
- Transactions: an Edit button on every TD and manually entered row opens one form for merchant, comment, category, tags and split. Saved into the day's review session (one Undo under Past imports).
- A comment on any TD transaction (in Edit, or Change… on the Review tab), shown under the row.
- Transactions: a "Budget so far" running total and a "Budget spend" total that count exactly what the Budget tab counts — no transfers or card payments, nothing held as reimbursable, no income, no excluded accounts — so the newest row matches the Budget tab's spent for the same period and filters.

### Changed
- "Add cash spending" is now "Add a transaction": any account (a card no file covers, say), with a comment. Rows are marked TD or Manual in the list.

## 0.13.0 — 2026-10-07

### Added
- Settings → "Switch-over from Monarch": one date for every account with a TD feed, or a date per account. From it, the account's totals come from its TD rows and Monarch's rows are kept for comparison only. Each TD account shows how often it agrees with Monarch and how many rows still need a look, and is marked "looks ready" at 85% agreement with nothing left to look at. Clear or change the date at any time; nothing is moved or deleted.

### Changed
- A purchase the two feeds date on opposite sides of the switch-over counts once, by TD's date.
- Accounts with no TD feed (a card from another bank) stay on Monarch after a switch-over, until their purchases are entered by hand.
- After the switch-over, Month end's Tidy step points to the Review tab, and the Monarch import says its later rows are for comparison only.

## 0.12.0 — 2026-10-07

### Added
- A Review tab for TD transactions, by month: what needs a look, what the rules settled, and what you have confirmed. Accept a suggestion in one click, or change a row's category, tags and split amounts together in one form (the split must add up), optionally remembering it for that merchant or that exact amount. "Confirm the settled rows" accepts everything the rules were sure of. Confirmed rows are never touched by the rules again and teach them like Monarch rows; a day's changes are one Undo under Past imports.
- Family trips in Settings → Rules: a date range, the family accounts, and the trip tag. Spending in the range gets the tag — except the categories you list (restaurants and groceries by default), merchants you use regularly, and anything already in a reimbursable bucket — and chosen categories can be re-filed during a trip (fuel for a rental car, say).
- Rules vs Monarch lists the TD rows Monarch has nothing for, and can show (and un-leave) the rows you left.

### Fixed
- A merchant Tidewater has never seen is named in plain case rather than in the bank's capitals.

## 0.11.1 — 2026-10-07

### Fixed
- Two deposits with the same bank text on the same day, filed by amount (one pension per person), are now told apart by their amounts instead of being mistaken for a split. A familiar amount is not flagged as unusual.
- "Teach" now visibly works: a taught rule outranks anything learned, the merchant's TD rows are re-filed at once (one undoable batch), and the row shows "Taught ✓". "This amount" teaches a rule for that exact amount only.

### Changed
- An e-transfer of a familiar amount is offered as the first suggestion rather than filed automatically.

## 0.11.0 — 2026-10-07

### Added
- A rules engine categorizes TD transactions as they come in: merchant, category, tags and any recurring split, in one step. It learns afresh from the Monarch history already in Tidewater (and from TD rows you confirm), weighting recent months more, so a change of habit shows within a few months. Card payments, transfers to your own accounts and dividend accounts are recognised from the bank text; anything history is unsure of goes to review with up to three suggestions.
- Import → "Rules vs Monarch": how the rules filed each TD row beside how Monarch filed the same purchase, by account and month, with each disagreement offering "Teach" (file this merchant the way Monarch did from now on) or "Leave". "Re-apply rules" runs the current rules over TD rows not yet confirmed, as one batch you can undo from Past imports.
- Settings → "Rules for TD transactions": merged categories, retired tags, dividend accounts, merchants to always check, and the rules you have taught.

## 0.10.7 — 2026-10-07

### Changed
- Forecast shows a month's pins right under "Plan vs forecast by category", as "Pinned on <month>" with Remove and notes, instead of further down the card — for future months too. A pinned category carries a "Pinned" badge in its row that jumps to the list.

## 0.10.6 — 2026-10-07

### Added
- In Forecast's "Plan vs forecast by category", click a Plan figure to change that category's plan from that month on. Earlier months keep the plan they had — on the Forecast, Budget and Month end tabs — and the budget (dashboard and sliders) carries the new amount going forward. A pin on the month still adds on top and is shown beside the figure.

### Changed
- Forecast no longer shows "What this forecast is": its one extra figure, each category's spend so far, is now an "Actual to today" column in "Plan vs forecast by category" for the current month. "This month" in the Forecast menu goes to that table.
- The Import tab labels its second section "Monarch export", beside "TD statements".

## 0.10.5 — 2026-10-07

### Changed
- "Download from TD" and reading the TD file moved to the Import tab, as a "TD statements" box above the Monarch import. One read brings in the TD rows and records the closing balances for the month you pick there (this month by default, or last month). Month end's Closing balances step still shows every account's balance for the month, with Record for a figure entered by hand, and points to Import for the file.

## 0.10.4 — 2026-10-07

### Fixed
- Closing balances now carries a balance forward when an account had no transactions in the month. If an account's newest row predates the month but the file was downloaded within it, the balance is recorded for the month as of the download day. An account missing from the TD file altogether (TD exports nothing for an account with no transactions) is offered its last recorded balance. Both are marked "Carried forward" in the review.

## 0.10.3 — 2026-10-07

### Added
- The Closing balances box takes a dropped file: drag the TD-transactions file from Finder onto it instead of steering a file dialog to the right folder. The downloader (0.2.1) now opens Finder with that file selected when a run finishes.

### Fixed
- Reading the combined TD file now says when an account was not recorded because no account here has its last four digits — both on the account's own row and as a list of what in the file went unmatched.
- A card statement whose rows all fall on one day now closes on the right row too: the running balances, not just the dates, decide which way the file runs.

## 0.10.2 — 2026-10-07

### Fixed
- A card's closing balance read from TD could be a few rows out of date. Card exports list the newest row first, and when several rows share the last day the oldest of them was taken. The newest one is now used, as it always was for bank accounts.

## 0.10.1 — 2026-10-07

### Fixed
- "Download from TD" now shows on a Mac in Safari too, not only in Chrome. Safari cannot watch the statement folder, so the run is followed in Terminal; when it says "Combined file ready", choose that one TD-transactions file with "Choose the statement files". Chrome still ticks each account off as it arrives.

## 0.10.0 — 2026-10-07

### Added
- The TD downloader (now 0.2.0) writes one combined file, `TD-transactions-<date>.csv`, with an Account column, and moves each account's own export into `raw/`. Progress prints one line per account as each file is saved, and the run ends with a "Combined file ready" line and a Mac notification.
- On the Mac that has the downloader, Closing balances offers "Download from TD": it opens the "Tidewater TD Download" Shortcut (bank Chrome window, you log in, the download runs in Terminal) and ticks each account off as its file arrives, then offers to read the combined file.
- Reading the combined file records the closing balances as before and can also bring in the TD transactions themselves. Until the switch-over from Monarch, they are kept beside Monarch's rows for comparison and do not count in any total. Reading the same file again adds nothing.

### Changed
- Expense tracking can now hold rows from two feeds: Monarch and TD. Which one counts for an account is decided by a switch-over date, not set anywhere yet, so every total is exactly what it was.

## 0.9.1 — 2026-09-18

### Added
- On an iPad — or any browser that cannot hold on to a folder — the Closing balances step offers "Choose the statement files" instead: select all the downloads together in one dialog and get the same review, the same matching by last four digits, and the same confirm. Nothing about the desktop folder read changes.

## 0.9.0 — 2026-09-18

### Added
- Month end can read a whole folder of TD statement exports in one pass. Pick the folder once on the Closing balances step; every account is listed with what its file says — matched by the account's last four digits — and nothing is recorded until you confirm. The one-at-a-time flows stay as the manual override.
- A companion downloader (`td-downloader/`) attaches to a Chrome window you logged into by hand and collects each account's CSV export under a clean, dated name. It holds no credentials, runs only while you watch, stops and hands back if TD shows a login or a challenge, and a re-run the same day picks up where it left off.

### Fixed
- Reading the statement folder no longer fails on every file. The browser's file handles were being called detached from their entries, which Chrome refuses.

## 0.8.3 — 2026-09-03

### Fixed
- On iPad and iPhone, Settings no longer offers a folder to watch (Safari cannot list the files, and that picker was blocking Choose a CSV). Import’s Choose a CSV is a direct tap again.

## 0.8.2 — 2026-09-02

### Added
- Settings can watch a local folder you drop Monarch CSVs into. After you choose it, you see the folder name and how many CSVs are in it. A newer file is offered for the existing Import review. Nothing is written until you bring it in. After the next unlock, choose the same folder again to check.

### Fixed
- Choosing a folder now shows that folder on Settings. The earlier File System Access path could close the picker and never update the screen.

## 0.8.1 — 2026-09-02

### Changed
- The household timeline keeps actual beside forecast (plan beside forecast ahead). Each spend bar is stacked: household at the bottom, then each reimbursable bucket you count as household.

## 0.8.0 — 2026-09-02

### Changed
- Forecast is a reading page: household timeline first, then this month, last month’s snapshot, and categories. Jump links: Timeline, This month (spend so far vs forecast), Plan vs forecast, Risk, Last month, Categories. Lookback, household/vacation tags, and erase expense data moved to a Settings tab in Expenses.

### Added
- The month card lists each category’s plan beside forecast, largest absolute difference first, with a running total of those differences and plan / forecast / difference totals above any ignored lines. Ignoring a line treats it as hitting Plan: Forecast moves by that gap, Plan does not change. Pin from that table adds the amount to Plan only. Skipping a category for a month is a plan change, not an ignore.
- A typical-month Budget category is forecast as ongoing even with little history. Pins remain the way to place a one-off on a month.
- A pin on a month can include a comment for why it belongs there. The comment shows on that month and can be edited later.

### Fixed
- A seasonal line that has already started this month (Gas after a fill-up) keeps finishing toward “when it is present.” The first posting is not treated as the whole month.

## 0.7.1 — 2026-09-02

### Changed
- Setting up an unmatched import account starts “What you call it” as the Monarch name. You can keep it, edit it, or copy the Monarch name back in with one click.

## 0.7.0 — 2026-09-02

### Added
- A full JSON backup can carry the encrypted expenses vault. Restore it on another device and unlock with the same key. Backups without expense tracking stay plan-only, as before.

## 0.6.0 — 2026-08-24

### Changed
- The Vacation pot takes the household savings sweep every month. Vacation-tagged spend (a prepayment or a trip) comes out on the day it posts. The warning is a balance that would go below zero — the sweep is no longer paused in a “travel month.”

## 0.5.7 — 2026-08-24

### Added
- Closing a month keeps that month’s typical-month spend. The Budget tab charts those chosen totals beside what actually posted, so you can see how the plan has moved.

## 0.5.6 — 2026-08-24

### Added
- Ask a question walkthroughs for every Expenses tab: Month end, Budget, Forecast, Reimbursable, Transactions, Import, and Accounts.

## 0.5.5 — 2026-08-24

### Fixed
- Ask a question can walk through the Month end checklist (tidy, reimbursements, closing balances, savings, reconcile).

## 0.5.4 — 2026-08-24

### Added
- Ask a question can walk through using Tidewater (import, goals, Expenses, Forecast, Reimbursable), not only the numbers.

## 0.5.3 — 2026-08-24

### Fixed
- Ask a question can see Reimbursable-tab actuals by bucket and month, so that section is not only a held-out footnote on the Budget tab.

## 0.5.2 — 2026-08-24

### Fixed
- Ask a question can see Forecast lookback spend by category and month, so a historical question is not limited to the period on the Budget tab.

## 0.5.1 — 2026-08-24

### Fixed
- Ask a question is available from the expenses screen header, so chat is not trapped behind that overlay.

## 0.5.0 — 2026-08-24

### Added
- Ask a question can use a compact spending and forecast snapshot while expense tracking is unlocked (plan vs actual, household vs vacation, overlay vs calendar vs typical-month plan). Locked and public builds stay plan-only. The vault and ledger never go to chat.

### Changed
- Help and cloud acknowledgement no longer claim chat can analyze spending patterns. Cloud still sends a compact summary, not the vault.

## 0.4.4 — 2026-08-24

### Added
- Future month cards list what makes up the Forecast column (every-month lines, then seasonal and annual that land that month, then pins), and a collapsed remainder list for what is still in the overlay.

## 0.4.3 — 2026-08-24

### Added
- Forecast category cards can override type, and typical months when the line is seasonal or annual, so a cost like gas can sit on the calendar without pinning it on top of the plan.

## 0.4.2 — 2026-08-24

### Changed
- Current-month forecast finishes established irregular lines toward “when it is present” once they have posted this month, and lists those leftovers on the month card.

## 0.4.1 — 2026-08-24

### Changed
- Reimbursable matching is the whole family: `Reimbursable: Healthcare Account` (and similar) is enough. The generic parent tag is no longer required, and leftover parent-only rows show up in month-end tidy.

## 0.4.0 — 2026-08-24

### Added
- Forecast tab (inside unlocked expense tracking): household goal coverage at a 9-of-10 bar, sealed monthly snapshots, and last-month variance with a reconstructed label when no snapshot was stored

## 0.3.4 — 2026-07-30

### Fixed
- Transaction import review appears immediately on the welcome screen (it used to wait until a budget was already open)

## 0.3.3 — 2026-07-30

### Added
- Progress bar while importing large files (reading, then averaging Monarch transactions)

## 0.3.2 — 2026-07-30

### Added
- Desktop / home-screen icon set (PNG + Apple touch icon + macOS `.icns`)
- Installable Mac app at `dist-native/Tidewater.app` (`npm run app:mac`) — opens the live PWA in an app window
- Stronger PWA manifest for installing Tidewater on Mac and iPad

## 0.3.1 — 2026-07-29

### Added
- **Restore a full backup** under Your data (JSON), so export and restore sit together; welcome Import also accepts `.json`

## v0.3.0 — 2026-07-29

- CR-16: Add a help feature

Versions follow [semver](https://semver.org): **MAJOR.MINOR.PATCH**.
Release notes start here — earlier work lived in the initial 0.1.0 commit without a changelog.

## 0.2.4 — 2026-07-29

### Added
- Help button in the header and a dedicated Help modal with guidance on budget setup, expense sliders, goals, CSV/Monarch importing, chat assistant, and data privacy

## 0.2.3 — 2026-07-29

### Added
- Chat history is kept on this device (IndexedDB) and restored when you reopen the assistant; **Clear** removes it, and **Erase my data** clears it with the budget

## 0.2.2 — 2026-07-29

### Fixed
- A blank-looking page after a hard reload: if the browser's storage does not answer, Tidewater now opens anyway after a few seconds and says that nothing will be saved, instead of waiting forever on “Opening your budget…”

## 0.2.1 — 2026-07-29

### Added
- Version number after the Tidewater name; tap or click it to read this changelog

## 0.2.0 — 2026-07-29

### Added
- Custom goals via **Something else**: name the goal, then add it to the list
- Version tracking (`package.json`, `CHANGELOG.md`, shown under Your data)

### Fixed / improved (carried from 0.1.x work)
- Per-goal time scales (1 / 5 / 10 / 25 / 35 years), two cards side-by-side
- Stable expense slider baselines and whole-dollar amount entry (no leading-zero glitch)
- Goal contribution/rate steppers with direct entry
- Recommended Anthropic models with relative cost guidance
