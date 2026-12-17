/**
 * Sanity check for the expense tracking module's engine: encryption, the
 * Monarch parser, and the import pipeline.
 * Usage: npm run check:etm
 *
 * Runs against Node's Web Crypto — the same API the browser provides — so the
 * guarantees the module rests on can be checked without a browser. No personal
 * data is involved: the sanitized fixture and the values invented here are all
 * it ever reads.
 *
 * The storage layer needs IndexedDB and so is exercised in the browser instead.
 */
import { readFileSync } from 'node:fs'
import { groupForCategory } from '../src/lib/categories.ts'
import {
  aggregate,
  compareToBudget,
  dashboardActuals,
  filterTransactions,
  NO_TAG,
  isEmpty,
  isReimbursable,
  noFilters,
  runningTotals,
  sumOf,
  type BudgetComparison,
} from '../src/lib/etm/aggregate.ts'
import { bucketOf } from '../src/lib/etm/tags.ts'
import {
  monthKeys,
  monthPeriod,
  monthsInPeriod,
  rangePeriod,
  ytdPeriod,
} from '../src/lib/etm/period.ts'
import {
  PBKDF2_ITERATIONS,
  deriveKey,
  open,
  randomSalt,
  seal,
  sealSentinel,
  sentinelMatches,
} from '../src/lib/etm/crypto.ts'
import {
  decodeVaultBackup,
  encodeVaultBackup,
  isEtmVaultBackup,
} from '../src/lib/etm/storage/backup.ts'
import { DEFAULT_CONFIG, withBucketSetting, withDefaults } from '../src/lib/etm/config.ts'
import {
  asFingerprint,
  isCsvName,
  isNewerExport,
  pickNewestCsv,
  canWatchExportFolder,
  folderNameFromPath,
  watchFolderLabel,
} from '../src/lib/etm/watchFolder.ts'
import {
  closedPlanTrend,
  planSpendAtClose,
  withPlanAtClose,
} from '../src/lib/etm/closedPlan.ts'
import { findUnmatchedAccounts, planImport } from '../src/lib/etm/importer.ts'
import {
  StatementFormatError,
  parseStatementCsv,
  parseStatementDate,
} from '../src/lib/etm/statement.ts'
import {
  balanceAnchors,
  closingBalanceOf,
  isReadable,
  matchStatementFiles,
  parseStatementFileName,
  reviewRows,
  scanStatementNames,
  slugifyLabel,
  snapshotFor,
} from '../src/lib/etm/statementFolder.ts'
import {
  computeSavings,
  reimbursementTiming,
  withReimbursementTiming,
  withTransferAdjustments,
  dayBefore,
  findUntidy,
  latestSnapshot,
  reconcile,
  reimbursementPivot,
  type Reconciliation,
} from '../src/lib/etm/workflow.ts'
import { createManualTransaction } from '../src/lib/etm/manual.ts'
import { MonarchFormatError, parseMonarchCsv } from '../src/lib/etm/monarch.ts'
import type { Account, BalanceSnapshot, ReconciliationRecord, Transaction } from '../src/lib/etm/types.ts'
import { backupFileName, parseTidewaterBackup, serializeTidewaterBackup } from '../src/lib/backup.ts'
import { settleUp } from '../src/lib/etm/settleUp.ts'
import { reimbursableCsv } from '../src/lib/etm/reimbursableExport.ts'
import { asFreshness, compareFreshness, deviceName, digest, freshnessInBackup, noteData } from '../src/lib/etm/freshness.ts'
import { monthPeriod } from '../src/lib/etm/period.ts'
import type { Budget, GroupId } from '../src/lib/types.ts'
import { latestTdRead, monarchInUse, weeklySteps } from '../src/lib/etm/routine.ts'
import { cardOwedAtMonthEnd, checkKey, monthEndSteps, pendingAtMonthEnd, reimbursementsByAccount } from '../src/lib/etm/monthEnd.ts'
import type { ImportBatch } from '../src/lib/etm/types.ts'
import { easywebBalanceNote } from '../src/lib/etm/pending.ts'
import { IDLE_LOCK_MS, REMEMBER_MS, idleExpired, rememberedStillValid } from '../src/lib/etm/lockTimes.ts'

let failures = 0

function check(label: string, passed: boolean, detail = '') {
  console.log(`  ${passed ? 'ok  ' : 'FAIL'}  ${label}${detail ? `  — ${detail}` : ''}`)
  if (!passed) failures++
}

/** Money compared to the cent, so summing floats never fails a check. */
const round = (n: number) => Math.round(n * 100) / 100

const KEY = 'correct horse battery staple'
const WRONG_KEY = 'correct horse battery stapl'

console.log('=== Key derivation ===')

const salt = randomSalt()
const started = Date.now()
const key = await deriveKey(KEY, salt)
const derivationMs = Date.now() - started
check('derives an AES-GCM key', key.algorithm.name === 'AES-GCM')
check('key is non-extractable', key.extractable === false)
check(
  'derivation is deliberately slow',
  derivationMs >= 50,
  `${PBKDF2_ITERATIONS.toLocaleString()} iterations in ${derivationMs} ms`,
)

const sameKey = await deriveKey(KEY, salt)
const sameSalt = await seal(sameKey, 'shared')
check('same key and salt decrypt each other', (await open(key, sameSalt)) === 'shared')

const otherSalt = randomSalt()
check('two salts differ', Buffer.compare(Buffer.from(salt), Buffer.from(otherSalt)) !== 0)

console.log('\n=== Round trip ===')

const record = {
  id: 'txn-0001',
  date: '2026-03-14',
  merchant: 'Invented Grocery Co',
  amount: -42.5,
  currency: 'CAD',
  tags: ['fixture'],
}
const sealed = await seal(key, record)
const reopened = await open<typeof record>(key, sealed)
check('a record survives encrypt then decrypt', JSON.stringify(reopened) === JSON.stringify(record))
check('the ciphertext does not contain the plaintext', !bytesContain(sealed.data, 'Invented Grocery Co'))
check('the IV is 96 bits', sealed.iv.length === 12)

const again = await seal(key, record)
check('the same value seals under a fresh IV', Buffer.compare(Buffer.from(sealed.iv), Buffer.from(again.iv)) !== 0)
check(
  'identical input produces different ciphertext',
  Buffer.compare(Buffer.from(sealed.data), Buffer.from(again.data)) !== 0,
)

console.log('\n=== Tamper detection ===')

const tampered = { iv: sealed.iv, data: Uint8Array.from(sealed.data) }
tampered.data[0] ^= 0xff
check('a flipped byte is rejected', await throws(() => open(key, tampered)))

const wrongIv = { iv: randomIv(), data: sealed.data }
check('a swapped IV is rejected', await throws(() => open(key, wrongIv)))

console.log('\n=== Sentinel (key verification) ===')

const sentinel = await sealSentinel(key)
check('the right key opens the sentinel', await sentinelMatches(key, sentinel))

const wrong = await deriveKey(WRONG_KEY, salt)
check('a near-miss key does not', !(await sentinelMatches(wrong, sentinel)))

const rightKeyWrongSalt = await deriveKey(KEY, otherSalt)
check('the right key with another salt does not', !(await sentinelMatches(rightKeyWrongSalt, sentinel)))
check('a wrong key reports rather than throws', (await sentinelMatches(wrong, sentinel)) === false)

// ---------------------------------------------------------------------------
// Import pipeline
// ---------------------------------------------------------------------------

const FIXTURE = 'public/sample/monarch-fixture.csv'
const fixture = readFileSync(FIXTURE, 'utf8')

console.log('\n=== Monarch parser ===')

const parsed = parseMonarchCsv(fixture)
check('reads the fixture', parsed.rows.length > 0, `${parsed.rows.length} rows`)
check('drops nothing unexpectedly', parsed.skipped === 0, `${parsed.skipped} skipped`)
check(
  'a missing column is refused with a helpful error',
  await refusesHeader('Date,Merchant,Amount\n2025-01-01,Somewhere,-1.00\n', ['Category', 'Account']),
)

console.log('\n=== Account matching ===')

const accounts: Account[] = [
  account('Everyday spending', 'chequing', 'CAD', 'Chequing (...1001)', { funding: true, float: 500 }),
  account('Rainy day', 'savings', 'CAD', 'Savings (...2002)', { savingsDestination: true }),
  account('Blue card', 'credit', 'CAD', 'Visa (...4242)', { mainCard: true }),
  account('Pocket cash', 'chequing', 'CAD', 'Cash'),
  account('Travel card', 'credit', 'USD', 'US Card (...7788)', { excludedFromBudget: true }),
]

const unmatched = findUnmatchedAccounts(parsed.rows, [])
check('an empty registry leaves every account unmatched', unmatched.length === accounts.length, unmatched.map((u) => u.monarchName).join(', '))
check('a full registry leaves none unmatched', findUnmatchedAccounts(parsed.rows, accounts).length === 0)
check(
  'unmatched accounts are reported with row counts',
  unmatched.every((u) => u.rows > 0 && u.sample !== ''),
)

const partial = findUnmatchedAccounts(parsed.rows, accounts.slice(0, 3))
check('a partial registry reports only what is missing', partial.length === 2, partial.map((u) => u.monarchName).join(', '))

console.log('\n=== First import ===')

const first = await planImport(fixture, { fileName: 'fixture.csv', accounts, existing: new Map() })
check('every row becomes a transaction', first.added.length === parsed.rows.length, `${first.added.length} added`)
check('nothing is updated on a first import', first.updated.length === 0)
check('nothing is unchanged on a first import', first.unchanged === 0)
check('the date range is read off the file', first.firstDate === '2025-01-01' && first.lastDate === '2025-12-30', `${first.firstDate} to ${first.lastDate}`)
check('months are chunked', first.months.length === 12, first.months.join(' '))

console.log('\n=== Categorization (the existing group rules) ===')

const byCategory = new Map<string, Transaction>()
for (const t of first.added) if (!byCategory.has(t.category)) byCategory.set(t.category, t)

const EXPECTED_GROUPS: Array<[string, GroupId]> = [
  ['Rent', 'home'],
  ['Groceries', 'food'],
  ['Gas', 'transport'],
  ['Fitness', 'health'],
  ['Software', 'personal'],
  ['Airfare', 'joy'],
  ['Pets', 'family'],
  ['Bank Fees', 'financial'],
  ['Charity', 'future'],
  ['Office Supplies', 'other'],
]
for (const [category, expected] of EXPECTED_GROUPS) {
  const found = byCategory.get(category)
  check(`${category} → ${expected}`, found?.groupId === expected, found ? `got ${found.groupId}` : 'category missing from fixture')
}

check(
  'category spelling is kept verbatim',
  first.added.some((t) => t.category === 'GROCERIES') && first.added.some((t) => t.category === 'Groceries'),
)

console.log('\n=== Internal movements ===')

const INTERNAL_CATEGORIES = new Set(['Transfer', 'Credit Card Payment'])
const flaggedInternal = first.added.filter((t) => t.internal)
check(
  'transfers and card payments are flagged',
  flaggedInternal.every((t) => INTERNAL_CATEGORIES.has(t.category)),
  `${flaggedInternal.length} rows`,
)
check(
  'nothing else is flagged',
  first.added.every((t) => t.internal === INTERNAL_CATEGORIES.has(t.category)),
)
check('the flag count matches the plan', first.internal === flaggedInternal.length)

console.log('\n=== Currency (no conversion, ever) ===')

const usd = first.added.filter((t) => t.monarchAccount === 'US Card (...7788)')
check('USD rows are marked USD', usd.length > 0 && usd.every((t) => t.currency === 'USD'), `${usd.length} rows`)
check(
  'every other row stays CAD',
  first.added.filter((t) => t.monarchAccount !== 'US Card (...7788)').every((t) => t.currency === 'CAD'),
)

console.log('\n=== Identity and dedup ===')

const ids = new Set(first.added.map((t) => t.id))
check('every id is distinct', ids.size === first.added.length, `${ids.size} of ${first.added.length}`)

const sameDay = first.added.filter((t) => t.date === '2025-12-30' && t.merchant === 'Corner Bean')
check('identical rows in one file stay distinct', sameDay.length === 2 && sameDay[0]!.id !== sameDay[1]!.id)

const reparsed = await planImport(fixture, { fileName: 'fixture.csv', accounts, existing: new Map() })
check(
  'ids are stable across a fresh parse',
  reparsed.added.every((t, i) => t.id === first.added[i]!.id),
)

const stored = new Map(first.added.map((t) => [t.id, t]))
const second = await planImport(fixture, { fileName: 'fixture.csv', accounts, existing: stored })
check('importing the same file twice adds nothing', second.added.length === 0)
check('importing the same file twice updates nothing', second.updated.length === 0)
check('every row is recognised as already stored', second.unchanged === parsed.rows.length, `${second.unchanged} unchanged`)

console.log('\n=== Re-import after editing in Monarch ===')

const edited = fixture.replace(
  '2025-12-29,Skyway Air,Airfare,Visa (...4242),SKYWAY AIR,Client trip,-410.00,Reimbursable,Alex,',
  '2025-12-29,Skyway Air,Travel,Visa (...4242),SKYWAY AIR,Client trip,-410.00,"Reimbursable,Travel",Alex,Yes',
)
check('the fixture line to edit was found', edited !== fixture)

const third = await planImport(edited, { fileName: 'fixture.csv', accounts, existing: stored })
check('a re-categorized row is an update, not a duplicate', third.added.length === 0 && third.updated.length === 1)
check('the rest are still recognised', third.unchanged === parsed.rows.length - 1)

const change = third.updated[0]
check('the id survived the edit', change?.next.id === change?.previous.id)
check('the new category is taken', change?.next.category === 'Travel', change?.next.category)
check('the new tag is taken', change?.next.tags.join(',') === 'Reimbursable,Travel', change?.next.tags.join(','))
check('the reviewed flag is taken', change?.next.reviewed === true)
check('the group is re-derived', change?.next.groupId === groupForCategory('Travel'))
check('a tag-only edit is enough to count as changed', await tagEditIsAnUpdate())

console.log('\n=== Backup file names ===')
const oct26 = new Date(2026, 9, 26, 21, 30)
check('a full backup is named tidewater-backup-<local day and time>', /^tidewater-backup-2026-10-26-\d{4}\.json$/.test(backupFileName(true, oct26)), backupFileName(true, oct26))
check('a plan-only backup says so in its name', /^tidewater-plan-only-2026-10-26-\d{4}\.json$/.test(backupFileName(false, oct26)))
check(
  'the time is local and 24-hour, so names sort in order',
  backupFileName(true, new Date(2026, 9, 28, 20, 22)) === 'tidewater-backup-2026-10-28-2022.json' &&
    backupFileName(true, new Date(2026, 9, 28, 9, 5)) < backupFileName(true, new Date(2026, 9, 28, 20, 22)),
)

console.log('\n=== Rows Monarch no longer has ===')

check('a re-import of the same file finds nothing stale', (second.stale ?? []).length === 0)
// A pending charge stored last week, re-dated by Monarch when it posted: the
// posted version is in the file, the pending one is not.
const posted = first.added.find((t) => t.date > first.firstDate && t.date < first.lastDate)!
const pending = { ...posted, id: 'pending-copy', date: first.lastDate, category: 'Miscellaneous' }
const withPending = new Map(stored).set(pending.id, pending)
const shadow = { ...posted, id: 'td-copy', source: 'td' as const }
const handEntered = { ...posted, id: 'manual-copy', source: 'manual' as const }
const onFirstDay = { ...posted, id: 'first-day-copy', date: first.firstDate }
const beforeFile = { ...posted, id: 'older-copy', date: '2000-01-01' }
for (const row of [shadow, handEntered, onFirstDay, beforeFile]) withPending.set(row.id, row)
const fifth = await planImport(fixture, { fileName: 'fixture.csv', accounts, existing: withPending })
check('the pending copy is found stale', (fifth.stale ?? []).map((t) => t.id).join(',') === 'pending-copy', (fifth.stale ?? []).map((t) => t.id).join(','))
check('TD and manual rows are never stale', !(fifth.stale ?? []).some((t) => t.source !== 'monarch'))
check('rows on the first day or before the file are left alone', !(fifth.stale ?? []).some((t) => t.date <= first.firstDate))
check('nothing stale is removed unless chosen', (fifth.removed ?? []).length === 0)

console.log('\n=== Monarch ids ===')

const withIds = (rows: string[]) =>
  ['Date,Merchant,Category,Account,Original Statement,Notes,Amount,Tags,Owner,Reviewed,Id', ...rows].join('\n')
const pendingWeek = withIds([
  '2025-12-29,Corner Bean,Restaurants,Visa (...4242),CORNER BEAN,,-6.00,,Alex,,M-1',
  "2025-12-30,Fuel Stop,Gas,Visa (...4242),FUEL STOP'S,,-60.00,,Alex,,M-2",
])
const postedWeek = withIds([
  '2025-12-29,Corner Bean,Restaurants,Visa (...4242),CORNER BEAN,,-6.00,,Alex,,M-1',
  '2025-12-31,Fuel Stop,Gas,Visa (...4242),FUEL STOPS,,-60.00,,Alex,,M-2',
])
const week1 = await planImport(pendingWeek, { fileName: 'a.csv', accounts, existing: new Map() })
check("Monarch's id is kept on the row", week1.added.every((t) => t.externalId?.startsWith('M-')))
const afterWeek1 = new Map(week1.added.map((t) => [t.id, t]))
const week2 = await planImport(postedWeek, { fileName: 'b.csv', accounts, existing: afterWeek1 })
check('a re-dated, re-worded charge is an update, not a new row', week2.added.length === 0 && week2.updated.length === 1 && week2.moved === 1)
check('the update carries the posted date', week2.updated[0]?.next.date === '2025-12-31')
check('the pending copy is not left stale', (week2.stale ?? []).length === 0)
const legacy = new Map(week1.added.map((t) => { const { externalId: _drop, ...rest } = t; return [t.id, rest as Transaction] }))
const relink = await planImport(pendingWeek, { fileName: 'a.csv', accounts, existing: legacy })
check('rows stored before ids were kept are linked quietly', relink.updated.length === 0 && relink.unchanged === 2 && (relink.linked ?? []).length === 2)
const noIds = await planImport(postedWeek.replace(/,Id$/m, '').replace(/,M-\d$/gm, ''), { fileName: 'c.csv', accounts, existing: afterWeek1 })
check('without an Id column the old behaviour stands', noIds.added.length === 1 && (noIds.stale ?? []).length === 1)

console.log('\n=== Manual entries ===')

const cash = createManualTransaction(
  {
    date: '2025-12-15',
    merchant: 'Farmers market',
    category: 'Groceries',
    amount: 24,
    spend: true,
    notes: 'cash',
    tags: [],
    owner: 'Sam',
  },
  accounts[3]!,
)
check('a manual entry is signed as spending', cash.amount === -24)
check('a manual entry takes its account currency', cash.currency === 'CAD')
check('a manual entry is grouped by the same rules', cash.groupId === 'food')
check('a manual entry is marked manual', cash.source === 'manual')

// Same id as a stored monarch row, to prove the guard rather than rely on
// generated ids never colliding.
const disguised = new Map(stored)
const victim = first.added.find((t) => t.category === 'Groceries')!
disguised.set(victim.id, { ...victim, source: 'manual', category: 'Cash groceries' })
const fourth = await planImport(fixture, { fileName: 'fixture.csv', accounts, existing: disguised })
check(
  'an import never overwrites a manual row',
  fourth.updated.every(({ previous }) => previous.source !== 'manual'),
)

// ---------------------------------------------------------------------------
// Periods and aggregation
// ---------------------------------------------------------------------------

console.log('\n=== Periods ===')

const december = monthPeriod('2025-12')
check('a month runs to its last day', december.start === '2025-12-01' && december.end === '2025-12-31')
check('February knows its length', monthPeriod('2024-02').end === '2024-02-29')
check('one month is one month of plan', monthsInPeriod(december) === 1)
check('year to date counts calendar months', monthsInPeriod(ytdPeriod('2025-08-12')) === 8, `${monthsInPeriod(ytdPeriod('2025-08-12'))}`)
check('a range across a year boundary counts through', monthsInPeriod(rangePeriod('2024-11-15', '2025-02-03')) === 4)
check('a reversed range is put right', rangePeriod('2025-05-01', '2025-01-01').start === '2025-01-01')
check('month keys cover the period', monthKeys(rangePeriod('2024-11-15', '2025-02-03')).join(' ') === '2024-11 2024-12 2025-01 2025-02')

console.log('\n=== December actuals ===')

const all = first.added
const dec = aggregate(all, december)

check('internal movements are set aside', dec.internal === 4, `${dec.internal}`)
check('everything else is counted', dec.counted === 27, `${dec.counted}`)
check('income is summed', round(dec.income.CAD) === 6062.4, `${round(dec.income.CAD)}`)
check('spending is summed', round(dec.spend.CAD) === 3060.48, `${round(dec.spend.CAD)}`)
check('USD is kept apart from CAD', round(dec.spend.USD) === 30, `${round(dec.spend.USD)}`)
check('no transfer leaked into a total', round(dec.income.CAD) !== 6262.4 && round(dec.spend.CAD) !== 4270.48)

const EXPECTED_GROUP_SPEND: Array<[GroupId, number]> = [
  ['home', 1930],
  ['joy', 161.98],
  ['food', 406.5],
  ['transport', 318],
  ['personal', 120],
  ['health', 70],
  ['future', 50],
  ['financial', 4],
]
for (const [groupId, expected] of EXPECTED_GROUP_SPEND) {
  const actual = round(dec.byGroup.get(groupId)?.spend.CAD ?? 0)
  check(`${groupId} spent ${expected}`, actual === expected, `${actual}`)
}
check(
  'group totals add up to the whole',
  round([...dec.byGroup.values()].reduce((s, g) => s + g.spend.CAD, 0)) === round(dec.spend.CAD),
)
check(
  'a USD-only category reports no CAD',
  dec.byGroup.get('personal')?.categories.some((c) => c.label === 'Software' && c.spend.CAD === 0 && c.spend.USD === 30),
)

console.log('\n=== Reimbursables are held out of the budget ===')

// December holds three: two untagged beyond the marker, and one carrying two
// bucket tags at once.
check('they are counted apart', dec.reimbursable.count === 3, `${dec.reimbursable.count}`)
check('their total is kept', round(dec.reimbursable.spend.CAD) === 550, `${round(dec.reimbursable.spend.CAD)}`)
check('in their own currencies', round(dec.reimbursable.spend.USD) === 24, `${round(dec.reimbursable.spend.USD)}`)
check('none of it reached the budget', round(dec.spend.CAD) === 3060.48 && round(dec.spend.USD) === 30)
check(
  'the group they were charged to does not carry them',
  round(dec.byGroup.get('joy')?.spend.CAD ?? 0) === 161.98,
  `${round(dec.byGroup.get('joy')?.spend.CAD ?? 0)}`,
)
check(
  'a reimbursable category vanishes from the comparison entirely',
  !dec.categories.some((c) => c.label === 'Airfare'),
)
check(
  'a category with one of each keeps only the budget row',
  dec.categories.find((c) => c.label === 'Software')?.count === 1,
  `${dec.categories.find((c) => c.label === 'Software')?.count}`,
)

check('the tie-out holds in CAD', round(dec.totalOut.CAD) === 3610.48, `${round(dec.totalOut.CAD)}`)
check('the tie-out holds in USD', round(dec.totalOut.USD) === 54, `${round(dec.totalOut.USD)}`)

const BUCKETS = dec.reimbursable.buckets
check('several tags become one bucket', BUCKETS[0]?.label === 'Chris Personal + Healthcare', BUCKETS[0]?.label)
check('a bucket keeps its own subtotal', round(BUCKETS[0]?.spend.CAD ?? 0) === 140)
check('untagged reimbursables gather, and sort last', BUCKETS.at(-1)?.label === 'No bucket' && BUCKETS.at(-1)?.count === 2)
check(
  'the buckets add back up to the total',
  round(BUCKETS.reduce((s, b) => s + b.spend.CAD, 0)) === round(dec.reimbursable.spend.CAD) &&
    BUCKETS.reduce((s, b) => s + b.count, 0) === dec.reimbursable.count,
)

// Who paid decides who is owed: a family account is owed it back; an account
// kept out of the budget (a personal card) settles it directly.
{
  const base = { id: '', date: '2025-12-10', merchant: 'Shop', originalStatement: 'SHOP', notes: '', currency: 'CAD' as const, monarchAccount: '', category: 'Chris personal', groupId: 'personal' as const, internal: false, owner: '', reviewed: false, source: 'monarch' as const, importBatchId: 'b' }
  const familyCharge = { ...base, id: 'f', accountId: 'family', amount: -60, tags: ['Reimbursable: Chris Personal'] }
  const ownCardCharge = { ...base, id: 'o', accountId: 'own-card', amount: -40, tags: ['Reimbursable: Chris Personal'] }
  const split = aggregate([familyCharge, ownCardCharge], dec.period, { excludeAccountIds: new Set(['own-card']), reimbursableTag: 'Reimbursable' })
  const bucket = split.reimbursable.buckets[0]
  check('a family-paid advance is owed back', round(bucket?.owed.CAD ?? 0) === 60, String(bucket?.owed.CAD))
  check('an advance on an account kept out of the budget is not owed', round(bucket?.own.CAD ?? 0) === 40, String(bucket?.own.CAD))
  check('owed and own add up to the bucket', round((bucket?.owed.CAD ?? 0) + (bucket?.own.CAD ?? 0)) === round(bucket?.spend.CAD ?? 0))
  check('and the totals split the same way', round(split.reimbursable.owed.CAD) === 60 && round(split.reimbursable.own.CAD) === 40)
}

console.log('\n=== Settling up a month ===')
{
  const acct = (id: string, kind: Account['kind'], excludedFromBudget: boolean) =>
    ({ id, nickname: id, kind, currency: 'CAD', monarchName: id, funding: false, mainCard: false, savingsDestination: false, excludedFromBudget }) as Account
  // Cards the funding account pays in full: advances on them are reimbursed.
  const accts = [{ ...acct('Aeroplan', 'credit', false), mainCard: true }, { ...acct('Costco', 'credit', false), mainCard: true }, acct('Own card', 'credit', true), acct('Own bank', 'chequing', true)]
  const row = (id: string, accountId: string, date: string, amount: number, tag: string) =>
    ({ id, accountId, date, amount, tags: [`Reimbursable: ${tag}`], merchant: id, originalStatement: id, notes: '', currency: 'CAD', monarchAccount: '', category: 'x', groupId: 'personal', internal: false, owner: '', reviewed: false, source: 'monarch', importBatchId: 'b' }) as Transaction
  const rows = [
    row('minds', 'Aeroplan', '2026-10-23', -67.78, 'Chris Personal'),
    row('costco', 'Costco', '2026-10-09', -29.91, 'Chris Personal'),
    row('late', 'Aeroplan', '2026-10-29', -10, 'Vicki Personal'),
    row('sept-late', 'Aeroplan', '2026-09-29', -5, 'Vicki Personal'),
    row('sept-early', 'Aeroplan', '2026-09-20', -99, 'Vicki Personal'),
    row('artdoc', 'Own card', '2026-10-07', -72.88, 'Chris Business'),
    row('etfr', 'Own bank', '2026-10-02', -70.5, 'Chris Personal'),
  ]
  const s1 = settleUp(rows, accts, '2026-10', { '2026-09': '2026-09-26', '2026-10': '2026-10-27' }, 'Reimbursable')
  const line = (lines: { account: Account; amount: number }[], id: string) => lines.find((l) => l.account.id === id)?.amount ?? 0
  check('advances up to the reimbursement day are covered', line(s1.coveredByAccount, 'Aeroplan') === 67.78 && line(s1.coveredByAccount, 'Costco') === 29.91)
  check('later ones are still to reimburse, by the account that paid', line(s1.owedByAccount, 'Aeroplan') === 15, String(line(s1.owedByAccount, 'Aeroplan')))
  check('what was open after last month’s day carries in', s1.owedRows.some((r) => r.transaction.id === 'sept-late' && r.state === 'carried'))
  check('but what last month’s reimbursement covered does not', !s1.owedRows.some((r) => r.transaction.id === 'sept-early'))
  check('own-account advances are listed by account, not owed', line(s1.ownByAccount, 'Own card') === 72.88 && line(s1.ownByAccount, 'Own bank') === 70.5)
  const noDay = settleUp(rows, accts, '2026-10', undefined, 'Reimbursable')
  check('with no day recorded, everything this month is still to reimburse', line(noDay.owedByAccount, 'Aeroplan') === 77.78 && noDay.coveredByAccount.length === 0)

  const usd = { ...row('usd', 'Aeroplan', '2026-10-12', -20, 'Vacation Account'), currency: 'USD' as const }
  const refund = { ...row('refund', 'Costco', '2026-10-14', 5.25, 'Chris Personal'), merchant: '=cmd', notes: 'said "thanks", ok' }
  const plain = { ...row('plain', 'Aeroplan', '2026-10-15', -3, 'x'), tags: ['Groceries'] }
  const out = reimbursableCsv([...rows, usd, refund, plain], accts, monthPeriod('2026-10'), 'Reimbursable', { '2026-10': '2026-10-27' })
  const csvLines = out.csv.trim().split('\r\n')
  const lineFor = (start: string) => csvLines.find((l) => l.startsWith(start)) ?? ''
  check('the export lists every reimbursable row in the month, on all accounts and currencies', out.count === 7, String(out.count))
  check('the export leaves out untagged rows and other months', !out.csv.includes('plain') && !out.csv.includes('sept-'))
  check('a covered family advance is marked covered', lineFor('2026-10-23').endsWith(',Covered 2026-10-27,,minds') && lineFor('2026-10-23').includes(',67.78,CAD,Funding account or main card (owed back),'))
  check('a later one is still to reimburse', lineFor('2026-10-29').includes(',Still to reimburse,'))
  check('own-account rows say so and carry no reimbursement state', lineFor('2026-10-07').includes(',72.88,CAD,Other account (not owed),,'))
  check('USD rows are included with their currency', lineFor('2026-10-12').includes(',20.00,USD,Funding account or main card (owed back),,'))
  check('a refund is negative, quotes and formulas are escaped', lineFor('2026-10-14').includes(",'=cmd,") && lineFor('2026-10-14').includes(',-5.25,') && lineFor('2026-10-14').includes('"said ""thanks"", ok"'))
}

check('the marker is matched however it is typed', isReimbursable({ tags: ['  reimbursABLE '] } as never, 'Reimbursable'))
check(
  'a sub-tag alone is enough',
  isReimbursable({ tags: ['Reimbursable: Healthcare Account'] } as never, 'Reimbursable'),
)
check(
  'spacing around the colon is ignored',
  isReimbursable({ tags: ['reimbursable :  annual fees account'] } as never, 'Reimbursable'),
)
check('an unrelated tag is not', !isReimbursable({ tags: ['Travel'] } as never, 'Reimbursable'))
check('a bucket never includes the marker itself', !BUCKETS.some((b) => b.tags.some((t) => t.toLowerCase() === 'reimbursable')))
check(
  'the bucket is the name after the colon',
  bucketOf({ tags: ['Reimbursable: Eric Condo Costs'] } as never, 'Reimbursable').join() ===
    'Eric Condo Costs',
)
check(
  'the older parent-plus-name tagging still buckets the name',
  bucketOf({ tags: ['Reimbursable', 'Alex'] } as never, 'Reimbursable').join() === 'Alex',
)

const subOnly = tx('sub-only', '2025-12-19', 'acct-everyday', -50, {
  tags: ['Reimbursable: Healthcare Account'],
  category: 'Pharmacy',
  groupId: 'health',
})
const withSubTag = aggregate([...all, subOnly], december)
check(
  'a Reimbursable: … tag holds the row out without the parent',
  withSubTag.reimbursable.count === dec.reimbursable.count + 1,
  `${withSubTag.reimbursable.count}`,
)
check(
  'and the bucket is named for the account',
  withSubTag.reimbursable.buckets.some((b) => b.label === 'Healthcare Account' && b.count === 1),
  withSubTag.reimbursable.buckets.map((b) => b.label).join(', '),
)

// The tag is the user's to choose, so nothing may assume the default.
const renamed = aggregate(all, december, { reimbursableTag: 'Healthcare' })
check('a different tag moves the line', renamed.reimbursable.count === 1, `${renamed.reimbursable.count}`)
check('and the default stops being special', round(renamed.spend.CAD) === 3470.48, `${round(renamed.spend.CAD)}`)
check(
  'the bucket is then whatever else is there',
  renamed.reimbursable.buckets[0]?.label === 'Chris Personal + Reimbursable',
  renamed.reimbursable.buckets[0]?.label,
)

check(
  'a period with none of them ties out trivially',
  isEmpty(aggregate(all, monthPeriod('2025-04')).reimbursable.spend) &&
    round(aggregate(all, monthPeriod('2025-04')).totalOut.CAD) ===
      round(aggregate(all, monthPeriod('2025-04')).spend.CAD),
)

console.log('\n=== What the dashboard is handed ===')

// The dashboard's group modal lists these without any ETM code of its own,
// so the shape it receives is worth pinning down.
const handed = dashboardActuals(dec, 'December 2025')
check('the period is named for the dashboard', handed.label === 'December 2025')
check('group totals survive the handover', round(handed.byGroup.get('home')?.CAD ?? 0) === 1930)

const homeCategories = handed.categoriesByGroup.get('home') ?? []
const EXPECTED_HOME: Array<[string, number, number]> = [
  ['Rent', 1650, 1],
  ['Utilities', 140, 1],
  ['Internet', 85, 1],
  ['Phone', 55, 1],
]
check('a group arrives broken into its categories', homeCategories.length === 4, `${homeCategories.length}`)
for (const [name, spend, count] of EXPECTED_HOME) {
  const found = homeCategories.find((c) => c.name === name)
  check(`${name} is ${spend} over ${count}`, round(found?.spend.CAD ?? 0) === spend && found?.count === count, `${round(found?.spend.CAD ?? 0)}`)
}
check(
  'the categories add back up to the group',
  round(homeCategories.reduce((s, c) => s + c.spend.CAD, 0)) === 1930,
)
check(
  'categories are ordered largest first',
  homeCategories.map((c) => c.name).join(' ') === 'Rent Utilities Internet Phone',
)
check(
  'a USD-only category keeps its own currency across the handover',
  handed.categoriesByGroup.get('personal')?.some((c) => c.name === 'Software' && c.spend.CAD === 0 && c.spend.USD === 30),
)
check(
  'reimbursables are named for the dashboard, never folded in',
  round(handed.reimbursable.CAD) === 550 && round(handed.spend.CAD) === 3060.48,
)

console.log('\n=== Netting and exclusions ===')

// April holds a refund posted back to the category it came from.
const april = aggregate(all, monthPeriod('2025-04'))
const restaurants = april.byGroup.get('joy')?.categories.find((c) => c.label === 'Restaurants')
check('a refund nets against its own category', round(restaurants?.spend.CAD ?? 0) === 68, `${round(restaurants?.spend.CAD ?? 0)}`)
check('a refund is not counted as income', !april.categories.some((c) => c.label === 'Restaurants' && c.isIncome))

const usdAccount = accounts[4]!
const withoutUsd = aggregate(all, december, { excludeAccountIds: new Set([usdAccount.id]) })
check('an excluded account leaves the totals', withoutUsd.spend.USD === 0)
check('excluding one account leaves the others alone', round(withoutUsd.spend.CAD) === round(dec.spend.CAD))

const year = aggregate(all, rangePeriod('2025-01-01', '2025-12-31'))
check('a full year covers twelve months of plan', year.months === 12)
check('a year counts more than a month', year.counted > dec.counted, `${year.counted}`)

console.log('\n=== Budget versus actual ===')

const plan: Budget = {
  version: 1,
  profile: { name: '', housing: 'rent', household: 'single', dependents: 0, hasDebt: false, region: '' },
  income: [{ id: 'i1', name: 'Salary', amount: 4850 }],
  expenses: [
    { id: 'e1', name: 'Rent', groupId: 'home', amount: 1600 },
    { id: 'e2', name: 'groceries', groupId: 'food', amount: 400 },
    { id: 'e3', name: 'Piano lessons', groupId: 'family', amount: 100 },
  ],
  goals: [],
  updatedAt: new Date().toISOString(),
  source: 'budget-csv',
}

const monthly = compareToBudget(plan, dec)
check('one month of plan is the plan itself', monthly.plannedTotal === 2100, `${monthly.plannedTotal}`)

const rent = findRow(monthly, 'home', 'Rent')
check('a planned line meets its spending', rent?.planned === 1600 && round(rent.actual.CAD) === 1650)
check('a matched line is marked matched', rent?.status === 'both')

const groceries = findRow(monthly, 'food', 'groceries')
check('matching ignores case', groceries?.status === 'both' && round(groceries.actual.CAD) === 345, `${groceries?.status}`)

const piano = findRow(monthly, 'family', 'Piano lessons')
check('a planned line with no spending still shows', piano?.status === 'planned-only' && isEmpty(piano.actual))

const unplanned = findRow(monthly, 'home', 'Utilities')
check('spending with no plan still shows', unplanned?.status === 'unplanned' && unplanned.planned === 0)

check(
  'every category is accounted for somewhere',
  monthly.groups.flatMap((g) => g.categories).filter((c) => c.status !== 'planned-only').length ===
    dec.categories.filter((c) => !c.isIncome).length,
)
check('the actual total matches the aggregate', round(monthly.actualTotal.CAD) === round(dec.spend.CAD))
check('USD rides alongside, never added in', round(monthly.actualTotal.USD) === 30)

const twoMonths = compareToBudget(plan, aggregate(all, rangePeriod('2025-11-01', '2025-12-31')))
check('two months of plan is twice the plan', twoMonths.plannedTotal === 4200, `${twoMonths.plannedTotal}`)
check('the plan scales but the actuals do not', round(twoMonths.actualTotal.CAD) > round(monthly.actualTotal.CAD))

console.log('\n=== Filtering the transactions view ===')

const base = noFilters()
// Thirty, not the twenty-seven the budget counted: this view hides nothing,
// so the three reimbursables are here.
check('by default the period alone applies', filterTransactions(all, december, base).length === 30)
check('internal rows can be brought back', filterTransactions(all, december, { ...base, includeInternal: true }).length === 34)

const groceriesOnly = filterTransactions(all, december, { ...base, categories: ['Groceries'] })
check('by category', groceriesOnly.length === 2 && round(-sumOf(groceriesOnly).CAD) === 345)

const foodOnly = filterTransactions(all, december, { ...base, groupIds: ['food'] })
check('by group', foodOnly.length === 6, `${foodOnly.length}`)

const usdOnly = filterTransactions(all, december, { ...base, accountIds: [usdAccount.id] })
check('by account', usdOnly.length === 2 && usdOnly.every((t) => t.currency === 'USD'), `${usdOnly.length}`)

const tagged = filterTransactions(all, year.period, { ...base, tags: ['Reimbursable'] })
check('by tag', tagged.length === 8, `${tagged.length}`)
const untagged = filterTransactions(all, year.period, { ...base, tags: [NO_TAG] })
const everyRow = filterTransactions(all, year.period, base)
check('by no tag: only rows with no tag at all', untagged.length > 0 && untagged.every((t) => t.tags.length === 0) && untagged.length === everyRow.filter((t) => t.tags.length === 0).length, `${untagged.length}`)

const owned = filterTransactions(all, year.period, { ...base, owners: ['Sam'] })
check('by owner', owned.length === 4, `${owned.length}`)

// Ten, because the floor is on size and so catches the paycheque too.
const large = filterTransactions(all, december, { ...base, minAmount: 100 })
check('by amount floor', large.every((t) => Math.abs(t.amount) >= 100) && large.length === 10, `${large.length}`)

const window = filterTransactions(all, december, { ...base, minAmount: 50, maxAmount: 100 })
check('by amount window', window.every((t) => Math.abs(t.amount) >= 50 && Math.abs(t.amount) <= 100))

// Three: the same-day duplicate pair, plus one earlier in the month.
const searched = filterTransactions(all, december, { ...base, text: 'corner bean' })
check('by text, case-insensitively', searched.length === 3, `${searched.length}`)
check(
  'text reaches the statement and notes',
  filterTransactions(all, december, { ...base, text: 'client trip' }).length === 1,
)

const combined = filterTransactions(all, december, { ...base, groupIds: ['food'], text: 'green basket' })
check('filters combine', combined.length === 2 && round(-sumOf(combined).CAD) === 345)

const totals = runningTotals(groceriesOnly)
check('a running subtotal accumulates', totals.length === 2 && round(totals[1]!.CAD) === -345)

// ---------------------------------------------------------------------------
// The monthly workflow
// ---------------------------------------------------------------------------

console.log('\n=== Reimbursements made after month end ===')
{
  const acct = (id: string, kind: Account['kind'], extra: Partial<Account> = {}) =>
    ({ id, nickname: id, kind, currency: 'CAD', monarchName: id, funding: false, mainCard: false, savingsDestination: false, excludedFromBudget: false, ...extra }) as Account
  const accts = [acct('Expense', 'chequing', { funding: true, float: 1000 }), acct('Aeroplan', 'credit', { mainCard: true }), acct('Own card', 'credit', { excludedFromBudget: true })]
  const row = (id: string, accountId: string, date: string, amount: number) =>
    ({ id, accountId, date, amount, tags: ['Reimbursable: Chris Personal'], merchant: id, originalStatement: id, notes: '', currency: 'CAD', monarchAccount: '', category: 'x', groupId: 'personal', internal: false, owner: '', reviewed: false, source: 'td', importBatchId: 'b' }) as Transaction
  // October: three advances paid back on Nov 2 (a weekend pushed it past month end).
  const rows = [
    row('a', 'Aeroplan', '2026-10-05', -400),
    row('b', 'Expense', '2026-10-20', -184.48),
    row('own', 'Own card', '2026-10-21', -50),
    row('nov', 'Aeroplan', '2026-11-10', -30),
  ]
  const days = { '2026-10': '2026-11-02' }
  const oct = reimbursementTiming(rows, accts, '2026-10', days, 'Reimbursable')
  check('October: its reimbursement made on Nov 2 is added to October', oct.late?.amount === 584.48 && oct.late.on === '2026-11-02' && !oct.earlier, JSON.stringify(oct))
  const nov = reimbursementTiming(rows, accts, '2026-11', days, 'Reimbursable')
  check('November: the same money, already counted, is taken off', nov.earlier?.amount === 584.48 && nov.earlier.month === '2026-10' && !nov.late, JSON.stringify(nov))
  const inMonth = reimbursementTiming(rows, accts, '2026-10', { '2026-10': '2026-10-29' }, 'Reimbursable')
  check('a reimbursement made before month end changes nothing (it is in the balance)', !inMonth.late && !reimbursementTiming(rows, accts, '2026-11', { '2026-10': '2026-10-29' }, 'Reimbursable').earlier)
  check('no day recorded changes nothing', !reimbursementTiming(rows, accts, '2026-10', undefined, 'Reimbursable').late)
  const dec = reimbursementTiming(rows, accts, '2026-12', days, 'Reimbursable')
  check('two months on, nothing is taken off again', !dec.earlier)

  const base = computeSavings(accts, [balance('Expense', '2026-10-31', 5000), balance('Aeroplan', '2026-10-31', 2000)], '2026-10-31')
  const withLate = withReimbursementTiming(base, oct, accts)
  check('the transfer grows by the late reimbursement', round(withLate.total.CAD) === round(base.total.CAD + 584.48), `${base.total.CAD} → ${withLate.total.CAD}`)
  check('as a named line on the funding account', withLate.parts.some((p) => p.kind === 'reimbursed-late' && p.accountId === 'Expense' && p.effect === 584.48))
  check('the figure without it is left untouched', round(base.total.CAD) === 2000)
  const withEarlier = withReimbursementTiming(base, nov, accts)
  check('and next month shrinks by it', round(withEarlier.total.CAD) === round(base.total.CAD - 584.48) && withEarlier.parts.some((p) => p.kind === 'reimbursed-earlier' && p.forMonth === '2026-10'))
  // A reimbursement sent $231.31 too high on Nov 30 and returned on Dec 2.
  const adjustments = { '2026-11': [{ id: 'x', amount: -231.31, note: 'Annual fees over-reimbursed' }] }
  const novAdj = withTransferAdjustments(base, adjustments, '2026-11', accts)
  check('an adjustment changes its month by its amount', round(novAdj.total.CAD) === round(base.total.CAD - 231.31) && novAdj.parts.some((p) => p.kind === 'adjustment' && p.note === 'Annual fees over-reimbursed'))
  const decAdj = withTransferAdjustments(base, adjustments, '2026-12', accts)
  check('…and the next month gets it back', round(decAdj.total.CAD) === round(base.total.CAD + 231.31) && decAdj.parts.some((p) => p.kind === 'adjustment-carried' && p.forMonth === '2026-11'))
  check('…and no month after that', withTransferAdjustments(base, adjustments, '2027-01', accts) === base)
}

console.log('\n=== Monthly savings ===')

// Hand calculation: 4,200 in the chequing account, 500 of it left as float,
// 1,300 owed on the card and 250 charged but not yet posted.
// 4200 − 500 − 1300 − 250 = 2150.
const workflowAccounts: Account[] = [
  account('Everyday', 'chequing', 'CAD', 'Chequing', { funding: true, float: 500 }),
  account('Aeroplan', 'credit', 'CAD', 'Visa', { mainCard: true }),
  account('Rainy day', 'savings', 'CAD', 'Savings', { savingsDestination: true }),
]
const balances: BalanceSnapshot[] = [
  balance('acct-everyday', '2025-12-31', 4200),
  balance('acct-aeroplan', '2025-12-31', 1300, 250),
]

const savings = computeSavings(workflowAccounts, balances, '2025-12-31')
check('the savings figure is cash less float less what is owed', round(savings.total.CAD) === 2150, `${round(savings.total.CAD)}`)
check('it is built from named parts, not a bare number', savings.parts.length === 4, `${savings.parts.length}`)
check('nothing is missing when every balance is in', savings.missing.length === 0)
check(
  'the savings destination is not part of the sum',
  !savings.parts.some((p) => p.accountId === 'acct-rainy-day'),
)

// A card balance is what is owed, so it subtracts however the user signs it.
const signed = computeSavings(workflowAccounts, [
  balance('acct-everyday', '2025-12-31', 4200),
  balance('acct-aeroplan', '2025-12-31', -1300, 250),
], '2025-12-31')
check('a card balance typed negative still subtracts', round(signed.total.CAD) === 2150, `${round(signed.total.CAD)}`)

const short = computeSavings(workflowAccounts, [
  balance('acct-everyday', '2025-12-31', 900),
  balance('acct-aeroplan', '2025-12-31', 1300),
], '2025-12-31')
check('a shortfall comes out negative rather than clamped', round(short.total.CAD) === -900, `${round(short.total.CAD)}`)

const absent = computeSavings(workflowAccounts, [balance('acct-everyday', '2025-12-31', 4200)], '2025-12-31')
check('an account with no balance is named', absent.missing.join(',') === 'Aeroplan', absent.missing.join(','))
check('and the figure says so rather than quietly reading zero', absent.parts.some((p) => p.missing))

// Currencies never meet (§7): a USD card owes USD, and no rate exists to
// turn that into the CAD figure.
const usdCard = [...workflowAccounts, account('Travel', 'credit', 'USD', 'US Card', { mainCard: true })]
const twoCurrencies = computeSavings(usdCard, [...balances, balance('acct-travel', '2025-12-31', 300)], '2025-12-31')
check('a USD card produces its own figure', round(twoCurrencies.total.USD) === -300, `${round(twoCurrencies.total.USD)}`)
check('and leaves the CAD one alone', round(twoCurrencies.total.CAD) === 2150)

check(
  'a stale balance is used but dated, so it can be seen to be stale',
  latestSnapshot([balance('acct-everyday', '2025-10-31', 10)], 'acct-everyday', '2025-12-31')?.date === '2025-10-31',
)
check(
  'a balance from after the date is not used',
  latestSnapshot([balance('acct-everyday', '2026-01-15', 10)], 'acct-everyday', '2025-12-31') === undefined,
)

console.log('\n=== Reimbursement pivot ===')

const pivot = reimbursementPivot(all, '2025-12', DEFAULT_CONFIG)
check('one row per bucket per currency', pivot.length === 3, `${pivot.length}`)
check('largest first', round(pivot[0]!.amount) === 410 && pivot[0]!.bucket === 'No bucket', `${round(pivot[0]!.amount)}`)
check('a bucket keeps its own currency', pivot.some((r) => r.currency === 'USD' && round(r.amount) === 24))
check(
  'the pivot agrees with the reimbursable totals',
  round(pivot.filter((r) => r.currency === 'CAD').reduce((s, r) => s + r.amount, 0)) === round(dec.reimbursable.spend.CAD),
)
check(
  'a card kept out of the family budget still appears here',
  pivot.some((r) => r.currency === 'USD'),
)
check('every row can be opened onto its transactions', pivot.every((r) => r.transactionIds.length === r.count))
check('an unconfigured bucket still shows, with nobody named', pivot.every((r) => r.owedBy === ''))

const named = withBucketSetting(DEFAULT_CONFIG, {
  bucket: 'Chris Personal + Healthcare',
  owedBy: 'Chris',
  displayName: 'Chris — physio',
})
const namedPivot = reimbursementPivot(all, '2025-12', named)
const chrisRow = namedPivot.find((r) => r.bucket === 'Chris Personal + Healthcare')
check('configuration names who owes', chrisRow?.owedBy === 'Chris', chrisRow?.owedBy)
check('and can rename the row without changing the tags', chrisRow?.label === 'Chris — physio', chrisRow?.label)
check('the amount is untouched by naming it', round(chrisRow?.amount ?? 0) === 140)
check(
  'clearing a setting removes it rather than storing a blank',
  withBucketSetting(named, { bucket: 'Chris Personal + Healthcare', owedBy: '', displayName: '' }).buckets.length === 0,
)

const settled = reimbursementPivot(all, '2025-12', named, {
  settled: [{ bucket: 'No bucket', currency: 'CAD' }],
})
check('a recorded transfer marks its row', settled.filter((r) => r.settled).length === 1)

console.log('\n=== Reconciliation ===')

// Hand calculation, one account at a time.
const recAccounts: Account[] = [
  account('Everyday', 'chequing', 'CAD', 'Chequing', { funding: true }),
  account('Aeroplan', 'credit', 'CAD', 'Visa', { mainCard: true }),
]
const recRows: Transaction[] = [
  tx('r1', '2025-12-05', 'acct-everyday', -300),
  tx('r2', '2025-12-20', 'acct-everyday', 800),
  // A transfer changes no spending but very much changes a balance.
  tx('r3', '2025-12-28', 'acct-everyday', -200, { internal: true }),
  tx('r4', '2025-12-09', 'acct-aeroplan', -450),
]
// Chequing: 1,000 → 1,300 is +300, and the rows come to −300 + 800 − 200 = +300.
// Card: owed 200 → owed 650 is +450 owed, which is −450 in the rows' language.
const recBalances: BalanceSnapshot[] = [
  balance('acct-everyday', '2025-11-30', 1000),
  balance('acct-everyday', '2025-12-31', 1300),
  balance('acct-aeroplan', '2025-11-30', 200),
  balance('acct-aeroplan', '2025-12-31', 650),
]

const rec = reconcile(recRows, recAccounts, recBalances, '2025-12', 5)
check('a month that adds up is balanced', rec.balanced)
check('with no residual left over', round(rec.residual.CAD) === 0, `${round(rec.residual.CAD)}`)
check('a transfer counts toward the balance it moved', round(byAccount(rec, 'acct-everyday').flow) === 300)
check(
  'a rising card balance reads as spending, not income',
  round(byAccount(rec, 'acct-aeroplan').observed ?? 0) === -450,
  `${round(byAccount(rec, 'acct-aeroplan').observed ?? 0)}`,
)
check('both accounts were anchored', rec.accounts.every((a) => a.anchored))
check('nothing is offered as unexplained when nothing is off', rec.unexplained.length === 0)

// The month opens where the last one closed, so one balance a month is enough.
check('the opening balance chains from the previous close', byAccount(rec, 'acct-everyday').opening?.date === '2025-11-30')
check('the day before a month start is the previous month end', dayBefore('2025-12-01') === '2025-11-30')
check('and across a year boundary', dayBefore('2025-01-01') === '2024-12-31')
check('and across a leap day', dayBefore('2024-03-01') === '2024-02-29')

// Forty dollars that no row explains.
const off = reconcile(recRows, recAccounts, [
  ...recBalances.filter((b) => b.accountId !== 'acct-everyday' || b.date !== '2025-12-31'),
  balance('acct-everyday', '2025-12-31', 1340),
], '2025-12', 5)
check('a gap the rows do not explain is caught', !off.balanced)
check('and reported to the cent', round(off.residual.CAD) === 40, `${round(off.residual.CAD)}`)
check('on the account it is in', !byAccount(off, 'acct-everyday').withinTolerance && byAccount(off, 'acct-aeroplan').withinTolerance)
check(
  'the rows to chase are that account\u2019s, largest first',
  off.unexplained.length === 3 && off.unexplained[0]!.id === 'r2',
  off.unexplained.map((t) => t.id).join(','),
)

const tolerated = reconcile(recRows, recAccounts, [
  ...recBalances.filter((b) => b.accountId !== 'acct-everyday' || b.date !== '2025-12-31'),
  balance('acct-everyday', '2025-12-31', 1303),
], '2025-12', 5)
check('a few dollars either way still closes', tolerated.balanced)
check('but the residual is still shown, not swallowed', round(tolerated.residual.CAD) === 3)

const unanchored = reconcile(recRows, recAccounts, [balance('acct-everyday', '2025-11-30', 1000)], '2025-12', 5)
check('an account with no closing balance is named, not ignored', unanchored.notAnchored.join(',') === 'Everyday,Aeroplan', unanchored.notAnchored.join(','))
check('and does not block the month from closing', unanchored.balanced)

// A charge deferred with "Counts in" (0.14.32): TD's balance holds it in the
// month it was made, so the reconciliation goes by the bank's date.
const deferredRows: Transaction[] = [
  ...recRows,
  // As the ledger shows it: budget date Jan 1, bank date Dec 15.
  { ...tx('r5', '2026-01-01', 'acct-aeroplan', -100), bankDate: '2025-12-15' },
  // Split in two parts, deferred too: one row, not two.
  { ...tx('r6#1', '2026-01-01', 'acct-aeroplan', -30), bankDate: '2025-12-20' },
  { ...tx('r6#2', '2026-01-01', 'acct-aeroplan', -20), bankDate: '2025-12-20' },
]
const deferredBalances: BalanceSnapshot[] = [
  ...recBalances.filter((b) => b.accountId !== 'acct-aeroplan' || b.date !== '2025-12-31'),
  balance('acct-aeroplan', '2025-12-31', 800),
  balance('acct-aeroplan', '2026-01-31', 800),
]
const deferredDec = reconcile(deferredRows, recAccounts, deferredBalances, '2025-12', 5)
check('a deferred charge still reconciles in the month TD posted it', deferredDec.balanced, `${round(deferredDec.residual.CAD)}`)
const later = byAccount(deferredDec, 'acct-aeroplan').countedLater
check(
  'and is named as counted later, split parts as one row',
  later?.count === 2 && round(later.sum) === -150 && later.month === '2026-01',
  JSON.stringify(later),
)
const deferredJan = reconcile(deferredRows, recAccounts, deferredBalances, '2026-01', 5)
check('the month it counts in does not reconcile it a second time', deferredJan.balanced && byAccount(deferredJan, 'acct-aeroplan').count === 0)
check('an account with nothing deferred has no counted-later line', !byAccount(deferredDec, 'acct-everyday').countedLater)

console.log('\n=== Typical-month spend kept at close ===')

const closePlan: Budget = {
  ...plan,
  expenses: [
    { id: 'e1', name: 'Rent', groupId: 'home', amount: 1600 },
    { id: 'e2', name: 'Groceries', groupId: 'food', amount: 400.55 },
  ],
  goals: [{ id: 'g1', name: 'Vacation', kind: 'savings', monthly: 200, target: 5000, current: 0, annualRate: 0 }],
}
check('the kept figure is expense spend, not goals', planSpendAtClose(closePlan) === 2000.55)

const openRecord: ReconciliationRecord = {
  month: '2026-08',
  status: 'open',
  settled: [],
  residual: { CAD: 0, USD: 0 },
  notes: '',
}
check('an open month does not keep a plan', withPlanAtClose(openRecord, closePlan).plannedSpend === undefined)

const firstClose = withPlanAtClose({ ...openRecord, status: 'reconciled' }, closePlan)
check('the first close keeps today’s typical-month spend', firstClose.plannedSpend === 2000.55)

const laterBudget: Budget = {
  ...closePlan,
  expenses: [{ id: 'e1', name: 'Rent', groupId: 'home', amount: 2500 }],
}
check(
  'a later slider change does not rewrite a kept plan',
  withPlanAtClose(firstClose, laterBudget).plannedSpend === 2000.55,
)

const trend = closedPlanTrend(
  [
    firstClose,
    { ...openRecord, month: '2026-07', status: 'reconciled' },
    { ...firstClose, month: '2026-09', plannedSpend: 2100 },
    { ...openRecord, month: '2026-06' },
  ],
  (month) => (month === '2026-08' ? 1890.1 : 2200),
)
check('the trend is closed months that have a kept plan, oldest first', trend.map((row) => row.month).join(',') === '2026-08,2026-09')
check('August actual sits beside the kept plan', trend[0]?.planned === 2000.55 && trend[0]?.actual === 1890.1)

console.log('\n=== Statement CSVs (balances only) ===')

const bankStatement = `2025-12-01,OPENING,,,1000.00
2025-12-05,GREEN BASKET MARKET,165.00,,835.00
2025-12-20,NORTHWIND LABS,,800.00,1635.00`
const bank = parseStatementCsv(bankStatement)
check('the closing balance is the latest date', bank.balance === 1635 && bank.date === '2025-12-20', `${bank.balance} on ${bank.date}`)
check('every row is counted', bank.rows === 3)
check('and the first date is reported', bank.firstDate === '2025-12-01')

// Card exports write MM/DD/YYYY, and often newest first.
const cardStatement = `12/29/2025,SKYWAY AIR,410.00,,650.00
12/09/2025,HARBOUR RAIL,52.00,,240.00
12/01/2025,PAYMENT THANK YOU,,800.00,188.00`
const card = parseStatementCsv(cardStatement)
check('a card date is read as month first', card.date === '2025-12-29', card.date)
check('a newest-first file still closes on the latest date', card.balance === 650, `${card.balance}`)

check('an unambiguous day-first date is not thrown away', parseStatementDate('13/01/2025') === '2025-01-13', parseStatementDate('13/01/2025'))
check('a two-digit year is taken as this century', parseStatementDate('12/29/25') === '2025-12-29')
check('an impossible date is refused', parseStatementDate('13/13/2025') === '')

check(
  'headings are tolerated',
  parseStatementCsv('Date,Description,Debit,Credit,Balance\n2025-12-31,X,,,42.00').balance === 42,
)
check('money is read through symbols and brackets', parseStatementCsv('2025-12-31,X,,,"$1,234.56"').balance === 1234.56)
check('a file with nothing readable is refused', throwsSync(() => parseStatementCsv('nothing here at all')))
check('an empty file is refused', throwsSync(() => parseStatementCsv('')))
check(
  'the refusal explains the shape expected',
  refusalMentions('nothing here at all', 'running balance'),
)

console.log('\n=== Tidying up ===')

const untidy = findUntidy(all, accounts, '2025-12', DEFAULT_CONFIG)
check('nothing in the fixture is uncategorized', untidy.uncategorized.length === 0, `${untidy.uncategorized.length}`)
check(
  'generic parent-only tags are offered for a specific sub-tag',
  untidy.parentOnly.length === 3,
  `${untidy.parentOnly.length}`,
)
check(
  'an untagged purchase on a reimbursement-only card is offered',
  untidy.untaggedCandidates.length === 1 && untidy.untaggedCandidates[0]!.merchant === 'Cloudline Software',
  untidy.untaggedCandidates.map((t) => t.merchant).join(','),
)

// A business account is kept out of the family budget too, and nothing on it
// is ever claimed back. Asking about its every expense would be noise forever.
const business = account('Photography', 'chequing', 'CAD', 'Business', { excludedFromBudget: true })
const businessRows = [
  ...all,
  tx('biz1', '2025-12-04', business.id, -3.95, { category: 'Bank Fees', groupId: 'personal' }),
  tx('biz2', '2025-12-11', business.id, -220, { category: 'Software', groupId: 'personal' }),
]
const withBusiness = findUntidy(businessRows, [...accounts, business], '2025-12', DEFAULT_CONFIG)
check(
  'an excluded account that never claims anything is left alone',
  !withBusiness.untaggedCandidates.some((t) => t.accountId === business.id),
  withBusiness.untaggedCandidates.map((t) => t.merchant).join(','),
)
check(
  'while an account that does claim is still asked about',
  withBusiness.untaggedCandidates.length === 1,
  `${withBusiness.untaggedCandidates.length}`,
)

const claimed = findUntidy(
  [...businessRows, tx('biz3', '2025-11-20', business.id, -60, { tags: ['Reimbursable: Photography'] })],
  [...accounts, business],
  '2025-12',
  DEFAULT_CONFIG,
)
check(
  'one claim on the account is enough to start asking, even from another month',
  claimed.untaggedCandidates.filter((t) => t.accountId === business.id).length === 2,
  `${claimed.untaggedCandidates.filter((t) => t.accountId === business.id).length}`,
)

const withUncategorized = findUntidy(
  [...all, tx('u1', '2025-12-02', 'acct-everyday', -12, { category: 'Uncategorized' })],
  accounts,
  '2025-12',
  DEFAULT_CONFIG,
)
check('an uncategorized row is surfaced', withUncategorized.uncategorized.length === 1)

console.log('\n=== JSON backup envelope ===')

const sampleBudget: Budget = {
  version: 1,
  profile: {
    name: 'Pat',
    housing: 'rent',
    household: 'single',
    dependents: 0,
    hasDebt: false,
    region: 'Calgary, Alberta',
  },
  income: [{ id: 'i1', name: 'Pay', amount: 4000 }],
  expenses: [{ id: 'e1', name: 'Rent', groupId: 'home', amount: 1500, essential: true }],
  goals: [],
  updatedAt: '2026-09-02T12:00:00.000Z',
  source: 'onboarding',
}

const planOnly = serializeTidewaterBackup(sampleBudget)
check(
  'a plan-only backup matches the old JSON file',
  planOnly === JSON.stringify(sampleBudget, null, 2) && !planOnly.includes('"etm"'),
)
const parsedPlan = parseTidewaterBackup(planOnly)
check('a plan-only backup restores the budget', parsedPlan.budget.income[0]?.name === 'Pay')
check('a plan-only backup has no vault section', parsedPlan.etm === undefined)

const merchant = 'Invented Grocery Co'
const sealedTxn = await seal(key, { merchant, amount: -12.5 })
const vaultDump = encodeVaultBackup(
  {
    version: 1,
    salt,
    iterations: PBKDF2_ITERATIONS,
    sentinel: await sealSentinel(key),
    createdAt: '2026-09-02T12:00:00.000Z',
  },
  {
    accounts: [],
    transactions: [{ id: '2026-08', sealed: sealedTxn }],
    balances: [],
    batches: [],
    reconciliations: [],
    config: [],
  },
)
check('the encoded vault is accepted', isEtmVaultBackup(vaultDump))
check('the remembered unlock is not in the dump', !JSON.stringify(vaultDump).includes('unlock'))
check(
  'ciphertext does not spell the merchant',
  !JSON.stringify(vaultDump).includes(merchant),
)

const roundTrip = decodeVaultBackup(vaultDump)
check('the dump decodes', Boolean(roundTrip))
check(
  'the same key still opens the sentinel',
  roundTrip ? await sentinelMatches(key, roundTrip.meta.sentinel) : false,
)
check(
  'the same key still opens a sealed month',
  roundTrip
    ? (await open<{ merchant: string }>(key, roundTrip.stores.transactions[0]!.sealed)).merchant ===
      merchant
    : false,
)
check(
  'a wrong key still fails the sentinel',
  roundTrip ? !(await sentinelMatches(wrong, roundTrip.meta.sentinel)) : false,
)

const withVault = serializeTidewaterBackup(sampleBudget, vaultDump)
const parsedVault = parseTidewaterBackup(withVault)
check('a backup with a vault still restores the plan', parsedVault.budget.expenses[0]?.name === 'Rent')
check('the vault blob is not copied onto the budget', !('etm' in parsedVault.budget))
check('the vault blob is still readable', isEtmVaultBackup(parsedVault.etm))
check('a mangled vault blob is rejected', !isEtmVaultBackup({ version: 1, salt: 'nope' }))
check('decode of a mangled blob is null, not a wipe', decodeVaultBackup({ version: 1 }) === null)

console.log('\n=== Watched export folder ===')

const older = { name: 'Transactions_Aug.csv', size: 100, lastModified: 1_000 }
const newer = { name: 'Transactions_Sep.csv', size: 120, lastModified: 2_000 }
check('a folder name is shown as-is', watchFolderLabel('Transactions') === 'Transactions')
check('an empty folder name still has words', watchFolderLabel('  ') === 'that folder')
check(
  'the folder name is the first path segment',
  folderNameFromPath('Transactions/export.csv') === 'Transactions',
)
check(
  'an iPad cannot watch a folder',
  !canWatchExportFolder({ userAgent: 'iPad', platform: 'iPad', maxTouchPoints: 5 }),
)
check(
  'iPadOS desktop UA cannot watch a folder',
  !canWatchExportFolder({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    platform: 'MacIntel',
    maxTouchPoints: 5,
  }),
)
check(
  'a Mac can watch a folder',
  canWatchExportFolder({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    platform: 'MacIntel',
    maxTouchPoints: 0,
  }),
)
check('a .csv name is accepted', isCsvName('Transactions_2026-09-02.csv'))
check('a dotted hidden name is rejected', !isCsvName('.hidden.csv'))
check('a non-csv is rejected', !isCsvName('notes.txt'))
check('case does not matter', isCsvName('export.CSV'))
check('the first file in an empty vault is newer', isNewerExport(older))
check(
  'the same name as the last batch is not newer until a fingerprint exists',
  !isNewerExport(newer, undefined, newer.name),
)
check('the same name, size, and time is not newer', !isNewerExport(older, older))
check('a later modified time is newer', isNewerExport(newer, older))
check('an earlier file is not newer', !isNewerExport(older, newer))
check(
  'same time and a different size is treated as newer',
  isNewerExport({ ...older, size: 200 }, older),
)
check(
  'the newest csv wins',
  pickNewestCsv([older, newer, { name: 'notes.txt', size: 9, lastModified: 9_000 }])?.name ===
    newer.name,
)
check('a mangled fingerprint is dropped', asFingerprint({ name: 'x.csv' }) === undefined)
check(
  'withDefaults keeps a valid last export',
  withDefaults({ lastExport: newer }).lastExport?.name === newer.name,
)
check(
  'withDefaults drops a broken last export',
  withDefaults({ lastExport: { name: '', size: -1, lastModified: 1 } }).lastExport ===
    undefined,
)

console.log('\n=== Statement folder ===')

const statementAccounts = [
  account('Joint Chequing', 'chequing', 'CAD', 'TD Chequing', {
    funding: true,
    lastFour: '1111',
  }),
  account('Visa Infinite', 'credit', 'CAD', 'TD Visa', { mainCard: true, lastFour: '4242' }),
  account('Visa Infinite USD', 'credit', 'USD', 'TD Visa USD', { lastFour: '4242' }),
  // No digits recorded, so only the slug can tie a file to it.
  account('Rainy Day', 'savings', 'CAD', 'TD Savings'),
]

const folderNames = [
  'TD-joint-chequing-1111-2026-09-02.csv',
  'TD-joint-chequing-1111-2026-09-18.csv',
  'TD-visa-infinite-4242-2026-09-18.csv',
  'TD-visa-infinite-usd-4242-2026-09-18.csv',
  'TD-rainy-day-8888-2026-09-18.csv',
  'TD-line-of-credit-7777-2026-09-18.csv',
  'TD-nonsense.csv',
  'Transactions_2026-09-18.csv',
]

const parsedName = parseStatementFileName('TD-visa-infinite-usd-4242-2026-09-18.csv')
check('a filename yields a slug', parsedName?.labelSlug === 'visa-infinite-usd')
check('a filename yields the last four', parsedName?.lastFour === '4242')
check('a filename yields the download date', parsedName?.date === '2026-09-18')
check('a label is slugified the same way', slugifyLabel('Visa Infinite (USD)') === 'visa-infinite-usd')
check('an impossible date is not a statement name', parseStatementFileName('TD-visa-4242-2026-13-01.csv') === undefined)
check('a Monarch export is not a statement name', parseStatementFileName('Transactions_2026-09-18.csv') === undefined)

const scanned = scanStatementNames(folderNames)
check('only the downloader’s files are scanned', scanned.files.length === 6)
check('a TD-named file that will not parse is said aloud', scanned.skipped.includes('TD-nonsense.csv'))
check('a Monarch export is not reported as skipped', !scanned.skipped.includes('Transactions_2026-09-18.csv'))

const matched = matchStatementFiles(balanceAnchors(statementAccounts), folderNames)
check(
  'the newest download for an account wins',
  matched.byAccount.get('acct-joint-chequing')?.date === '2026-09-18',
)
check(
  'shared last four digits are settled by the slug',
  matched.byAccount.get('acct-visa-infinite')?.name === 'TD-visa-infinite-4242-2026-09-18.csv' &&
    matched.byAccount.get('acct-visa-infinite-usd')?.name ===
      'TD-visa-infinite-usd-4242-2026-09-18.csv',
)
check(
  'an account without digits still matches on its nickname',
  matched.byAccount.get('acct-rainy-day')?.name === 'TD-rainy-day-8888-2026-09-18.csv',
)
check(
  'a file for no account is surfaced, not dropped',
  matched.unmatched.length === 1 &&
    matched.unmatched[0]?.name === 'TD-line-of-credit-7777-2026-09-18.csv',
)
check(
  'an older download of the same account is superseded, not orphaned',
  matched.superseded.length === 1 &&
    matched.superseded[0]?.name === 'TD-joint-chequing-1111-2026-09-02.csv',
)
check(
  'no file is read as two accounts',
  new Set([...matched.byAccount.values()].map((file) => file.name)).size ===
    matched.byAccount.size,
)

const cardReading = parseStatementCsv(
  ['2026-09-01,COFFEE,4.50,,-100.00', '2026-09-30,GROCERIES,20.00,,-120.00'].join('\n'),
)
check(
  'a card statement is stored as what is owed, positive',
  closingBalanceOf(statementAccounts[1]!, cardReading) === 120,
)
check(
  'a chequing statement keeps its own sign',
  closingBalanceOf(statementAccounts[0]!, cardReading) === -120,
)

const reads = new Map([
  ['acct-visa-infinite', { file: parsedName!, reading: cardReading }],
  [
    'acct-joint-chequing',
    { file: parsedName!, error: 'This file has no rows in it.' },
  ],
])
const rows = reviewRows(statementAccounts, reads, '2026-09')
check('every account on the step gets a row', rows.length === balanceAnchors(statementAccounts).length)
check('a readable row is offered', rows.filter(isReadable).length === 1)
check(
  'an unreadable file keeps its message',
  rows.find((row) => row.account.id === 'acct-joint-chequing')?.error === 'This file has no rows in it.',
)
check(
  'an account with no file is still listed',
  rows.some((row) => row.account.id === 'acct-rainy-day' && !row.file),
)
check(
  'a statement closing outside the month is flagged',
  reviewRows(statementAccounts, reads, '2026-10').find((row) => isReadable(row))?.outsideMonth ===
    true,
)

const confirmed = snapshotFor(rows.find(isReadable)!, 'bal-batch')
check('a confirmed row is a statement snapshot', confirmed?.source === 'statement')
check('a confirmed row keeps the filename', confirmed?.fileName === parsedName?.name)
check('a confirmed row records the owed figure', confirmed?.balance === 120)
check('a confirmed row is dated by the statement, not the download', confirmed?.date === '2026-09-30')
check(
  'a pending figure typed in by hand survives a re-read',
  snapshotFor(rows.find(isReadable)!, 'bal-batch', {
    ...balance('acct-visa-infinite', '2026-09-30', 100),
    pending: 40,
  })?.pending === 40,
)


console.log('\n=== Which copy is newest ===')
{
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36'
  const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15'
  check('a Mac running Chrome is named so', deviceName(mac, 0) === 'Mac · Chrome', deviceName(mac, 0))
  check('an iPad posing as a Mac is told apart by touch', deviceName(ipad, 5) === 'iPad · Safari', deviceName(ipad, 5))
  check('the digest is stable and notices a change', digest('abc') === digest('abc') && digest('abc') !== digest('abd'))

  const first = noteData({ signature: 's1', tdThrough: '2026-10-28' }, undefined, '2026-10-28T13:00:00.000Z', '2026-10-28T20:00:00.000Z', 'Mac · Chrome')
  check('with no record yet, the last import dates the data, not the first open', first.changedAt === '2026-10-28T13:00:00.000Z' && first.device === 'Mac · Chrome')
  const reopened = noteData({ signature: 's1', tdThrough: '2026-10-28' }, first, undefined, '2026-10-29T08:00:00.000Z', 'iPad · Safari')
  check('the same data on another open (or after a restore) keeps its date and device', reopened.changedAt === first.changedAt && reopened.device === 'Mac · Chrome')
  const changed = noteData({ signature: 's2' }, first, undefined, '2026-10-29T08:00:00.000Z', 'iPad · Safari')
  check('changed data is dated now, on this device', changed.changedAt === '2026-10-29T08:00:00.000Z' && changed.device === 'iPad · Safari')

  const older = { changedAt: '2026-10-22T20:05:00.000Z', device: 'iPad · Safari', signature: 'old' }
  check('a backup with newer data is reported newer', compareFreshness(older, first) === 'backup-newer')
  check('this device ahead of the backup is reported so', compareFreshness(first, older) === 'device-newer')
  check('the same data is up to date', compareFreshness(first, { ...first }) === 'same')
  check('a backup from before dating began is unknown', compareFreshness(first, undefined) === 'unknown')
  const sameMoment = { ...first, signature: 'mac-later' }
  check('same date, different data: a file saved after this device last changed is newer', compareFreshness(first, sameMoment, Date.parse('2026-10-29T00:22:00.000Z')) === 'backup-newer')
  check('same date, different data, file no later: unknown, never “this device is newer”', compareFreshness(first, sameMoment, Date.parse('2026-10-28T12:00:00.000Z')) === 'unknown')
  const file = JSON.stringify({ version: 1, income: [], expenses: [], etm: { version: 1, freshness: first } })
  check('the record is read from a backup file', freshnessInBackup(file)?.signature === 's1' && freshnessInBackup('{not json') === undefined)
  check('a damaged record is ignored', asFreshness({ changedAt: 'yesterday', device: 'x', signature: 'y' }) === undefined)
}

console.log('\n=== Weekly check-in ===')
{
  const batch = (fileName: string, importedAt: string) => ({ id: fileName, fileName, importedAt, firstDate: '', lastDate: '', months: [], addedIds: [], replaced: [] }) as unknown as ImportBatch
  const td = (id: string, date: string, extra: Partial<Transaction> = {}) =>
    ({ id, date, source: 'td', reviewed: true, category: 'Groceries', tags: [], ...extra }) as unknown as Transaction
  const batches = [batch('TD-transactions-2026-11-04.csv', '2026-11-04T11:00:00Z'), batch('Transactions_2026-11-04.csv', '2026-11-04T12:00:00Z'), batch('Review session 2026-11-04', '2026-11-04T13:00:00Z')]
  check('newest TD read from file names', latestTdRead(batches) === '2026-11-04')
  check('a later pending reading counts as a read', latestTdRead(batches, '2026-11-06') === '2026-11-06')
  check('Monarch still in use with a recent export', monarchInUse(batches, '2026-11-10') && !monarchInUse(batches, '2026-12-10'))
  const base = { today: '2026-11-06', batches, tdRows: [] as Transaction[], duplicates: 0, lastBackup: '2026-11-04T14:00:00Z', changedAt: '2026-11-04T13:30:00Z' }
  const fresh = weeklySteps(base)
  check('read this week → done; nothing to file → done; no duplicates → not needed', fresh.read === 'done' && fresh.file === 'done' && fresh.duplicates === 'notNeeded')
  check('backed up after the last change → done', fresh.backup === 'done' && fresh.needCount === 0, JSON.stringify(fresh))
  const stale = weeklySteps({ ...base, today: '2026-11-11', lastDone: '2026-11-06' })
  check('nothing read since the last check-in → read needs you; Monarch not imported since → compare needs you', stale.read === 'needs' && stale.compare === 'needs')
  const rows = [td('a', '2026-11-05', { reviewed: false, category: 'Uncategorized' }), td('b', '2026-10-30', { reviewed: false, prediction: { layer: 'review', confidence: 'low', reviewReasons: ['x'] } } as Partial<Transaction>), td('c', '2026-08-01', { reviewed: false, category: 'Uncategorized' })]
  const filing = weeklySteps({ ...base, tdRows: rows, duplicates: 2, changedAt: '2026-11-05T09:00:00Z' })
  check('rows to file this month and last (older months left alone)', filing.file === 'needs' && filing.toFile === 2, `${filing.toFile}`)
  check('duplicates and a change since the backup need you; badge counts them', filing.duplicates === 'needs' && filing.backup === 'needs' && filing.needCount === 3, `${filing.needCount}`)
  check('after Monarch stops, compare is not needed', weeklySteps({ ...base, today: '2026-12-20', lastDone: '2026-12-14' }).compare === 'notNeeded')
}

console.log('\n=== Month end ===')
{
  const acct = (id: string, extra: Partial<Account> = {}) => ({ id, nickname: id, kind: 'credit', currency: 'CAD', monarchName: id, funding: false, ...extra }) as unknown as Account
  const visa = acct('visa', { mainCard: true }), own = acct('own', { excludedFromBudget: true }), cheq = acct('cheq', { kind: 'chequing' } as Partial<Account>)
  const r = (id: string, accountId: string, date: string, amount: number, tags: string[], extra: Partial<Transaction> = {}) =>
    ({ id, accountId, date, amount, tags, merchant: id, category: 'X', internal: false, currency: 'CAD', source: 'td', ...extra }) as unknown as Transaction
  const rows = [
    r('a', 'visa', '2026-10-03', -50, ['Reimbursable: Healthcare Account']),
    r('b', 'visa', '2026-10-09', -20.5, ['Reimbursable: Healthcare Account']),
    r('c', 'visa', '2026-10-12', -100, ['Reimbursable: Vicki Business']),
    r('d', 'visa', '2026-10-15', 10, ['Reimbursable: Vicki Business']),
    r('e', 'own', '2026-10-05', -30, ['Reimbursable: Chris Business']),
    r('f', 'visa', '2026-11-01', -99, ['Reimbursable: Healthcare Account']),
    r('g', 'cheq', '2026-10-05', -500, ['Reimbursable: Healthcare Account'], { internal: true }),
    r('h', 'visa', '2026-10-06', -40, []),
  ]
  const month = reimbursementsByAccount(rows, [cheq, visa, own], '2026-10', 'Reimbursable', (b) => (b === 'Vicki Business' ? 'Vicki (business)' : b))
  check('grouped by paying account, in account order (transfers and other months left out)', month.accounts.map((a) => a.account.id).join(',') === 'visa,own', month.accounts.map((a) => a.account.id).join(','))
  const visaGroup = month.accounts[0]!
  check('…then by bucket with sums; a refund nets off', visaGroup.buckets.map((b) => `${b.name}=${b.total}`).join(',') === 'Healthcare Account=70.5,Vicki (business)=90', visaGroup.buckets.map((b) => `${b.name}=${b.total}`).join(','))
  check('owed back vs own accounts', month.owed === 160.5 && month.own === 30 && month.count === 5, `${month.owed} ${month.own} ${month.count}`)
  const keys = month.accounts.flatMap((a) => a.buckets.map((b) => checkKey(a.account.id, b.bucket)))
  const base = { untidy: 0, reimbursements: month, checked: [] as string[], balancesIn: true, balanced: true, closed: false, transferRecorded: false, backup: 'done' as const }
  const open = monthEndSteps(base)
  check('unchecked buckets and no Reimbursed on → both need you', open.reimbursements === 'needs' && open.settle === 'needs')
  const settled = monthEndSteps({ ...base, checked: keys, reimbursedOn: '2026-10-27', closed: true, transferRecorded: true })
  check('every bucket checked, reimbursed, closed, transfer recorded → nothing needs you', settled.needCount === 0, JSON.stringify(settled))
  check('no reimbursable rows → not needed', monthEndSteps({ ...base, reimbursements: { accounts: [], owed: 0, own: 0, count: 0 } }).reimbursements === 'notNeeded')
  // With a funding account: family advances, Visa included, go back to it; own accounts keep theirs.
  const seniors = acct('seniors', { kind: 'chequing', funding: true } as Partial<Account>)
  const usdCard = acct('usd', { currency: 'USD' } as Partial<Account>)
  const funded = reimbursementsByAccount(
    [
      r('cheque', 'seniors', '2026-10-04', -40, ['Reimbursable: Chris Personal']),
      r('visa-chris', 'visa', '2026-10-08', -7.18, ['Reimbursable: Chris Personal']),
      r('visa-vicki', 'visa', '2026-10-09', -12, ['Reimbursable: Vicki Business']),
      r('own-card', 'own', '2026-10-05', -30, ['Reimbursable: Chris Business']),
      { ...r('usd-row', 'usd', '2026-10-06', -9, ['Reimbursable: Chris Personal']), currency: 'USD' } as Transaction,
    ],
    [visa, own, usdCard, seniors],
    '2026-10',
    'Reimbursable',
  )
  check('grouped by the account the money goes back to, the funding account first', funded.accounts.map((a) => a.account.id).join(',') === 'seniors,own,usd', funded.accounts.map((a) => a.account.id).join(','))
  const chris = funded.accounts[0]!.buckets.find((b) => b.bucket === 'Chris Personal')
  check('Chris owes Seniors chequing $40 for the cheque plus $7.18 on the Visa', chris?.total === 47.18 && chris.payers.map((p) => `${p.account.id}=${p.amount}`).join(',') === 'seniors=40,visa=7.18', JSON.stringify(chris?.payers.map((p) => [p.account.id, p.amount])))
  check('the family total owed is unchanged by the regrouping', funded.owed === 59.18 && funded.own === 30, `${funded.owed} ${funded.own}`)
  const capital = acct('capital', { kind: 'savings' } as Partial<Account>)
  const moving = reimbursementsByAccount(
    [r('move', 'capital', '2026-11-12', -791, ['Reimbursable: Moving'])],
    [seniors, visa, capital],
    '2026-11',
    'Reimbursable',
  )
  check('an advance paid straight from Capital is not owed back', moving.owed === 0 && moving.own === 791 && moving.accounts[0]?.account.id === 'capital' && moving.accounts[0].own, `${moving.owed} ${moving.own}`)
  const capitalSettle = settleUp([r('move', 'capital', '2026-11-12', -791, ['Reimbursable: Moving'])], [seniors, visa, capital], '2026-11', { '2026-11': '2026-12-02' }, 'Reimbursable')
  check('…nor counted in Settle up or a late reimbursement', capitalSettle.owedByAccount.length === 0 && capitalSettle.coveredByAccount.length === 0)

  const snap = { date: '2026-11-04', accounts: [{ accountId: 'visa', charges: [{ date: '2026-10-31', amount: -25 }, { date: '2026-11-02', amount: -94.12 }] }] }
  check('pending at month end: only charges dated in the month', pendingAtMonthEnd(snap, '2026-10').get('visa') === 25)
  check('a reading taken long after the month end is not used', pendingAtMonthEnd({ ...snap, date: '2026-11-20' }, '2026-10').size === 0)

  // EasyWeb's current balance: a payment applied before it is exported.
  const live = { date: '2026-11-03', accounts: [{ accountId: 'visa', currentBalance: 150 }] }
  const after = [
    r('p1', 'visa', '2026-11-02', -40, []),
    r('p2', 'visa', '2026-11-01', 10, []),
    r('p3', 'visa', '2026-11-02', 500, [], { internal: true }),
    r('p4', 'visa', '2026-10-30', -5, []),
    r('p5', 'cheq', '2026-11-02', -60, []),
  ]
  const owed = cardOwedAtMonthEnd(live, '2026-10', after).get('visa')
  check('card owed at month end: EasyWeb now, less card charges posted after the month (payments kept in)', owed?.owed === 120 && owed.readOn === '2026-11-03', JSON.stringify(owed))
  check('a reading from before the month ended is not used', cardOwedAtMonthEnd({ ...live, date: '2026-10-29' }, '2026-10', after).size === 0)
  check('a reading over a week after is not used', cardOwedAtMonthEnd({ ...live, date: '2026-11-09' }, '2026-10', after).size === 0)
  const withEasyweb = computeSavings(
    [{ ...visa, mainCard: true } as Account],
    [],
    '2026-10-31',
    () => 25,
    () => ({ owed: 180, readOn: '2026-11-03' }),
  )
  const card = withEasyweb.parts.find((p) => p.kind === 'card')
  check('transfer uses EasyWeb’s card owed, plus pending, and does not call the card missing', card?.effect === -180 && card.source === 'easyweb' && withEasyweb.missing.length === 0 && withEasyweb.parts.some((p) => p.kind === 'pending' && p.effect === -25), JSON.stringify(withEasyweb))

  const reading = { accountId: 'visa', lastFour: '0000', label: 'Visa', readAt: '2026-11-05', total: 0, charges: [], currentBalance: 199.66, lastPayment: { date: '2026-11-04', amount: 1000 } }
  const note = easywebBalanceNote(reading, 1199.66)
  check('EasyWeb lower by the last payment → the note names the payment', note?.current === 199.66 && note.payment?.date === '2026-11-04', JSON.stringify(note))
  check('a difference that isn’t the payment → plain note', easywebBalanceNote(reading, 1250)?.payment === undefined && easywebBalanceNote(reading, 1250)?.current === 199.66)
  check('balances agree → no note', easywebBalanceNote(reading, 199.66) === undefined)
  check('no EasyWeb balance read → no note', easywebBalanceNote({ ...reading, currentBalance: undefined }, 1199.66) === undefined)
}

console.log('\n=== Lock times ===')
{
  const now = Date.parse('2026-11-11T12:00:00Z')
  const ago = (ms: number) => new Date(now - ms).toISOString()
  check('remembered key fresh and in use: kept', rememberedStillValid(ago(60_000), ago(30_000), now))
  check('remembered key at 12 hours: dropped', !rememberedStillValid(ago(REMEMBER_MS), ago(1_000), now))
  check('remembered key at 11h59: kept', rememberedStillValid(ago(REMEMBER_MS - 60_000), ago(1_000), now))
  check('last use 15 minutes ago: dropped', !rememberedStillValid(ago(60 * 60_000), ago(IDLE_LOCK_MS), now))
  check('last use 14 minutes ago: kept', rememberedStillValid(ago(60 * 60_000), ago(IDLE_LOCK_MS - 60_000), now))
  check('no save time: dropped', !rememberedStillValid(undefined, ago(1_000), now))
  check('garbled save time: dropped', !rememberedStillValid('not a date', ago(1_000), now))
  check('save time in the future: dropped', !rememberedStillValid(new Date(now + 3_600_000).toISOString(), undefined, now))
  check('no last-use time (older version): the 12-hour limit alone', rememberedStillValid(ago(60_000), undefined, now))
  check('idle 14 minutes: open', !idleExpired(now - IDLE_LOCK_MS + 60_000, now))
  check('idle 15 minutes: locks', idleExpired(now - IDLE_LOCK_MS, now))
}

console.log(`\n${failures === 0 ? 'All checks passed.' : `${failures} check(s) failed.`}`)
if (failures > 0) process.exit(1)

function byAccount(reconciliation: Reconciliation, accountId: string) {
  return reconciliation.accounts.find((a) => a.accountId === accountId)!
}

function balance(accountId: string, date: string, amount: number, pending?: number): BalanceSnapshot {
  return {
    id: `bal-${accountId}-${date}`,
    accountId,
    date,
    balance: amount,
    ...(pending === undefined ? {} : { pending }),
    source: 'manual',
  }
}

function tx(
  id: string,
  date: string,
  accountId: string,
  amount: number,
  extra: Partial<Transaction> = {},
): Transaction {
  return {
    id,
    date,
    merchant: id,
    originalStatement: '',
    notes: '',
    amount,
    currency: 'CAD',
    accountId,
    monarchAccount: '',
    category: 'Groceries',
    groupId: 'food',
    internal: false,
    tags: [],
    owner: '',
    reviewed: true,
    source: 'monarch',
    importBatchId: 'b1',
    ...extra,
  }
}

function throwsSync(work: () => unknown): boolean {
  try {
    work()
    return false
  } catch {
    return true
  }
}

function refusalMentions(text: string, phrase: string): boolean {
  try {
    parseStatementCsv(text)
    return false
  } catch (err) {
    return err instanceof StatementFormatError && err.message.includes(phrase)
  }
}

function findRow(comparison: BudgetComparison, groupId: GroupId, name: string) {
  return comparison.groups
    .find((g) => g.group.id === groupId)
    ?.categories.find((c) => c.name.toLowerCase() === name.toLowerCase())
}

function account(
  nickname: string,
  kind: Account['kind'],
  currency: Account['currency'],
  monarchName: string,
  extra: Partial<Account> = {},
): Account {
  return {
    id: `acct-${nickname.toLowerCase().replace(/\s+/g, '-')}`,
    nickname,
    kind,
    currency,
    monarchName,
    funding: false,
    mainCard: false,
    savingsDestination: false,
    excludedFromBudget: false,
    ...extra,
  }
}

async function refusesHeader(text: string, expectedMissing: string[]): Promise<boolean> {
  try {
    parseMonarchCsv(text)
    return false
  } catch (err) {
    return (
      err instanceof MonarchFormatError &&
      expectedMissing.every((column) => err.missing.includes(column))
    )
  }
}

/** Tags are an array, so they need comparing by value rather than reference. */
async function tagEditIsAnUpdate(): Promise<boolean> {
  const tagged = fixture.replace(
    '2025-11-29,Harbour Rail,Transit,Visa (...4242),HARBOUR RAIL,,-52.00,Reimbursable,Sam,',
    '2025-11-29,Harbour Rail,Transit,Visa (...4242),HARBOUR RAIL,,-52.00,"Reimbursable,Commute",Sam,',
  )
  if (tagged === fixture) return false
  const plan = await planImport(tagged, { fileName: 'fixture.csv', accounts, existing: stored })
  return plan.added.length === 0 && plan.updated.length === 1
}

function randomIv(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(12))
}

function bytesContain(bytes: Uint8Array, text: string): boolean {
  return Buffer.from(bytes).includes(Buffer.from(text, 'utf8'))
}

async function throws(work: () => Promise<unknown>): Promise<boolean> {
  try {
    await work()
    return false
  } catch {
    return true
  }
}
