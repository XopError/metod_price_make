/** Р3. Тот же советчик, что в backend/modules/analytics/advisor.py. Цены не склеиваются. */

export const methodVersion = 'r3-advisor-v2'
const zTwo = 1.96
const zOne = 1.645
const economicsFields = ['leaseMarginMinor','serviceCostMinor','giftCostMinor','managerPayMinor','checkCostMinor','dealerMinMinor','dealerMaxMinor','concessionMinor','qLeaseWithService','qLeaseOnly','qWalkAway'] as const
const policyFields = ['agreementFloor','minCell','businessLiftMinor','deltaProfitMinor','deltaLease'] as const
type EconomicsField = typeof economicsFields[number]
type PolicyField = typeof policyFields[number]
export type LeaseLink = 'fixed' | 'depends' | null
export type Economics = Record<EconomicsField, number | null> & {leaseLink: LeaseLink}
export type Policy = Record<PolicyField, number | null>
export type AdviceDeal = {priceMinor:number;outcome:'purchase'|'refusal'}
type Warning = {code:string;message:string}
type Cell = {
  priceMinor:number;dealsCount:number;purchasesCount:number;refusalsCount:number;agreementRate:number|null
  wilsonLow:number|null;wilsonHigh:number|null;wilsonLowerOneSided:number|null;thin:boolean;belowCostAnchor:boolean
  expectedProfitMinor:number|null;scenarioLowMinor:number|null;scenarioHighMinor:number|null
  isStarting:boolean;isCeiling:boolean;isUpperObserved:boolean
}
export type Advice = {
  id:string;methodVersion:string;ruleVersion:string;scope:unknown;dataRevision:number|null;createdAt:string|null
  status:'no_data'|'scenario'|'advisory';mode:'scenario';verifiedModel:false;blocksDeal:false;rewritesOffer:false;moneyStatus:'established'|'not_established'
  missingMoney:string[];causalPriceEffect:false;composition:string;assumptions:string[]
  costAnchorMinor:number|null;dealerMinMinor:number|null;dealerMaxMinor:number|null
  observedMinMinor:number|null;observedMaxMinor:number|null;upperPriceMinor:number|null;upperPriceRole:string
  qOutcome:string;wilsonTwoSidedRole:string;wilsonOneSidedRole:string
  forecast:{status:string;reason:string}
  startingPriceMinor:number|null;startingRole:string|null;simpleAlternativePriceMinor:number|null
  ceilingPriceMinor:number|null;ceilingIsDecision:boolean;ceilingRole:string
  personalization:{status:'unavailable';beatsSimpleAlternative:null;reason:string}
  cells:Cell[];gift:{profitMinor:number|null;leaseMinor:number|null;serviceMinor:number|null;payMinor:number|null;checkMinor:number|null;missing:string[];message:string}
  concession:{priceMinor:number|null;agreementRate:number|null;expectedProfitMinor:number|null;message:string}
  sourceDealCount:number;warnings:Warning[];elapsedMs:number;economics:Economics;policy:Policy
  outcomes?:AdviceOutcome[]
}
export type AdviceOutcome = {id:string;adviceId:string;finalPriceMinor:number;reason:string;note:string;recordedAt:string}
export type PilotRow = {group:'advisor'|'current';profitMinor?:number|null;leaseClosed:boolean;followed?:boolean|null;managerId?:string|null;deviationReason?:string;receivedAdvice?:boolean}
export type PilotResult = {
  methodVersion:string;method:string;seed:number;reps:number;primary:string
  groups:{advisor:GroupView;current:GroupView};deltaProfitMinor:number|null
  reportStatus:string;profitBoundRole:string;profitOneSidedRole:string
  profitIntervalMinor:{low:number;high:number;role?:string}|null;profitLowerMinor:number|null;profitLowerOneSidedMinor:number|null
  deltaLease:number|null;leaseInterval:{low:number;high:number;role?:string}|null;leaseLower:number|null;leaseLowerOneSided:number|null
  moneyEstablished:boolean;conclusion:string;perProtocol:PilotResult|null;role?:string
  deviations:{reason:string;count:number}[];recommendationCoverage:number|null;source:string|null
}
type GroupView = {requests:number;moneyRows:number;meanProfitMinor:number|null;leaseRate:number|null}
type Q = {n:bigint;d:bigint}

export class LCG {
  state: number
  constructor(seed: number) { this.state = seed >>> 0 }
  nextUint32() { this.state = Math.imul(1664525, this.state) + 1013904223 >>> 0; return this.state }
  below(count: number) { if (count <= 0) throw Error('Нечего перетасовывать'); return this.nextUint32() % count }
}

function gcd(a: bigint, b: bigint): bigint { return b === 0n ? a : gcd(b, a % b) }
function q(n: bigint | number, d: bigint | number = 1): Q {
  let numer = BigInt(n), denom = BigInt(d)
  if (denom < 0n) { numer = -numer; denom = -denom }
  const sign = numer < 0n ? -1n : 1n
  const abs = numer < 0n ? -numer : numer
  const divisor = gcd(abs, denom)
  return {n: sign * (abs / divisor), d: denom / divisor}
}
function add(a: Q, b: Q) { return q(a.n * b.d + b.n * a.d, a.d * b.d) }
function sub(a: Q, b: Q) { return add(a, {n: -b.n, d: b.d}) }
function cmp(a: Q, b: Q) { const left = a.n * b.d, right = b.n * a.d; return left < right ? -1 : left > right ? 1 : 0 }
function roundMinor(value: Q) {
  const negative = value.n < 0n
  const numer = negative ? -value.n : value.n
  const whole = numer / value.d
  const rest = numer % value.d
  const rounded = rest * 2n >= value.d ? whole + 1n : whole
  return Number(negative ? -rounded : rounded)
}
function fillEconomics(value?: Partial<Economics>): Economics {
  const filled = Object.fromEntries(economicsFields.map(name => [name, value?.[name] ?? null])) as Economics
  const link = value?.leaseLink ?? null
  if (link !== null && link !== 'fixed' && link !== 'depends') throw Error('Связь лизинга с ценой услуги: fixed, depends или пусто')
  filled.leaseLink = link
  return filled
}
function fillPolicy(value?: Partial<Policy>): Policy {
  return Object.fromEntries(policyFields.map(name => [name, value?.[name] ?? null])) as Policy
}
function checkEconomics(economics: Economics) {
  for (const name of ['serviceCostMinor','giftCostMinor','managerPayMinor','checkCostMinor','dealerMinMinor','dealerMaxMinor','concessionMinor'] as const) {
    const item = economics[name]
    if (item !== null && (!Number.isInteger(item) || item < 0)) throw Error('Поле ' + name + ' должно быть целым числом от нуля или пустым')
  }
  if (economics.leaseMarginMinor !== null && !Number.isInteger(economics.leaseMarginMinor)) throw Error('Маржа лизинга должна быть целым числом копеек или пустой')
  if ((economics.dealerMinMinor === null) !== (economics.dealerMaxMinor === null)) throw Error('Диапазон дилера задаётся парой границ или не задаётся')
  if (economics.dealerMinMinor !== null && economics.dealerMaxMinor !== null && economics.dealerMinMinor > economics.dealerMaxMinor) throw Error('Нижняя граница дилера выше верхней')
  const shares = [economics.qLeaseWithService, economics.qLeaseOnly, economics.qWalkAway]
  if (shares.some(item => item !== null) && shares.some(item => item === null)) throw Error('Три вероятности исхода задаются вместе')
  if (shares.every(item => item !== null)) {
    if (shares.some(item => item! < 0 || item! > 1)) throw Error('Вероятность исхода — число от 0 до 1')
    if (Math.abs(shares[0]! + shares[1]! + shares[2]! - 1) > 1e-9) throw Error('Вероятности исходов должны давать в сумме 1')
  }
}
function checkPolicy(policy: Policy) {
  const floor = policy.agreementFloor
  if (floor !== null && !(floor > 0 && floor < 1)) throw Error('Порог согласия q задаётся между 0 и 1 или остаётся пустым')
  if (policy.minCell !== null && (!Number.isInteger(policy.minCell) || policy.minCell < 1)) throw Error('Минимальный объём ячейки — целое число от 1 или пусто')
  for (const name of ['businessLiftMinor','deltaProfitMinor'] as const) {
    const item = policy[name]
    if (item !== null && (!Number.isInteger(item) || item < 0)) throw Error('Поле ' + name + ' должно быть целым от нуля или пустым')
  }
  if (policy.deltaLease !== null && !(policy.deltaLease >= 0 && policy.deltaLease < 1)) throw Error('Допуск конверсии δp задаётся от 0 до 1, не включая 1, или остаётся пустым')
}
function stable(value: unknown): string {
  if (value === undefined) return 'null'
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return '[' + value.map(item => stable(item)).join(',') + ']'
  const entries = Object.entries(value as Record<string, unknown>).sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)
  return '{' + entries.map(([key, item]) => JSON.stringify(key) + ':' + stable(item)).join(',') + '}'
}
async function ruleVersion(economics: Economics, policy: Policy) {
  const bytes = new TextEncoder().encode(stable({economics, method: methodVersion, policy}))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map(item => item.toString(16).padStart(2, '0')).join('').slice(0, 16)
}
function wilson(successes: number, total: number, z: number) {
  if (total <= 0) return null
  const proportion = successes / total
  const z2 = z * z
  const denominator = 1 + z2 / total
  const center = (proportion + z2 / (2 * total)) / denominator
  const margin = z * Math.sqrt(proportion * (1 - proportion) / total + z2 / (4 * total * total)) / denominator
  return [Math.max(0, center - margin), Math.min(1, center + margin)] as const
}
function moneyReady(economics: Economics) {
  const missing: string[] = (['serviceCostMinor','managerPayMinor','checkCostMinor'] as const).filter(name => economics[name] === null)
  const shares = [economics.qLeaseWithService, economics.qLeaseOnly, economics.qWalkAway]
  if (economics.leaseLink === 'fixed' && economics.leaseMarginMinor === null) missing.push('leaseMarginMinor')
  if (economics.leaseLink === 'depends') {
    if (economics.leaseMarginMinor === null) missing.push('leaseMarginMinor')
    if (shares.some(item => item === null)) missing.push('outcomeShares')
  }
  return missing
}
function costs(economics: Economics): Q {
  return add(q(economics.managerPayMinor!), q(economics.checkCostMinor!))
}
function expected(purchases: number, total: number, price: number, economics: Economics): Q | null {
  if (moneyReady(economics).length || total <= 0) return null
  const count = BigInt(total)
  const margin = q(BigInt(purchases) * (BigInt(price) - BigInt(economics.serviceCostMinor!)) - (BigInt(economics.managerPayMinor!) + BigInt(economics.checkCostMinor!)) * count, count)
  if (economics.leaseLink === 'fixed') return add(q(economics.leaseMarginMinor!), margin)
  if (economics.leaseLink === 'depends') {
    const weight = (value: number) => q(BigInt(Math.round(value * 1e12)), 1000000000000n)
    const lease = q(economics.leaseMarginMinor!)
    const service = q(BigInt(price) - BigInt(economics.serviceCostMinor!))
    const spent = costs(economics)
    const withService = sub(add(lease, service), spent)
    const leaseOnly = sub(lease, spent)
    const walkAway = {n: -spent.n, d: spent.d}
    return add(add({n: weight(economics.qLeaseWithService!).n * withService.n, d: weight(economics.qLeaseWithService!).d * withService.d}, {n: weight(economics.qLeaseOnly!).n * leaseOnly.n, d: weight(economics.qLeaseOnly!).d * leaseOnly.d}), {n: weight(economics.qWalkAway!).n * walkAway.n, d: weight(economics.qWalkAway!).d * walkAway.d})
  }
  return margin
}
function atRate(rate: number, price: number, economics: Economics): Q | null {
  if (economics.leaseLink === 'depends' || moneyReady(economics).length) return null
  const scaled = q(BigInt(Math.round(rate * 1e12)), 1000000000000n)
  const margin = sub({n: scaled.n * BigInt(price - economics.serviceCostMinor!), d: scaled.d}, costs(economics))
  return economics.leaseLink === 'fixed' ? add(q(economics.leaseMarginMinor!), margin) : margin
}
function giftOf(economics: Economics): Advice['gift'] {
  const missing = (['leaseMarginMinor','giftCostMinor','managerPayMinor','checkCostMinor'] as const).filter(name => economics[name] === null)
  if (missing.length) return {profitMinor:null, leaseMinor:economics.leaseMarginMinor, serviceMinor:null, payMinor:economics.managerPayMinor === null ? null : -economics.managerPayMinor, checkMinor:economics.checkCostMinor === null ? null : -economics.checkCostMinor, missing:[...missing], message:'Деньги подарка не установлены: пустое поле не заменяется нулём. Прибыль лизинга не приписывается подарку.'}
  return {profitMinor:economics.leaseMarginMinor! - economics.giftCostMinor! - economics.managerPayMinor! - economics.checkCostMinor!, leaseMinor:economics.leaseMarginMinor, serviceMinor:-economics.giftCostMinor!, payMinor:-economics.managerPayMinor!, checkMinor:-economics.checkCostMinor!, missing:[], message:'Прибыль лизинга показана отдельно и не считается прибылью подарка.'}
}

export async function advise(deals: AdviceDeal[], economicsInput?: Partial<Economics>, policyInput?: Partial<Policy>, scope: unknown = null, revision: number | null = null, adviceId = crypto.randomUUID(), createdAt: string | null = null): Promise<Advice> {
  const started = performance.now()
  const economics = fillEconomics(economicsInput)
  const policy = fillPolicy(policyInput)
  checkEconomics(economics)
  checkPolicy(policy)
  const grouped = new Map<number, {priceMinor:number;dealsCount:number;purchasesCount:number}>()
  for (const deal of deals) {
    if (!Number.isInteger(deal.priceMinor) || deal.priceMinor < 1) throw Error('В заявке нет целой цены')
    if (deal.outcome !== 'purchase' && deal.outcome !== 'refusal') throw Error('Решение заявки — покупка или отказ')
    const row = grouped.get(deal.priceMinor) ?? {priceMinor:deal.priceMinor, dealsCount:0, purchasesCount:0}
    row.dealsCount += 1
    if (deal.outcome === 'purchase') row.purchasesCount += 1
    grouped.set(deal.priceMinor, row)
  }
  const cells = [...grouped.values()].sort((a, b) => a.priceMinor - b.priceMinor)
  const missingMoney = moneyReady(economics)
  const warnings: Warning[] = [
    {code:'NOT_CAUSAL', message:'Доля согласия в ячейке описывает историю предложенной цены. Это не причинный эффект цены.'},
    {code:'NOT_A_BLOCK', message:'Совет не запрещает сделку, не переписывает цену и не заменяет решение менеджера.'},
    {code:'COST_IS_ANCHOR', message:'Себестоимость — ориентир расчёта, а не разрешённая нижняя цена и не пол предложения.'},
    {code:'PACKAGE_PRICE', message:'Цена считается на весь выбранный состав, а не как сумма прайсов отдельных услуг.'},
  ]
  if (!cells.length) warnings.push({code:'NO_DATA', message:'Для этого состава нет заявок. Цену не назначаем.'})
  else if (cells.length === 1) warnings.push({code:'SINGLE_PRICE', message:'В истории одна цена. Сравнивать нечего: это сценарий, не выбор среди цен.'})
  if (missingMoney.length) warnings.push({code:'MONEY_NOT_ESTABLISHED', message:'Деньги всей сделки не установлены. Пустые поля: ' + missingMoney.join(', ') + '.'})
  if (economics.dealerMinMinor === null) warnings.push({code:'DEALER_RANGE_MISSING', message:'Диапазон дилера не задан. Минимум и максимум истории — описание предложений, не разрешённый коридор.'})
  const described: Cell[] = cells.map(cell => {
    const two = wilson(cell.purchasesCount, cell.dealsCount, zTwo)
    const one = wilson(cell.purchasesCount, cell.dealsCount, zOne)
    const point = expected(cell.purchasesCount, cell.dealsCount, cell.priceMinor, economics)
    const low = two ? atRate(two[0], cell.priceMinor, economics) : null
    const high = two ? atRate(two[1], cell.priceMinor, economics) : null
    return {
      priceMinor:cell.priceMinor, dealsCount:cell.dealsCount, purchasesCount:cell.purchasesCount, refusalsCount:cell.dealsCount - cell.purchasesCount,
      agreementRate:cell.dealsCount ? cell.purchasesCount / cell.dealsCount : null,
      wilsonLow:two ? two[0] : null, wilsonHigh:two ? two[1] : null, wilsonLowerOneSided:one ? one[0] : null,
      thin:policy.minCell === null || cell.dealsCount < policy.minCell,
      belowCostAnchor:economics.serviceCostMinor !== null && cell.priceMinor < economics.serviceCostMinor,
      expectedProfitMinor:point ? roundMinor(point) : null,
      scenarioLowMinor:low ? roundMinor(low) : null, scenarioHighMinor:high ? roundMinor(high) : null,
      isStarting:false, isCeiling:false, isUpperObserved:false,
    }
  })
  const best = (rows: Cell[]) => {
    const ready = rows.filter(row => expected(row.purchasesCount, row.dealsCount, row.priceMinor, economics))
    if (!ready.length) return null
    return [...ready].sort((a, b) => {
      const order = cmp(expected(b.purchasesCount, b.dealsCount, b.priceMinor, economics)!, expected(a.purchasesCount, a.dealsCount, a.priceMinor, economics)!)
      return order || a.priceMinor - b.priceMinor
    })[0]
  }
  const simple = best(described)
  const minCell = policy.minCell
  const floor = policy.agreementFloor
  const supported = minCell === null ? described : described.filter(row => row.dealsCount >= minCell)
  const gate = floor === null ? supported : supported.filter(row => row.wilsonLowerOneSided !== null && row.wilsonLowerOneSided >= floor)
  let ceiling: Cell | null = null
  let starting: Cell | null = null
  if (minCell === null) warnings.push({code:'NO_SUPPORT_RULE', message:'Минимальный объём ячейки не задан. Цену рекомендации не назначаем, доли в таблице остаются видны.'})
  else if (policy.agreementFloor !== null && !gate.length) warnings.push({code:'NO_CEILING', message:'Нет цены с опорой и нижней односторонней границей согласия не ниже q. Рекомендацию по этому правилу не назначаем.'})
  else {
    starting = best(gate)
    if (starting) starting.isStarting = true
  }
  if (policy.agreementFloor !== null && policy.minCell !== null && gate.length) {
    ceiling = gate.reduce((bestRow, row) => row.priceMinor > bestRow.priceMinor ? row : bestRow)
    ceiling.isCeiling = true
  }
  if (simple && starting && simple.priceMinor !== starting.priceMinor) warnings.push({code:'SIMPLE_DIFFERS', message:'Простое правило без порога q даёт другую цену. Рекомендация остаётся внутри цен, прошедших q.'})
  if (described.length) described[described.length - 1].isUpperObserved = true
  const ceilingIsDecision = false
  const status: Advice['status'] = described.length ? 'scenario' : 'no_data'
  if (described.some(row => row.thin)) warnings.push({code:'THIN_CELL', message:'Есть тонкая ячейка или объём ячейки не задан. Для неё показан сценарий, а не гарантия.'})
  if (described.some(row => row.belowCostAnchor)) warnings.push({code:'BELOW_COST_ANCHOR', message:'Есть цена ниже себестоимости-ориентира. Она остаётся в таблице: ориентир не запрещает предложение.'})
  if (starting && economics.dealerMinMinor !== null && economics.dealerMaxMinor !== null && (starting.priceMinor < economics.dealerMinMinor || starting.priceMinor > economics.dealerMaxMinor)) warnings.push({code:'OUTSIDE_DEALER_BAND', message:'Стартовая цена вне названного диапазона дилера. Совет её показывает и не запрещает сделку.'})
  const prices = described.map(row => row.priceMinor)
  return {
    id:adviceId, methodVersion, ruleVersion:await ruleVersion(economics, policy), scope, dataRevision:revision, createdAt,
    status, mode:'scenario', verifiedModel:false, blocksDeal:false, rewritesOffer:false, moneyStatus:missingMoney.length || !described.length ? 'not_established' : 'established',
    missingMoney, causalPriceEffect:false, composition:'выбранный пакет целиком',
    assumptions:assumptionsOf(economics),
    costAnchorMinor:economics.serviceCostMinor, dealerMinMinor:economics.dealerMinMinor, dealerMaxMinor:economics.dealerMaxMinor,
    observedMinMinor:prices[0] ?? null, observedMaxMinor:prices.at(-1) ?? null, upperPriceMinor:prices.at(-1) ?? null,
    upperPriceRole:'исследуемая граница наблюдения, не гарантированный отказ',
    qOutcome:'покупка услуги',
    wilsonTwoSidedRole:'двусторонний 95% интервал Уилсона',
    wilsonOneSidedRole:'односторонняя нижняя 95% граница Уилсона, не двусторонний интервал',
    forecast:{status:'withheld', reason:'Персональный прогноз не выдаётся: в учебных заявках нет признаков до цены, нет случайного назначения цены и нет подтверждения переносимости на клиентов Европлана.'},
    startingPriceMinor:starting?.priceMinor ?? null,
    startingRole:starting ? (policy.agreementFloor !== null ? 'цена с наибольшим ожидаемым результатом среди цен, прошедших q' : 'цена с наибольшим ожидаемым результатом среди ячеек с заданной опорой') : null,
    simpleAlternativePriceMinor:simple?.priceMinor ?? null, ceilingPriceMinor:ceiling?.priceMinor ?? null, ceilingIsDecision,
    ceilingRole:'верхняя цена, проходящая заданный вероятностный критерий; не цена гарантированного отказа',
    personalization:{status:'unavailable', beatsSimpleAlternative:null, reason:'Персональный прогноз не выдаётся: в учебных заявках нет признаков до цены, нет случайного назначения цены и нет подтверждения переносимости на клиентов Европлана.'},
    cells:described, gift:giftOf(economics), concession:concessionOf(starting, described, economics),
    sourceDealCount:deals.length, warnings, elapsedMs:Math.round((performance.now() - started) * 1000) / 1000, economics, policy,
  }
}
function assumptionsOf(economics: Economics) {
  const lines = [
    'Отказ остаётся в знаменателе. Пустая себестоимость не заменяется нулём.',
    'Премия и затраты проверки вычитаются из заявки один раз.',
  ]
  if (economics.leaseLink === 'fixed') lines.push('Пользователь указал, что заключение лизинга не зависит от цены услуги. Результат лизинга входит в каждую заявку один раз.')
  else if (economics.leaseLink === 'depends') lines.push('Вероятности трёх исходов заданы пользователем. Это сценарное предположение, не прогноз модели.')
  else lines.push('Результат лизинга не входит в выбор цены: не сказано, зависит ли заключение лизинга от цены услуги.')
  return lines
}
function concessionOf(starting: Cell | null, cells: Cell[], economics: Economics): Advice['concession'] {
  if (economics.concessionMinor === null) return {priceMinor:null, agreementRate:null, expectedProfitMinor:null, message:'Уступка не задана. Чужую долю согласия на неё не переносим.'}
  if (!starting) return {priceMinor:null, agreementRate:null, expectedProfitMinor:null, message:'Нет стартовой цены с установленными деньгами, поэтому цену уступки не из чего вычитать.'}
  const price = starting.priceMinor - economics.concessionMinor
  if (price < 1) return {priceMinor:price, agreementRate:null, expectedProfitMinor:null, message:'Уступка не оставляет положительную цену. Долю согласия с другой ячейки не берём.'}
  const found = cells.find(row => row.priceMinor === price)
  if (!found) return {priceMinor:price, agreementRate:null, expectedProfitMinor:null, message:'Для цены уступки нет своей ячейки. Долю согласия с другой цены не берём.'}
  return {priceMinor:price, agreementRate:found.agreementRate, expectedProfitMinor:found.expectedProfitMinor, message:'Уступка сравнена только со своей ячейкой той же цены.'}
}
export function lessonDeals(): AdviceDeal[] {
  const pack = (price: number, purchases: number, total: number): AdviceDeal[] => [
    ...Array.from({length:purchases}, () => ({priceMinor:price, outcome:'purchase' as const})),
    ...Array.from({length:total - purchases}, () => ({priceMinor:price, outcome:'refusal' as const})),
  ]
  return [...pack(100000, 90, 100), ...pack(150000, 55, 100), ...pack(200000, 40, 100)]
}
export function lessonEconomics(): Economics {
  return {leaseMarginMinor:0, serviceCostMinor:40000, giftCostMinor:40000, managerPayMinor:0, checkCostMinor:0, dealerMinMinor:100000, dealerMaxMinor:200000, concessionMinor:50000, leaseLink:null, qLeaseWithService:null, qLeaseOnly:null, qWalkAway:null}
}
export function lessonPolicy(): Policy {
  return {agreementFloor:0.5, minCell:50, businessLiftMinor:null, deltaProfitMinor:null, deltaLease:null}
}
function mean(rows: PilotRow[], field: 'profitMinor'): [Q | null, number] {
  const values = rows.filter(row => row[field] !== undefined && row[field] !== null)
  if (!values.length) return [null, 0]
  return [q(values.reduce((sum, row) => sum + Number(row[field]), 0), values.length), values.length]
}
function leaseRate(rows: PilotRow[]) { return rows.length ? q(rows.filter(row => row.leaseClosed).length, rows.length) : null }
export function resample<T extends {managerId?: string | null}>(rows: T[], rng: LCG, byManager: boolean): T[] {
  if (!rows.length) return []
  if (!byManager) return Array.from({length:rows.length}, () => rows[rng.below(rows.length)])
  const order: string[] = []
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const key = row.managerId ?? ''
    if (!groups.has(key)) { order.push(key); groups.set(key, []) }
    groups.get(key)!.push(row)
  }
  return Array.from({length:order.length}, () => order[rng.below(order.length)]).flatMap(key => groups.get(key)!)
}
function percentile(values: Q[], numerator: bigint, denominator: bigint) {
  const ordered = [...values].sort(cmp)
  const span = BigInt(ordered.length - 1)
  const scaled = span * numerator
  const low = Number(scaled / denominator)
  const remainder = scaled % denominator
  if (remainder === 0n) return ordered[low]
  const gap = sub(ordered[low + 1], ordered[low])
  return add(ordered[low], {n: gap.n * remainder, d: gap.d * denominator})
}
function groupView(rows: PilotRow[]): GroupView {
  const [profit, moneyRows] = mean(rows, 'profitMinor')
  const rate = leaseRate(rows)
  return {requests:rows.length, moneyRows, meanProfitMinor:profit ? roundMinor(profit) : null, leaseRate:rate ? Number(rate.n) / Number(rate.d) : null}
}
export function conclude(lowerProfit: Q | null, lowerLease: Q | null, pointLease: Q | null, policy: Policy, moneyEstablished: boolean, comparable: boolean) {
  if (!comparable) return 'данных недостаточно'
  if (!moneyEstablished) return 'деньги по всему потоку не установлены'
  if (!lowerProfit || !lowerLease) return 'данных недостаточно'
  if (policy.businessLiftMinor === null || policy.deltaProfitMinor === null || policy.deltaLease === null) return 'допуски не заданы'
  const lift = q(policy.businessLiftMinor)
  const deltaProfit = q(policy.deltaProfitMinor)
  const deltaLease = q(BigInt(Math.round(policy.deltaLease * 1e12)), 1000000000000n)
  if (cmp(lowerLease, {n: -deltaLease.n, d: deltaLease.d}) <= 0) {
    if (pointLease && cmp(pointLease, {n: -deltaLease.n, d: deltaLease.d}) <= 0) return 'защита конверсии не пройдена'
    return 'данных недостаточно'
  }
  if (cmp(lowerProfit, q(0)) > 0 && cmp(lowerProfit, lift) >= 0) return 'рост прибыли при защите конверсии'
  if (cmp(lowerProfit, q(0)) > 0 && cmp(lowerProfit, lift) < 0) return 'ниже заранее выбранной бизнес-значимости'
  if (cmp(lowerProfit, {n: -deltaProfit.n, d: deltaProfit.d}) > 0) return 'неухудшение не доказывает пользу'
  return 'данных недостаточно'
}
function arm(rows: PilotRow[], name: PilotRow['group']) {
  return rows.filter(row => row.group === name)
}
export function evaluatePilot(rows: PilotRow[], policyInput?: Partial<Policy>, reps = 2000, seed = 20261113, includeProtocol = true): PilotResult {
  const policy = fillPolicy(policyInput)
  checkPolicy(policy)
  if (!Number.isInteger(reps) || reps < 200 || reps > 10000) throw Error('Число повторов бутстрепа — от 200 до 10000')
  if (!rows.length) throw Error('Для проверки нужны заявки обеих групп')
  const advisor = arm(rows, 'advisor')
  const current = arm(rows, 'current')
  if (rows.some(row => row.group !== 'advisor' && row.group !== 'current')) throw Error('Группа заявки — советчик или текущий способ')
  const managers = rows.map(row => row.managerId)
  if (managers.some(Boolean) && !managers.every(Boolean)) throw Error('Единица распределения задана не у всех заявок')
  const byManager = managers.every(Boolean)
  const comparable = advisor.length > 0 && current.length > 0
  const moneyEstablished = comparable && [...advisor, ...current].every(row => row.profitMinor !== undefined && row.profitMinor !== null)
  const method = byManager ? 'кластерный бутстреп по менеджерам' : 'бутстреп заявок'
  let pointDelta: Q | null = null
  let profitInterval: PilotResult['profitIntervalMinor'] = null
  let profitLower: Q | null = null
  let profitLowerOneSided: Q | null = null
  let leaseInterval: PilotResult['leaseInterval'] = null
  let leaseLower: Q | null = null
  let leaseLowerOneSided: Q | null = null
  if (comparable && groupView(advisor).moneyRows && groupView(current).moneyRows) {
    pointDelta = sub(mean(advisor, 'profitMinor')[0]!, mean(current, 'profitMinor')[0]!)
    const rng = new LCG(seed)
    const advisorMoney = advisor.filter(row => row.profitMinor !== undefined && row.profitMinor !== null)
    const currentMoney = current.filter(row => row.profitMinor !== undefined && row.profitMinor !== null)
    const drawMoney = (rows: PilotRow[]) => {
      const samples: Q[] = []
      for (let index = 0; index < reps; index += 1) {
        const value = mean(resample(rows, rng, byManager), 'profitMinor')[0]
        if (value) samples.push(value)
      }
      return samples
    }
    const leftSamples = drawMoney(advisorMoney)
    const rightSamples = drawMoney(currentMoney)
    const profitPairs = leftSamples.slice(0, rightSamples.length).map((left, index) => sub(left, rightSamples[index]))
    if (profitPairs.length) {
      profitLower = percentile(profitPairs, 1n, 40n)
      profitLowerOneSided = percentile(profitPairs, 1n, 20n)
      profitInterval = {low:roundMinor(profitLower), high:roundMinor(percentile(profitPairs, 39n, 40n)), role:'двусторонний 95% интервал, нижняя граница — 2,5-й перцентиль'}
    }
    const leaseLeft = leaseSamples(advisor, seed + 1, byManager, reps)
    const leaseRight = leaseSamples(current, seed + 2, byManager, reps)
    const leasePairs = leaseLeft.map((item, index) => sub(item, leaseRight[index]))
    leaseLower = percentile(leasePairs, 1n, 40n)
    leaseLowerOneSided = percentile(leasePairs, 1n, 20n)
    const leaseHigh = percentile(leasePairs, 39n, 40n)
    leaseInterval = {low:Number(leaseLower.n) / Number(leaseLower.d), high:Number(leaseHigh.n) / Number(leaseHigh.d), role:'двусторонний 95% интервал, нижняя граница — 2,5-й перцентиль'}
  }
  const advisorRate = leaseRate(advisor)
  const currentRate = leaseRate(current)
  const pointLease = comparable && advisorRate && currentRate ? sub(advisorRate, currentRate) : null
  const conclusion = conclude(profitLower, leaseLower, pointLease, policy, moneyEstablished, comparable)
  const coverage = advisor.length && advisor.every(row => row.receivedAdvice !== undefined) ? advisor.filter(row => row.receivedAdvice).length / advisor.length : null
  const reasons = new Map<string, number>()
  for (const row of advisor) if (row.followed === false) {
    const reason = row.deviationReason?.trim() || 'причина не указана'
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1)
  }
  let perProtocol: PilotResult | null = null
  if (includeProtocol && current.length && advisor.some(row => row.followed === true)) {
    perProtocol = evaluatePilot([...advisor.filter(row => row.followed === true), ...current], policy, reps, seed, false)
    perProtocol.role = 'диагностика, не доказательство эффекта'
  }
  return {
    methodVersion, method, seed, reps, primary:'назначенная группа',
    groups:{advisor:groupView(advisor), current:groupView(current)},
    reportStatus:'сценарий',
    profitBoundRole:'двусторонний 95% интервал, нижняя граница — 2,5-й перцентиль',
    profitOneSidedRole:'односторонний 95%, 5-й перцентиль; в решение о росте не подставляется',
    deltaProfitMinor:pointDelta ? roundMinor(pointDelta) : null, profitIntervalMinor:profitInterval,
    profitLowerMinor:profitLower ? roundMinor(profitLower) : null,
    profitLowerOneSidedMinor:profitLowerOneSided ? roundMinor(profitLowerOneSided) : null,
    deltaLease:comparable && advisorRate && currentRate ? Number(sub(advisorRate, currentRate).n) / Number(sub(advisorRate, currentRate).d) : null,
    leaseInterval, leaseLower:leaseLower ? Number(leaseLower.n) / Number(leaseLower.d) : null,
    leaseLowerOneSided:leaseLowerOneSided ? Number(leaseLowerOneSided.n) / Number(leaseLowerOneSided.d) : null,
    moneyEstablished, conclusion, perProtocol, deviations:[...reasons.entries()].sort(([a], [b]) => a < b ? -1 : 1).map(([reason, count]) => ({reason, count})),
    recommendationCoverage:coverage, source:null,
  }
}
function leaseSamples(rows: PilotRow[], seed: number, byManager: boolean, reps: number) {
  const rng = new LCG(seed)
  return Array.from({length:reps}, () => leaseRate(resample(rows, rng, byManager))!)
}
export function illustrativeRows(kind: 'gain' | 'lease_drop'): PilotRow[] {
  const lease = 500000, paid = 110000, gift = 40000
  const row = (group: PilotRow['group'], profit: number, closed: boolean): PilotRow => ({group, profitMinor:profit, leaseClosed:closed, followed:true, managerId:null, deviationReason:''})
  const current = [...Array.from({length:2}, () => row('current', lease + paid, true)), ...Array.from({length:4}, () => row('current', lease - gift, true)), ...Array.from({length:2}, () => row('current', lease, true)), ...Array.from({length:2}, () => row('current', 0, false))]
  const leaseOnly = kind === 'lease_drop' ? 2 : 3
  const refused = kind === 'lease_drop' ? 3 : 2
  const advisor = [...Array.from({length:4}, () => row('advisor', lease + paid, true)), row('advisor', lease - gift, true), ...Array.from({length:leaseOnly}, () => row('advisor', lease, true)), ...Array.from({length:refused}, () => row('advisor', 0, false))]
  return [...current, ...advisor]
}
export function illustrativePolicy(): Policy {
  return {agreementFloor:null, minCell:null, businessLiftMinor:10000, deltaProfitMinor:20000, deltaLease:0.05}
}
