/**
 * 로또 6/45 핵심 로직 (순수 함수만 모아 둔 모듈)
 * - 번호 생성 (고정수 / 제외수)
 * - 추첨 및 등수 판정
 * - 당첨금 세금 계산 (2023-01-01 이후 기준)
 * - 몬테카를로 시뮬레이션
 * UI와 분리해 두어 테스트(scripts/test-logic.ts)에서 그대로 검증한다.
 */

export type Rank = 1 | 2 | 3 | 4 | 5
export type Game = number[]

/** 로또 1게임 가격(원) */
export const LOTTO_PRICE = 1000
/** 6/45 전체 조합 수 */
export const TOTAL_COMBINATIONS = 8_145_060
/** 1주일에 하는 추첨 횟수 */
export const DRAWS_PER_YEAR = 52

const MIN_NUMBER = 1
const MAX_NUMBER = 45

export function isLottoNumber(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= MIN_NUMBER && n <= MAX_NUMBER
}

/* ------------------------------------------------------------------ */
/* 난수                                                                */
/* ------------------------------------------------------------------ */

function randomInt(maxExclusive: number): number {
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    // 모듈로 편향을 없애기 위해 maxExclusive의 배수 범위만 사용한다.
    const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive
    const buf = new Uint32Array(1)
    let value = limit
    while (value >= limit) {
      cryptoObj.getRandomValues(buf)
      value = buf[0]
    }
    return value % maxExclusive
  }
  return Math.floor(Math.random() * maxExclusive)
}

/** pool에서 count개를 중복 없이 뽑는다 (Fisher–Yates). */
export function pickUnique(count: number, pool: number[]): number[] {
  const arr = pool.slice()
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1)
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr.slice(0, count)
}

/* ------------------------------------------------------------------ */
/* 번호 생성                                                           */
/* ------------------------------------------------------------------ */

export interface GenerateOptions {
  /** 반드시 포함할 번호 */
  include?: number[]
  /** 반드시 제외할 번호 */
  exclude?: number[]
}

export class LottoInputError extends Error {}

/**
 * 1게임(6개 번호)을 오름차순으로 생성한다.
 * 고정수는 모두 포함하고, 제외수는 절대 포함하지 않는다.
 */
export function generateGame(options: GenerateOptions = {}): Game {
  const include = uniqueValid(options.include)
  const excludeSet = new Set(uniqueValid(options.exclude))
  const fixed = include.filter((n) => !excludeSet.has(n))

  if (fixed.length > 5) {
    throw new LottoInputError('고정수는 5개까지 고를 수 있어요. 한 자리는 남겨 둬야 해요.')
  }

  const pool: number[] = []
  for (let n = MIN_NUMBER; n <= MAX_NUMBER; n += 1) {
    if (!fixed.includes(n) && !excludeSet.has(n)) pool.push(n)
  }

  const need = 6 - fixed.length
  if (pool.length < need) {
    throw new LottoInputError('제외수가 너무 많아 번호를 채울 수 없어요. 제외수를 줄여 주세요.')
  }

  return [...fixed, ...pickUnique(need, pool)].sort((a, b) => a - b)
}

/** 여러 게임을 한 번에 생성한다. 게임끼리 완전히 같은 조합은 피한다. */
export function generateGames(count: number, options: GenerateOptions = {}): Game[] {
  const safeCount = clamp(Math.round(count), 1, 5)
  const games: Game[] = []
  const seen = new Set<string>()
  let guard = 0

  while (games.length < safeCount && guard < 200) {
    guard += 1
    const game = generateGame(options)
    const key = game.join(',')
    // 조합을 만드는 경우의 수가 충분히 크므로, 5게임이 모두 다르게 나오도록만 보정한다.
    if (seen.has(key) && guard < 200) continue
    seen.add(key)
    games.push(game)
  }
  return games
}

/** 한 회차 추첨: 당첨번호 6개 + 보너스 1개 */
export interface DrawResult {
  numbers: Game
  bonus: number
}

export function drawRound(): DrawResult {
  const all: number[] = []
  for (let n = MIN_NUMBER; n <= MAX_NUMBER; n += 1) all.push(n)
  const picked = pickUnique(7, all)
  const numbers = picked.slice(0, 6).sort((a, b) => a - b)
  return { numbers, bonus: picked[6] }
}

/* ------------------------------------------------------------------ */
/* 등수 판정과 확률                                                     */
/* ------------------------------------------------------------------ */

export interface RankInfo {
  rank: Rank
  label: string
  matchesLabel: string
  /** 이 등수에 해당하는 조합 수 */
  combinations: number
  /** 당첨 확률 (0~1) */
  probability: number
  /** "1/n" 표기에 쓰는 값 */
  oneIn: number
  color: string
}

export const RANK_INFO: RankInfo[] = [
  {
    rank: 1,
    label: '1등',
    matchesLabel: '6개 일치',
    combinations: 1,
    probability: 1 / TOTAL_COMBINATIONS,
    oneIn: TOTAL_COMBINATIONS,
    color: '#f5c451',
  },
  {
    rank: 2,
    label: '2등',
    matchesLabel: '5개 + 보너스',
    combinations: 6,
    probability: 6 / TOTAL_COMBINATIONS,
    oneIn: TOTAL_COMBINATIONS / 6,
    color: '#9fb3c8',
  },
  {
    rank: 3,
    label: '3등',
    matchesLabel: '5개 일치',
    combinations: 228,
    probability: 228 / TOTAL_COMBINATIONS,
    oneIn: TOTAL_COMBINATIONS / 228,
    color: '#c98a5b',
  },
  {
    rank: 4,
    label: '4등',
    matchesLabel: '4개 일치',
    combinations: 11115,
    probability: 11115 / TOTAL_COMBINATIONS,
    oneIn: TOTAL_COMBINATIONS / 11115,
    color: '#7fb2e5',
  },
  {
    rank: 5,
    label: '5등',
    matchesLabel: '3개 일치',
    combinations: 182780,
    probability: 182780 / TOTAL_COMBINATIONS,
    oneIn: TOTAL_COMBINATIONS / 182780,
    color: '#7fd6a0',
  },
]

export const RANK_BY_NUMBER: Record<Rank, RankInfo> = {
  1: RANK_INFO[0],
  2: RANK_INFO[1],
  3: RANK_INFO[2],
  4: RANK_INFO[3],
  5: RANK_INFO[4],
}

/** 당첨번호와 내 번호를 비교해 등수를 돌려준다 (미당첨이면 null). */
export function judge(game: Game, winning: Game, bonus: number): Rank | null {
  const set = new Set(winning)
  let matches = 0
  for (const n of game) if (set.has(n)) matches += 1

  if (matches === 6) return 1
  if (matches === 5) return game.includes(bonus) ? 2 : 3
  if (matches === 4) return 4
  if (matches === 3) return 5
  return null
}

/* ------------------------------------------------------------------ */
/* 당첨금 세금 (기획재정부 고시 · 2023-01-01 시행)                      */
/* ------------------------------------------------------------------ */

/** 비과세 한도: 당첨금 200만 원 이하 */
export const TAX_FREE_LIMIT = 2_000_000
/** 33% 구간이 시작되는 금액: 3억 원 */
export const HIGH_BRACKET_START = 300_000_000
/** 200만 원 초과 ~ 3억 원 이하 구간 세율 (소득세 20% + 지방소득세 2%) */
export const LOW_RATE = 0.22
/** 3억 원 초과분 세율 (소득세 30% + 지방소득세 3%) */
export const HIGH_RATE = 0.33

export interface TaxBreakdown {
  /** 세전 당첨금 */
  gross: number
  /** 비과세 금액 (200만 원 이하일 때만 gross와 같음) */
  taxFree: number
  /** 22% 구간에 걸린 금액 */
  lowBase: number
  /** 33% 구간에 걸린 금액 */
  highBase: number
  /** 22% 구간 세금 (소득세 + 지방소득세) */
  lowTax: number
  /** 33% 구간 세금 (소득세 + 지방소득세) */
  highTax: number
  incomeTax: number
  localTax: number
  totalTax: number
  /** 세후 실수령액 */
  net: number
  /** 실효세율 (총세금 / 세전 당첨금) */
  effectiveRate: number
}

/**
 * 당첨금의 세금과 세후 실수령액을 계산한다.
 * - 200만 원 이하: 전액 비과세
 * - 200만 원 초과 ~ 3억 원 이하: 당첨금 전액에 22%
 * - 3억 원 초과: 3억 원까지 22%, 초과분에 33% (누진)
 * 원 단위 미만은 절사한다.
 */
export function calcTax(grossAmount: number): TaxBreakdown {
  const gross = Math.max(0, Math.floor(Number.isFinite(grossAmount) ? grossAmount : 0))

  if (gross <= TAX_FREE_LIMIT) {
    return {
      gross,
      taxFree: gross,
      lowBase: 0,
      highBase: 0,
      lowTax: 0,
      highTax: 0,
      incomeTax: 0,
      localTax: 0,
      totalTax: 0,
      net: gross,
      effectiveRate: 0,
    }
  }

  const lowBase = Math.min(gross, HIGH_BRACKET_START)
  const highBase = Math.max(0, gross - HIGH_BRACKET_START)
  const lowTax = Math.floor(lowBase * LOW_RATE)
  const highTax = Math.floor(highBase * HIGH_RATE)
  const incomeTax = Math.floor(lowBase * 0.2) + Math.floor(highBase * 0.3)
  const localTax = Math.floor(lowBase * 0.02) + Math.floor(highBase * 0.03)
  const totalTax = lowTax + highTax

  return {
    gross,
    taxFree: 0,
    lowBase,
    highBase,
    lowTax,
    highTax,
    incomeTax,
    localTax,
    totalTax,
    net: gross - totalTax,
    effectiveRate: gross > 0 ? totalTax / gross : 0,
  }
}

/* ------------------------------------------------------------------ */
/* 등수별 기본 당첨금                                                   */
/* ------------------------------------------------------------------ */

export type PrizeTable = Record<Rank, number>

/** 3~5등은 고정 금액, 1·2등은 회차마다 달라 기본값(평균치)을 쓴다. */
export const DEFAULT_PRIZES: PrizeTable = {
  1: 2_000_000_000,
  2: 50_000_000,
  3: 1_500_000,
  4: 50_000,
  5: 5_000,
}

export const PRIZE_ONE_PRESETS = [1_500_000_000, 2_000_000_000, 3_000_000_000, 5_000_000_000]

/* ------------------------------------------------------------------ */
/* 시뮬레이션                                                          */
/* ------------------------------------------------------------------ */

export interface SimOptions {
  /** 매주 구매하는 게임 수 (1~5) */
  gamesPerWeek: number
  /** 기간(년) */
  years: number
  /** 등수별 당첨금 */
  prizes?: PrizeTable
}

export interface SimResult {
  gamesPerWeek: number
  years: number
  weeks: number
  totalGames: number
  spend: number
  counts: Record<Rank, number>
  expected: Record<Rank, number>
  grossWinnings: number
  taxPaid: number
  netWinnings: number
  profit: number
  /** 수익률(%) = 순손익 / 구매금액 * 100 */
  roiPercent: number
  /** 회수율(%) = 세후 당첨금 / 구매금액 * 100 */
  payoutPercent: number
  prizes: PrizeTable
  /** 가장 높은 등수 */
  bestRank: Rank | null
  /** 등수별 첫 당첨 주차(1부터) */
  firstHitWeek: Partial<Record<Rank, number>>
  /** 가장 높은 등수의 당첨 회차 정보 */
  bestHit: { rank: Rank; week: number; numbers: Game } | null
}

export function emptyRankCounts(): Record<Rank, number> {
  return { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
}

/**
 * 실제 로또 확률로 추첨을 반복하는 몬테카를로 시뮬레이션.
 * 매주 한 번 추첨하고 gamesPerWeek 만큼의 게임을 산 것으로 본다.
 */
export function simulate(options: SimOptions): SimResult {
  const gamesPerWeek = clamp(Math.round(options.gamesPerWeek), 1, 5)
  const years = Math.max(1, Math.round(options.years))
  const weeks = years * DRAWS_PER_YEAR
  const prizes = options.prizes ?? DEFAULT_PRIZES

  const counts = emptyRankCounts()
  const firstHitWeek: Partial<Record<Rank, number>> = {}
  let grossWinnings = 0
  let taxPaid = 0
  let bestRank: Rank | null = null
  let bestHit: SimResult['bestHit'] = null

  for (let week = 1; week <= weeks; week += 1) {
    const draw = drawRound()
    for (let g = 0; g < gamesPerWeek; g += 1) {
      const game = generateGame()
      const rank = judge(game, draw.numbers, draw.bonus)
      if (rank === null) continue

      counts[rank] += 1
      const prize = prizes[rank]
      grossWinnings += prize
      taxPaid += calcTax(prize).totalTax
      if (firstHitWeek[rank] === undefined) firstHitWeek[rank] = week
      if (bestRank === null || rank < bestRank) {
        bestRank = rank
        bestHit = { rank, week, numbers: game }
      }
    }
  }

  const totalGames = weeks * gamesPerWeek
  const spend = totalGames * LOTTO_PRICE
  const netWinnings = grossWinnings - taxPaid
  const expected = emptyRankCounts()
  for (const info of RANK_INFO) expected[info.rank] = totalGames * info.probability

  return {
    gamesPerWeek,
    years,
    weeks,
    totalGames,
    spend,
    counts,
    expected,
    grossWinnings,
    taxPaid,
    netWinnings,
    profit: netWinnings - spend,
    roiPercent: spend > 0 ? ((netWinnings - spend) / spend) * 100 : 0,
    payoutPercent: spend > 0 ? (netWinnings / spend) * 100 : 0,
    prizes,
    bestRank,
    firstHitWeek,
    bestHit,
  }
}

/** 1게임당 기대 당첨금(세전)과 환수율 */
export function expectedValue(prizes: PrizeTable = DEFAULT_PRIZES): {
  expectedPrize: number
  returnRate: number
} {
  let sum = 0
  for (const info of RANK_INFO) sum += info.probability * prizes[info.rank]
  return { expectedPrize: sum, returnRate: sum / LOTTO_PRICE }
}

/* ------------------------------------------------------------------ */
/* 번호 분석 및 표시용 도우미                                           */
/* ------------------------------------------------------------------ */

export type BallColor = 'yellow' | 'blue' | 'red' | 'gray' | 'green'

/** 한국 로또 공식 색상: 1~10 노랑, 11~20 파랑, 21~30 빨강, 31~40 검정, 41~45 초록 */
export function ballColor(n: number): BallColor {
  if (n <= 10) return 'yellow'
  if (n <= 20) return 'blue'
  if (n <= 30) return 'red'
  if (n <= 40) return 'gray'
  return 'green'
}

export interface GameSummary {
  sum: number
  odd: number
  even: number
  /** 1~10 / 11~20 / 21~30 / 31~40 / 41~45 구간별 개수 */
  ranges: [number, number, number, number, number]
  low: number
  high: number
  consecutive: number
}

export function summarizeGame(game: Game): GameSummary {
  const ranges: [number, number, number, number, number] = [0, 0, 0, 0, 0]
  let sum = 0
  let odd = 0
  const sorted = game.slice().sort((a, b) => a - b)

  for (const n of sorted) {
    sum += n
    if (n % 2 === 1) odd += 1
    const idx = Math.min(4, Math.floor((n - 1) / 10))
    ranges[idx] += 1
  }

  let consecutive = 0
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] - sorted[i - 1] === 1) consecutive += 1
  }

  return {
    sum,
    odd,
    even: sorted.length - odd,
    ranges,
    low: sorted.filter((n) => n <= 22).length,
    high: sorted.filter((n) => n >= 23).length,
    consecutive,
  }
}

export function formatWon(value: number): string {
  const rounded = Math.round(value)
  return `${rounded.toLocaleString('ko-KR')}원`
}

/** 1,234,567,890 → "12억 3,456만 7,890원" 느낌의 짧은 표기 */
export function formatKoreanWon(value: number): string {
  const n = Math.round(value)
  const sign = n < 0 ? '-' : ''
  const abs = Math.abs(n)
  const eok = Math.floor(abs / 100_000_000)
  const man = Math.floor((abs % 100_000_000) / 10_000)
  const won = abs % 10_000

  if (abs === 0) return '0원'

  const parts: string[] = []
  if (eok > 0) parts.push(`${eok.toLocaleString('ko-KR')}억`)
  if (man > 0) parts.push(`${man.toLocaleString('ko-KR')}만`)
  if (won > 0) parts.push(won.toLocaleString('ko-KR'))
  return `${sign}${parts.join(' ')}원`
}

/** 1/8,145,060 처럼 확률을 "1/n"로 표기 */
export function formatOdds(oneIn: number): string {
  if (!Number.isFinite(oneIn)) return '-'
  if (oneIn >= 1_000_000) return `1/${Math.round(oneIn).toLocaleString('ko-KR')}`
  if (oneIn >= 100) return `1/${Math.round(oneIn).toLocaleString('ko-KR')}`
  return `1/${oneIn.toFixed(1)}`
}

export function formatPercent(ratio: number, digits = 1): string {
  return `${ratio.toFixed(digits)}%`
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function uniqueValid(list: number[] | undefined): number[] {
  if (!list) return []
  return [...new Set(list.filter(isLottoNumber))]
}
