// 지원금 내역 (이 기기에 남기는 기록)
// 서버에는 아직 건별 내역 API가 없어서, 잔액을 확인할 때마다 이전 값과 비교해 달라진 만큼을 기록해요.
//  - 받은 지원금(totalGranted)이 늘면 → "지원금 받음"
//  - 쓴 돈(totalGranted - balance)이 늘면 → "지원금 사용"
// 서버의 /wallets/me/transactions 가 생기면 그 내역을 먼저 써요 (FundHistoryPage).
import { userStore } from '../api/client'

const KEY = 'daonpay.fundLog.v1'
const MAX = 300

function keyFor(userId) {
  return `${KEY}.${userId ?? 'me'}`
}

function load(userId) {
  try {
    const v = JSON.parse(localStorage.getItem(keyFor(userId)) || 'null')
    if (v && Array.isArray(v.items)) return v
  } catch {
    /* 무시 */
  }
  return { last: null, items: [] }
}

function save(userId, v) {
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify({ ...v, items: v.items.slice(0, MAX) }))
  } catch {
    /* 저장 공간이 없으면 기록만 못 남겨요 */
  }
}

// fund: { totalGranted, balance, noWallet } (fundApi.me 결과)
export function syncFundLog(fund) {
  if (!fund || typeof fund.balance !== 'number') return
  const userId = fund.userId ?? userStore.get()?.userId
  const log = load(userId)
  const now = new Date().toISOString()
  const total = fund.totalGranted ?? 0
  const used = total - fund.balance
  const add = (type, amount, extra) =>
    log.items.unshift({ id: `${Date.now()}-${log.items.length}-${type}`, type, amount, balanceAfter: fund.balance, at: now, ...extra })

  if (!log.last) {
    // 처음 확인할 때: 그동안 받은 돈과 쓴 돈을 한 줄씩 남겨요
    if (total > 0) add('GRANT', total, { first: true, balanceAfter: total })
    if (used > 0) add('PAYMENT', used, { first: true })
  } else {
    const granted = total - log.last.total
    const spent = used - log.last.used
    if (granted > 0) add('GRANT', granted, { balanceAfter: log.last.balance + granted })
    if (spent > 0) add('PAYMENT', spent)
    if (granted < 0 || spent < 0) add('ADJUSTMENT', fund.balance - log.last.balance)
  }
  log.last = { total, used, balance: fund.balance, at: now }
  save(userId, log)
}

export function readFundLog(userId = userStore.get()?.userId) {
  return load(userId).items
}
