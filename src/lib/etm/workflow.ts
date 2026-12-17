import { addTo, bucketLabel, bucketOf, isReimbursable, zeroMoney } from './aggregate'
import { isParentOnlyReimbursable } from './tags'
import { bucketName, owedBy, type EtmConfig, type TransferAdjustment } from './config'
import { includes, monthPeriod } from './period'
import { settleUp, type SettleUp } from './settleUp'
import type {
  Account,
  BalanceSnapshot,
  Currency,
  Money,
  Transaction,
} from './types'

/**
 * The monthly cycle's arithmetic, kept apart from the screen that shows it.
 *
 * Everything here is per currency (§7) and pure: given rows, balances and
 * configuration it returns figures, and never writes or moves anything. The
 * point of the workflow screen is to assist a judgment, so each figure is
 * returned with the parts it was built from rather than as a lone number.
 */

// --- monthly savings -------------------------------------------------------

export interface SavingsPart {
  accountId: string
  nickname: string
  currency: Currency
  /** Signed as it contributes: cash positive, float and card debt negative. */
  effect: number
  kind: 'balance' | 'float' | 'card' | 'pending' | 'reimbursed-late' | 'reimbursed-earlier' | 'adjustment' | 'adjustment-carried'
  /** True when the figure is guessing, because no balance was ever given. */
  missing: boolean
  /** The date of the snapshot used, so a stale one is visible. */
  asOf?: string
  /** Card owed taken from EasyWeb's current balance rather than the recorded one. */
  source?: 'easyweb'
  /** For a reimbursement line: the day it was made, and the month it belongs to. */
  reimbursedOn?: string
  forMonth?: string
  /** For an adjustment: what it is for, in Chris's words. */
  note?: string
}

export interface Savings {
  /** Cash, less the float, less what is owed. Negative means a top-up. */
  total: Money
  parts: SavingsPart[]
  /** Accounts whose role is set but whose balance was never entered. */
  missing: string[]
}

/**
 * Funding balance − float − what is owed on the cards − charges not yet
 * posted. Pending charges are asked for by hand because they appear in no
 * export, and a card cleared monthly is only truly cleared once they land.
 */
export function computeSavings(
  accounts: Account[],
  balances: BalanceSnapshot[],
  asOf: string,
  /** Pending charges read from TD for a card, used when none was typed with its balance. */
  pendingFor?: (accountId: string) => number | undefined,
  /**
   * What the card owed at the date from EasyWeb's current balance, which
   * already counts a payment the export hasn't caught up with. Used in place
   * of the recorded balance when given.
   */
  cardOwedFor?: (accountId: string) => { owed: number; readOn: string } | undefined,
): Savings {
  const total = zeroMoney()
  const parts: SavingsPart[] = []
  const missing: string[] = []

  const add = (part: SavingsPart) => {
    addTo(total, part.currency, part.effect)
    parts.push(part)
  }

  for (const account of accounts) {
    if (!account.funding && !account.mainCard) continue
    const snapshot = latestSnapshot(balances, account.id, asOf)
    if (!snapshot && !(account.mainCard && !account.funding && cardOwedFor?.(account.id))) missing.push(account.nickname)

    const base = {
      accountId: account.id,
      nickname: account.nickname,
      currency: account.currency,
      missing: !snapshot,
      asOf: snapshot?.date,
    }

    if (account.funding) {
      add({ ...base, kind: 'balance', effect: snapshot?.balance ?? 0 })
      if (account.float) add({ ...base, kind: 'float', effect: -account.float })
    }

    if (account.mainCard) {
      const easyweb = cardOwedFor?.(account.id)
      if (easyweb) {
        // EasyWeb's figure keeps its sign: a credit balance adds.
        add({ ...base, missing: false, asOf: easyweb.readOn, kind: 'card', effect: -easyweb.owed, source: 'easyweb' })
      } else {
        // A card balance is entered as what is owed, so it always subtracts.
        add({ ...base, kind: 'card', effect: -Math.abs(snapshot?.balance ?? 0) })
      }
      const pending = snapshot?.pending || pendingFor?.(account.id)
      if (pending) {
        add({ ...base, ...(easyweb ? { missing: false } : {}), kind: 'pending', effect: -Math.abs(pending) })
      }
    }
  }

  return { total, parts, missing }
}

// --- reimbursements made after month end ----------------------------------

const lastDayOf = (month: string): string => {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y!, m!, 0)).toISOString().slice(0, 10)
}

const monthBefore = (month: string): string => {
  const [y, m] = month.split('-').map(Number)
  return m === 1 ? `${y! - 1}-12` : `${y}-${String(m! - 1).padStart(2, '0')}`
}

export interface ReimbursementTiming {
  /** This month's reimbursement, made after month end: it belongs here, so it is added. */
  late?: { amount: number; on: string }
  /** Last month's reimbursement, made this month: already counted last month, so it is taken off. */
  earlier?: { amount: number; on: string; month: string }
}

/** What a month's reimbursement paid back to the family's accounts (Settle up's "covered"). */
function coveredTotal(settle: SettleUp): number {
  return Math.round(settle.coveredByAccount.reduce((sum, line) => sum + line.amount, 0) * 100) / 100
}

/**
 * A reimbursement belongs to the month of the charges it pays back, not the
 * day the money lands. When a month's "Reimbursed on" falls after its last day
 * (a weekend, a slow transfer), that money isn't in the month-end balance yet:
 * it is added to that month's transfer, and taken off the next month's, whose
 * balance it lands in.
 */
export function reimbursementTiming(
  transactions: Transaction[],
  accounts: Account[],
  month: string,
  reimbursedOn: Record<string, string> | undefined,
  reimbursableTag: string,
): ReimbursementTiming {
  const out: ReimbursementTiming = {}
  const end = lastDayOf(month)
  const day = reimbursedOn?.[month]
  if (day && day > end) {
    const amount = coveredTotal(settleUp(transactions, accounts, month, reimbursedOn, reimbursableTag))
    if (amount !== 0) out.late = { amount, on: day }
  }
  const previous = monthBefore(month)
  const previousDay = reimbursedOn?.[previous]
  if (previousDay && previousDay > lastDayOf(previous) && previousDay <= end) {
    const amount = coveredTotal(settleUp(transactions, accounts, previous, reimbursedOn, reimbursableTag))
    if (amount !== 0) out.earlier = { amount, on: previousDay, month: previous }
  }
  return out
}

/** The savings with the reimbursement lines added to the funding account's part of them. */
export function withReimbursementTiming(savings: Savings, timing: ReimbursementTiming, accounts: Account[]): Savings {
  const funding = accounts.find((a) => a.funding && a.currency === 'CAD')
  if (!funding || (!timing.late && !timing.earlier)) return savings
  const total = { ...savings.total }
  const parts = [...savings.parts]
  const base = { accountId: funding.id, nickname: funding.nickname, currency: 'CAD' as const, missing: false }
  if (timing.late) {
    parts.push({ ...base, kind: 'reimbursed-late', effect: timing.late.amount, reimbursedOn: timing.late.on })
    addTo(total, 'CAD', timing.late.amount)
  }
  if (timing.earlier) {
    parts.push({
      ...base,
      kind: 'reimbursed-earlier',
      effect: -timing.earlier.amount,
      reimbursedOn: timing.earlier.on,
      forMonth: timing.earlier.month,
    })
    addTo(total, 'CAD', -timing.earlier.amount)
  }
  return { ...savings, total, parts }
}

/**
 * Chris's corrections to the transfer: this month's own, and last month's
 * reversed, since money that wasn't last month's leaves (or arrives) in this one.
 */
export function withTransferAdjustments(
  savings: Savings,
  adjustments: Record<string, TransferAdjustment[]> | undefined,
  month: string,
  accounts: Account[],
): Savings {
  const funding = accounts.find((a) => a.funding && a.currency === 'CAD')
  const own = adjustments?.[month] ?? []
  const previous = monthBefore(month)
  const carried = adjustments?.[previous] ?? []
  if (!funding || (own.length === 0 && carried.length === 0)) return savings
  const total = { ...savings.total }
  const parts = [...savings.parts]
  const base = { accountId: funding.id, nickname: funding.nickname, currency: 'CAD' as const, missing: false }
  for (const a of own) {
    parts.push({ ...base, kind: 'adjustment', effect: a.amount, note: a.note })
    addTo(total, 'CAD', a.amount)
  }
  for (const a of carried) {
    parts.push({ ...base, kind: 'adjustment-carried', effect: -a.amount, note: a.note, forMonth: previous })
    addTo(total, 'CAD', -a.amount)
  }
  total.CAD = Math.round(total.CAD * 100) / 100
  return { ...savings, total, parts }
}

/** The most recent balance for an account on or before a date. */
export function latestSnapshot(
  balances: BalanceSnapshot[],
  accountId: string,
  onOrBefore: string,
): BalanceSnapshot | undefined {
  let best: BalanceSnapshot | undefined
  for (const snapshot of balances) {
    if (snapshot.accountId !== accountId) continue
    if (snapshot.date > onOrBefore) continue
    if (!best || snapshot.date > best.date) best = snapshot
  }
  return best
}

// --- reimbursement pivot ---------------------------------------------------

export interface PivotRow {
  /** The derived bucket, which is also its key in configuration. */
  bucket: string
  /** What to call it on screen — the user's name for it, if they gave one. */
  label: string
  owedBy: string
  amount: number
  currency: Currency
  count: number
  transactionIds: string[]
  /** Already recorded as asked for, so it is not asked for twice. */
  settled: boolean
}

/**
 * The pivot built by hand in a spreadsheet today: reimbursables for the
 * month, grouped by bucket and split by currency, each expressed as an amount
 * to ask someone for. A bucket with no owner still appears — the money is
 * real whether or not the configuration has caught up.
 */
export function reimbursementPivot(
  transactions: Transaction[],
  month: string,
  config: EtmConfig,
  options: { settled?: Array<{ bucket: string; currency: Currency }> } = {},
): PivotRow[] {
  const period = monthPeriod(month)
  const rows = new Map<string, PivotRow>()

  // Deliberately blind to the excluded-from-budget flag: a card carrying
  // that flag is usually a personal one tracked precisely so its advances
  // can be claimed back here.
  for (const transaction of transactions) {
    if (transaction.internal) continue
    if (!includes(period, transaction.date)) continue
    if (!isReimbursable(transaction, config.reimbursableTag)) continue

    const bucket = bucketLabel(bucketOf(transaction, config.reimbursableTag))
    const key = `${bucket}\u0000${transaction.currency}`
    const row = rows.get(key) ?? {
      bucket,
      label: bucketName(config, bucket),
      owedBy: owedBy(config, bucket),
      amount: 0,
      currency: transaction.currency,
      count: 0,
      transactionIds: [],
      settled: false,
    }
    row.amount += -transaction.amount
    row.count++
    row.transactionIds.push(transaction.id)
    rows.set(key, row)
  }

  for (const row of rows.values()) {
    row.settled = (options.settled ?? []).some(
      (s) => s.bucket === row.bucket && s.currency === row.currency,
    )
  }

  return [...rows.values()].sort(
    (a, z) => z.amount - a.amount || a.bucket.localeCompare(z.bucket),
  )
}

// --- reconciliation --------------------------------------------------------

export interface AccountReconciliation {
  accountId: string
  nickname: string
  currency: Currency
  kind: Account['kind']
  /** Sum of every row on the account this month, transfers included. */
  flow: number
  opening?: BalanceSnapshot
  closing?: BalanceSnapshot
  /** Closing − opening, signed the way the rows are. */
  observed?: number
  /** Observed − flow. Zero means the rows explain the balance exactly. */
  residual?: number
  withinTolerance: boolean
  /** Both anchors present, so a comparison was possible at all. */
  anchored: boolean
  count: number
  /**
   * Rows TD dated in this month that count in the budget of a later one —
   * "Counts in" moved them, or the month was closed early. They are in the
   * flow above (the balance holds them); shown so the difference from the
   * month's spending is named. Sum as the rows have it (charges negative).
   */
  countedLater?: { count: number; sum: number; month: string }
}

export interface Reconciliation {
  month: string
  accounts: AccountReconciliation[]
  /** Summed across anchored accounts only, per currency. */
  residual: Money
  /** Every anchored account agrees within tolerance. */
  balanced: boolean
  /** Named so the screen can say what is missing rather than stay silent. */
  notAnchored: string[]
  /** The rows most likely to explain a residual, largest first. */
  unexplained: Transaction[]
}

/**
 * Compares what the rows say happened against what the balances say happened,
 * per account. Internal transfers are included here, unlike everywhere else:
 * moving money between two accounts does not change spending, but it very
 * much changes a balance.
 *
 * A credit card is measured the same way once its sign is settled. Balances
 * on a card are entered as what is owed, so a month of spending makes that
 * number rise while the rows are negative; the balance change is negated to
 * put both in the same language before they are compared.
 *
 * Rows are placed by the bank's date, not the budget's (0.14.32): a balance
 * moves when TD posts a charge, whatever month the charge is counted in. A
 * charge deferred with "Counts in" is in this month's balances and flow, and
 * listed as counted later; one deferred into this month is in last month's.
 */
export function reconcile(
  transactions: Transaction[],
  accounts: Account[],
  balances: BalanceSnapshot[],
  month: string,
  tolerance: number,
): Reconciliation {
  const period = monthPeriod(month)
  const bankDay = (t: Transaction) => t.bankDate ?? t.date
  const flows = new Map<string, { sum: number; count: number }>()
  const later = new Map<string, { ids: Set<string>; sum: number; month: string }>()

  for (const transaction of transactions) {
    if (!includes(period, bankDay(transaction))) continue
    const current = flows.get(transaction.accountId) ?? { sum: 0, count: 0 }
    current.sum += transaction.amount
    current.count++
    flows.set(transaction.accountId, current)
    if (transaction.date.slice(0, 7) > month) {
      const moved = later.get(transaction.accountId) ?? { ids: new Set<string>(), sum: 0, month: transaction.date.slice(0, 7) }
      // A split row's parts share the row: counted once.
      moved.ids.add(transaction.id.split('#')[0]!)
      moved.sum += transaction.amount
      if (transaction.date.slice(0, 7) < moved.month) moved.month = transaction.date.slice(0, 7)
      later.set(transaction.accountId, moved)
    }
  }

  const results: AccountReconciliation[] = []
  const residual = zeroMoney()
  const notAnchored: string[] = []

  for (const account of accounts) {
    const flow = flows.get(account.id) ?? { sum: 0, count: 0 }
    const opening = openingFor(balances, account.id, month)
    const closing = closingFor(balances, account.id, month)

    const entry: AccountReconciliation = {
      accountId: account.id,
      nickname: account.nickname,
      currency: account.currency,
      kind: account.kind,
      flow: flow.sum,
      count: flow.count,
      opening,
      closing,
      anchored: Boolean(opening && closing),
      withinTolerance: true,
    }
    const moved = later.get(account.id)
    if (moved) entry.countedLater = { count: moved.ids.size, sum: Math.round(moved.sum * 100) / 100, month: moved.month }

    if (opening && closing) {
      const change = closing.balance - opening.balance
      entry.observed = account.kind === 'credit' ? -change : change
      entry.residual = entry.observed - flow.sum
      entry.withinTolerance = Math.abs(entry.residual) <= tolerance
      addTo(residual, account.currency, entry.residual)
    } else if (flow.count > 0 || opening || closing) {
      // Silence about an account with activity would be the worst outcome.
      notAnchored.push(account.nickname)
    }

    results.push(entry)
  }

  const off = new Set(
    results.filter((r) => r.anchored && !r.withinTolerance).map((r) => r.accountId),
  )
  const unexplained = transactions
    .filter((t) => includes(period, bankDay(t)) && off.has(t.accountId))
    .sort((a, z) => Math.abs(z.amount) - Math.abs(a.amount))
    .slice(0, 10)

  return {
    month,
    accounts: results,
    residual,
    balanced: results.every((r) => !r.anchored || r.withinTolerance),
    notAnchored,
    unexplained,
  }
}

/**
 * The month opens where the last one closed. Chaining means one balance an
 * account a month rather than two, and it makes a gap obvious: if no earlier
 * snapshot exists, the month simply is not anchored.
 */
export function openingFor(
  balances: BalanceSnapshot[],
  accountId: string,
  month: string,
): BalanceSnapshot | undefined {
  return latestSnapshot(balances, accountId, dayBefore(`${month}-01`))
}

export function closingFor(
  balances: BalanceSnapshot[],
  accountId: string,
  month: string,
): BalanceSnapshot | undefined {
  const { end } = monthPeriod(month)
  const within = balances.filter(
    (b) => b.accountId === accountId && b.date >= `${month}-01` && b.date <= end,
  )
  return within.sort((a, z) => z.date.localeCompare(a.date))[0]
}

/** ISO date arithmetic in strings, so no timezone can move a day (§5). */
export function dayBefore(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const previous = new Date(Date.UTC(y!, m! - 1, d! - 1))
  return previous.toISOString().slice(0, 10)
}

// --- the tidy step ---------------------------------------------------------

export interface Untidy {
  uncategorized: Transaction[]
  /** Spending on a card claims usually come from, but never tagged as owed. */
  untaggedCandidates: Transaction[]
  /** Still on the generic parent tag, with no `Parent: …` sub-tag. */
  parentOnly: Transaction[]
  unreviewed: number
}

/**
 * What the month is still missing. The candidates are the useful half: a
 * purchase on an account tracked only for reimbursement that carries no
 * reimbursable family tag (`Reimbursable` or `Reimbursable: …`) is either a
 * forgotten tag or a genuine personal expense, and only the user knows which.
 *
 * Which accounts those are is inferred rather than configured, because being
 * kept out of the family budget does not on its own mean claims happen there
 * — a separate business account is out of the budget too, and asking about a
 * missing tag on every one of its expenses would be noise forever. So an
 * account only qualifies once it has actually carried the tag at some point.
 * The cost is that the first claim on a brand-new card goes unflagged, which
 * is the better way to be wrong: the app should not presume.
 */
export function findUntidy(
  transactions: Transaction[],
  accounts: Account[],
  month: string,
  config: EtmConfig,
): Untidy {
  const period = monthPeriod(month)
  const hasClaimed = new Set(
    transactions
      .filter((t) => isReimbursable(t, config.reimbursableTag))
      .map((t) => t.accountId),
  )
  const forReimbursement = new Set(
    accounts.filter((a) => a.excludedFromBudget && hasClaimed.has(a.id)).map((a) => a.id),
  )
  const uncategorized: Transaction[] = []
  const untaggedCandidates: Transaction[] = []
  const parentOnly: Transaction[] = []
  let unreviewed = 0

  for (const transaction of transactions) {
    if (!includes(period, transaction.date)) continue
    if (transaction.internal) continue
    if (!transaction.category || /^uncategorized$/i.test(transaction.category)) {
      uncategorized.push(transaction)
    }
    if (
      forReimbursement.has(transaction.accountId) &&
      transaction.amount < 0 &&
      !isReimbursable(transaction, config.reimbursableTag)
    ) {
      untaggedCandidates.push(transaction)
    }
    if (isParentOnlyReimbursable(transaction.tags, config.reimbursableTag)) {
      parentOnly.push(transaction)
    }
    if (!transaction.reviewed) unreviewed++
  }

  return { uncategorized, untaggedCandidates, parentOnly, unreviewed }
}