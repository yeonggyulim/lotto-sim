/**
 * 로또 로직 테스트: npm test
 * 실행: node --experimental-strip-types scripts/test-logic.ts
 */
import {
  DEFAULT_PRIZES,
  RANK_INFO,
  TOTAL_COMBINATIONS,
  calcTax,
  expectedValue,
  formatKoreanWon,
  formatOdds,
  generateGame,
  generateGames,
  judge,
  simulate,
  summarizeGame,
} from '../src/lib/lotto.ts'

let passed = 0
let failed = 0

function check(name: string, condition: boolean, detail?: string): void {
  if (condition) {
    passed += 1
    console.log(`  ✓ ${name}`)
  } else {
    failed += 1
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

function eq(name: string, actual: unknown, expected: unknown): void {
  check(name, Object.is(actual, expected), `기대 ${String(expected)}, 실제 ${String(actual)}`)
}

function closeTo(name: string, actual: number, expected: number, tolerance: number): void {
  check(
    name,
    Math.abs(actual - expected) <= tolerance,
    `기대 ${expected} ±${tolerance}, 실제 ${actual}`,
  )
}

function binom(n: number, k: number): number {
  let result = 1
  for (let i = 0; i < k; i += 1) result = (result * (n - i)) / (i + 1)
  return Math.round(result)
}

/* ---------------------------------------------------------------- */
console.log('\n[1] 세금 계산 (200만원 비과세 · 22% · 3억 초과 33%)')

eq('0원 → 세금 0', calcTax(0).totalTax, 0)
eq('5,000원(5등) → 비과세', calcTax(5_000).totalTax, 0)
eq('50,000원(4등) → 비과세', calcTax(50_000).totalTax, 0)
eq('1,500,000원(3등) → 비과세', calcTax(1_500_000).totalTax, 0)
eq('2,000,000원 경계 → 비과세', calcTax(2_000_000).totalTax, 0)
eq('2,000,001원 → 440,000원', calcTax(2_000_001).totalTax, 440_000)
eq('2,000,001원 실수령', calcTax(2_000_001).net, 1_560_001)
eq('3,000,000원 → 660,000원', calcTax(3_000_000).totalTax, 660_000)
eq('5,000만원 → 1,100만원', calcTax(50_000_000).totalTax, 11_000_000)
eq('5,000만원 실수령 3,900만원', calcTax(50_000_000).net, 39_000_000)
eq('3억원 경계 → 6,600만원', calcTax(300_000_000).totalTax, 66_000_000)
eq('3억원 실수령 2억3,400만원', calcTax(300_000_000).net, 234_000_000)
eq('20억원 → 6억2,700만원', calcTax(2_000_000_000).totalTax, 627_000_000)
eq('20억원 실수령 13억7,300만원', calcTax(2_000_000_000).net, 1_373_000_000)
eq('50억원 → 16억1,700만원', calcTax(5_000_000_000).totalTax, 1_617_000_000)
eq('50억원 실수령 33억8,300만원', calcTax(5_000_000_000).net, 3_383_000_000)
eq('30억원 프리셋 세금 9억5,700만원', calcTax(3_000_000_000).totalTax, 957_000_000)

const twenty = calcTax(2_000_000_000)
eq('소득세 + 지방소득세 = 총세금 (20억)', twenty.incomeTax + twenty.localTax, twenty.totalTax)
eq('20억 22% 구간 = 3억', twenty.lowBase, 300_000_000)
eq('20억 33% 구간 = 17억', twenty.highBase, 1_700_000_000)
closeTo('20억 실효세율 31.35%', twenty.effectiveRate * 100, 31.35, 0.01)
eq('세전 = 세금 + 실수령', twenty.totalTax + twenty.net, twenty.gross)

const bigTax = calcTax(10_000_000_000)
eq('100억 소득세+지방세 합 일치', bigTax.incomeTax + bigTax.localTax, bigTax.totalTax)

/* ---------------------------------------------------------------- */
console.log('\n[2] 확률과 조합 수')

const totalByRank = RANK_INFO.reduce((sum, info) => sum + info.combinations, 0)
eq('등수별 조합 수 합(1~5등) = 194,130', totalByRank, 194_130)
eq('1등 조합 1개', RANK_INFO[0].combinations, 1)
eq('2등 조합 6개', RANK_INFO[1].combinations, 6)
eq('3등 조합 228개', RANK_INFO[2].combinations, 228)
eq('4등 조합 11,115개', RANK_INFO[3].combinations, 11_115)
eq('5등 조합 182,780개', RANK_INFO[4].combinations, 182_780)

let allCombos = 0
for (let k = 0; k <= 6; k += 1) allCombos += binom(6, k) * binom(39, 6 - k)
eq('6/45 전체 조합 = 8,145,060', allCombos, TOTAL_COMBINATIONS)
eq('전체 조합 상수', TOTAL_COMBINATIONS, 8_145_060)
eq('꽝 조합 수', TOTAL_COMBINATIONS - totalByRank, 7_950_930)
check(
  '확률 합이 1 미만이고 1/4 수준',
  RANK_INFO.reduce((s, i) => s + i.probability, 0) < 0.3,
)
eq('5등 확률 표기 1/44.6', formatOdds(RANK_INFO[4].oneIn), '1/44.6')
eq('1등 확률 표기', formatOdds(RANK_INFO[0].oneIn), '1/8,145,060')

/* ---------------------------------------------------------------- */
console.log('\n[3] 번호 생성 (고정수·제외수)')

for (let i = 0; i < 500; i += 1) {
  const game = generateGame({ include: [7, 21], exclude: [1, 2, 3] })
  const ok =
    game.length === 6 &&
    new Set(game).size === 6 &&
    game.includes(7) &&
    game.includes(21) &&
    !game.includes(1) &&
    !game.includes(2) &&
    !game.includes(3) &&
    game.every((n) => n >= 1 && n <= 45) &&
    game.every((n, idx) => idx === 0 || game[idx - 1] < n)
  if (!ok) {
    check('고정수 2개·제외수 3개 규칙 유지', false, game.join(','))
    break
  }
}
check('고정수 2개·제외수 3개 규칙 유지 (500회)', true)

const fiveFixed = generateGame({ include: [1, 2, 3, 4, 5] })
check(
  '고정수 5개면 나머지 1개만 뽑는다',
  fiveFixed.length === 6 && [1, 2, 3, 4, 5].every((n) => fiveFixed.includes(n)),
  fiveFixed.join(','),
)

let threw = false
try {
  generateGame({ include: [1, 2, 3, 4, 5, 6] })
} catch {
  threw = true
}
check('고정수 6개는 거부', threw)

threw = false
try {
  generateGame({ exclude: Array.from({ length: 41 }, (_, i) => i + 1) })
} catch {
  threw = true
}
check('제외수가 너무 많으면 거부', threw)

let gameSetsOk = true
for (let i = 0; i < 200; i += 1) {
  const games = generateGames(5, { include: [9], exclude: [44] })
  if (games.length !== 5) gameSetsOk = false
  if (new Set(games.map((g) => g.join(','))).size !== 5) gameSetsOk = false
  if (!games.every((g) => g.includes(9) && !g.includes(44))) gameSetsOk = false
}
check('5게임 생성 시 서로 다른 조합 + 규칙 유지 (200회)', gameSetsOk)
eq('게임 수 상한 5', generateGames(9).length, 5)
eq('게임 수 하한 1', generateGames(0).length, 1)

/* ---------------------------------------------------------------- */
console.log('\n[4] 등수 판정')

const winning = [1, 2, 3, 4, 5, 6]
const bonus = 7
eq('6개 일치 → 1등', judge([1, 2, 3, 4, 5, 6], winning, bonus), 1)
eq('5개+보너스 → 2등', judge([1, 2, 3, 4, 5, 7], winning, bonus), 2)
eq('5개 일치 → 3등', judge([1, 2, 3, 4, 5, 8], winning, bonus), 3)
eq('4개 일치 → 4등', judge([1, 2, 3, 4, 8, 9], winning, bonus), 4)
eq('3개 일치 → 5등', judge([1, 2, 3, 8, 9, 10], winning, bonus), 5)
eq('2개 일치 → 꽝', judge([1, 2, 8, 9, 10, 11], winning, bonus), null)
eq('4개+보너스 → 4등 (보너스는 5개일 때만)', judge([1, 2, 3, 4, 7, 9], winning, bonus), 4)

/* ---------------------------------------------------------------- */
console.log('\n[5] 번호 요약')

const summary = summarizeGame([3, 12, 23, 34, 41, 45])
eq('합계', summary.sum, 158)
eq('홀수 개수', summary.odd, 4)
eq('짝수 개수', summary.even, 2)
eq('구간 분포', summary.ranges.join(','), '1,1,1,1,2')
eq('저(1~22)', summary.low, 2)
eq('고(23~45)', summary.high, 4)

/* ---------------------------------------------------------------- */
console.log('\n[6] 시뮬레이션')

const sim = simulate({ gamesPerWeek: 5, years: 10, prizes: DEFAULT_PRIZES })
eq('총 게임 수 = 5 × 52 × 10', sim.totalGames, 2600)
eq('구매 금액 = 게임 수 × 1,000원', sim.spend, 2_600_000)
eq('주차 수', sim.weeks, 520)
check('당첨 횟수는 총 게임 수를 넘지 않는다', Object.values(sim.counts).reduce((a, b) => a + b, 0) <= sim.totalGames)
eq('세후 = 세전 − 세금', sim.netWinnings, sim.grossWinnings - sim.taxPaid)
eq('손익 = 세후 당첨금 − 구매 금액', sim.profit, sim.netWinnings - sim.spend)
check('기대 1등 횟수 = 총게임/8,145,060', Math.abs(sim.expected[1] - 2600 / TOTAL_COMBINATIONS) < 1e-9)
check(
  '기대 5등 횟수 ≈ 2600/44.6',
  Math.abs(sim.expected[5] - (2600 * 182_780) / TOTAL_COMBINATIONS) < 1e-6,
)

const simOne = simulate({ gamesPerWeek: 1, years: 1 })
eq('1년 1게임 = 52게임', simOne.totalGames, 52)
eq('1년 1게임 구매 금액 52,000원', simOne.spend, 52_000)

const bigSim = simulate({ gamesPerWeek: 5, years: 30, prizes: { ...DEFAULT_PRIZES, 1: 5_000_000_000 } })
eq('30년 5게임 = 7,800게임', bigSim.totalGames, 7_800)
check('1등 당첨금 50억 반영', bigSim.grossWinnings >= bigSim.counts[1] * 5_000_000_000)

/* 통계 검증: 30만 게임을 실제로 뽑아 등수 분포가 이론과 맞는지 확인 */
let stat5 = 0
let stat4 = 0
let statAny = 0
const trials = 300_000
for (let i = 0; i < trials; i += 1) {
  const rank = judge(generateGame(), winning, bonus)
  if (rank !== null) statAny += 1
  if (rank === 5) stat5 += 1
  if (rank === 4) stat4 += 1
}
const p5 = 182_780 / TOTAL_COMBINATIONS
const p4 = 11_115 / TOTAL_COMBINATIONS
closeTo('5등 빈도 ≈ 1/44.56 (30만 게임)', stat5 / trials, p5, p5 * 0.12)
closeTo('4등 빈도 ≈ 1/733 (30만 게임)', stat4 / trials, p4, Math.max(p4 * 0.35, 0.00005))
check('당첨(3개 이상) 비율 ≈ 2.38%', Math.abs(statAny / trials - 194_130 / TOTAL_COMBINATIONS) < 0.004)

/* ---------------------------------------------------------------- */
console.log('\n[7] 기대값 · 표시 형식')

const ev20 = expectedValue(DEFAULT_PRIZES)
closeTo('1게임 기대 당첨금 ≈ 504원 (1등 20억)', ev20.expectedPrize, 504.7, 1.5)
check('환수율 50% 내외', ev20.returnRate > 0.49 && ev20.returnRate < 0.52)
const ev50 = expectedValue({ ...DEFAULT_PRIZES, 1: 5_000_000_000 })
check('1등 50억이면 환수율이 더 높다', ev50.returnRate > ev20.returnRate)

eq('20억 표기', formatKoreanWon(2_000_000_000), '20억원')
eq('13억7,300만원 표기', formatKoreanWon(1_373_000_000), '13억 7,300만원')
eq('0원 표기', formatKoreanWon(0), '0원')
eq('5,000원 표기', formatKoreanWon(5_000), '5,000원')

/* ---------------------------------------------------------------- */
console.log(`\n결과: ${passed}개 통과, ${failed}개 실패`)
if (failed > 0) {
  process.exitCode = 1
}
