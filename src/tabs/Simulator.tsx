import { useMemo, useState } from 'react'
import {
  DEFAULT_PRIZES,
  DRAWS_PER_YEAR,
  LOTTO_PRICE,
  PRIZE_ONE_PRESETS,
  RANK_INFO,
  TOTAL_COMBINATIONS,
  expectedValue,
  formatKoreanWon,
  formatOdds,
  formatPercent,
  formatWon,
  simulate,
  type PrizeTable,
  type SimResult,
} from '../lib/lotto'

const YEAR_OPTIONS = [1, 3, 5, 10, 30]

function prizeLabel(value: number): string {
  const eok = value / 100_000_000
  return `${eok}억`
}

function weekLabel(week: number): string {
  const year = Math.floor((week - 1) / DRAWS_PER_YEAR) + 1
  const weekInYear = ((week - 1) % DRAWS_PER_YEAR) + 1
  return `${year}년차 ${weekInYear}주차`
}

export function Simulator() {
  const [gamesPerWeek, setGamesPerWeek] = useState(1)
  const [years, setYears] = useState(5)
  const [prizeOne, setPrizeOne] = useState(DEFAULT_PRIZES[1])
  const [result, setResult] = useState<SimResult | null>(null)
  const [running, setRunning] = useState(false)
  const [runCount, setRunCount] = useState(0)

  const prizes: PrizeTable = useMemo(() => ({ ...DEFAULT_PRIZES, 1: prizeOne }), [prizeOne])
  const ev = useMemo(() => expectedValue(prizes), [prizes])

  const planSpend = gamesPerWeek * DRAWS_PER_YEAR * years * LOTTO_PRICE

  function run() {
    if (running) return
    setRunning(true)
    // 버튼 상태가 먼저 그려지도록 한 프레임 뒤에 계산한다. (수천 게임도 수십 ms)
    window.setTimeout(() => {
      setResult(simulate({ gamesPerWeek, years, prizes }))
      setRunning(false)
      setRunCount((c) => c + 1)
    }, 40)
  }

  const firstPrizeYears = TOTAL_COMBINATIONS / (gamesPerWeek * DRAWS_PER_YEAR)

  return (
    <section className="tab-panel" aria-labelledby="tab-sim">
      <div className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">본전 &amp; 확률 시뮬레이터</h2>
            <p className="card-sub">실제 6/45 확률로 추첨을 돌려 내가 사는 만큼 돌아오는지 확인해요.</p>
          </div>
        </div>

        <div className="control-grid">
          <div className="control">
            <span className="field-label">매주 구매</span>
            <div className="chip-row" role="group" aria-label="매주 구매 게임 수">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`chip ${gamesPerWeek === n ? 'is-active' : ''}`}
                  onClick={() => setGamesPerWeek(n)}
                  aria-pressed={gamesPerWeek === n}
                >
                  {n}게임
                </button>
              ))}
            </div>
          </div>

          <div className="control">
            <span className="field-label">기간</span>
            <div className="chip-row" role="group" aria-label="구매 기간">
              {YEAR_OPTIONS.map((y) => (
                <button
                  key={y}
                  type="button"
                  className={`chip ${years === y ? 'is-active' : ''}`}
                  onClick={() => setYears(y)}
                  aria-pressed={years === y}
                >
                  {y}년
                </button>
              ))}
            </div>
          </div>

          <div className="control">
            <span className="field-label">1등 당첨금</span>
            <div className="chip-row" role="group" aria-label="1등 당첨금">
              {PRIZE_ONE_PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`chip ${prizeOne === p ? 'is-active' : ''}`}
                  onClick={() => setPrizeOne(p)}
                  aria-pressed={prizeOne === p}
                >
                  {prizeLabel(p)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="plan-line">
          <span>
            {years}년 동안 매주 {gamesPerWeek}게임 · 총{' '}
            <strong>
              {(gamesPerWeek * DRAWS_PER_YEAR * years).toLocaleString('ko-KR')}게임 / {formatKoreanWon(planSpend)}
            </strong>
          </span>
        </div>

        <button type="button" className="btn-primary btn-lg" onClick={run} disabled={running}>
          {running ? '추첨하는 중…' : runCount === 0 ? '🎰 시뮬레이션 시작' : '🎰 다시 돌려 보기'}
        </button>
        {runCount > 0 && (
          <p className="hint tiny">
            지금까지 {runCount}번 돌렸어요. 같은 조건이라도 매번 결과가 달라요.
          </p>
        )}
      </div>

      {result && (
        <>
          <div className="card">
            <div className="card-head">
              <h2 className="card-title">결과</h2>
              <span className="pill">
                {result.years}년 · {result.totalGames.toLocaleString('ko-KR')}게임
              </span>
            </div>

            <div className="stat-grid">
              <div className="stat">
                <span className="stat-label">총 구매 금액</span>
                <strong className="stat-value">{formatKoreanWon(result.spend)}</strong>
                <span className="stat-sub">{formatWon(result.spend)}</span>
              </div>
              <div className="stat">
                <span className="stat-label">세후 당첨금</span>
                <strong className="stat-value">{formatKoreanWon(result.netWinnings)}</strong>
                <span className="stat-sub">
                  세전 {formatKoreanWon(result.grossWinnings)} · 세금 {formatKoreanWon(result.taxPaid)}
                </span>
              </div>
              <div className={`stat ${result.profit >= 0 ? 'stat-up' : 'stat-down'}`}>
                <span className="stat-label">손익</span>
                <strong className="stat-value">
                  {result.profit >= 0 ? '+' : '−'}
                  {formatKoreanWon(Math.abs(result.profit))}
                </strong>
                <span className="stat-sub">
                  수익률 {result.roiPercent >= 0 ? '+' : ''}
                  {formatPercent(result.roiPercent, 1)} · 회수율 {formatPercent(result.payoutPercent, 1)}
                </span>
              </div>
            </div>

            <div className="hit-table-wrap">
              <table className="data-table hit-table">
                <thead>
                  <tr>
                    <th scope="col">등수</th>
                    <th scope="col">실제 당첨</th>
                    <th scope="col">이론 기대</th>
                    <th scope="col">당첨금(세전)</th>
                  </tr>
                </thead>
                <tbody>
                  {RANK_INFO.map((info) => {
                    const hits = result.counts[info.rank]
                    const exp = result.expected[info.rank]
                    return (
                      <tr key={info.rank} className={hits > 0 ? 'row-hit' : ''}>
                        <th scope="row">
                          <span className="rank-chip" style={{ color: info.color }}>
                            {info.label}
                          </span>
                          <span className="cell-note">{formatOdds(info.oneIn)}</span>
                        </th>
                        <td className="num strong">{hits.toLocaleString('ko-KR')}회</td>
                        <td className="num muted">
                          {exp >= 1 ? exp.toFixed(1) : exp.toFixed(4)}회
                        </td>
                        <td className="num">
                          {hits > 0 ? formatKoreanWon(hits * result.prizes[info.rank]) : '-'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="notice notice-info">
              {result.bestHit ? (
                <p>
                  최고 당첨은 <strong>{RANK_INFO.find((r) => r.rank === result.bestHit!.rank)?.label}</strong> ·{' '}
                  {weekLabel(result.bestHit.week)} · 내 번호 {result.bestHit.numbers.join(', ')}
                </p>
              ) : (
                <p>
                  이번엔 5등도 나오지 않았어요. 1게임당 5등 확률이 1/45라, 한 주에 한 게임씩이면 한 달에 한 번
                  나오는 정도예요.
                </p>
              )}
              <p className="tiny muted">
                1등이 한 번 나오려면 평균 {(TOTAL_COMBINATIONS / 1).toLocaleString('ko-KR')}게임이 필요해요. 지금
                조건(매주 {gamesPerWeek}게임)으로는 약 {firstPrizeYears.toFixed(0)}년이 걸리는 셈이에요.
              </p>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h2 className="card-title">확률과 기대값</h2>
              <span className="pill">참고용</span>
            </div>
            <table className="data-table">
              <tbody>
                <tr>
                  <th scope="row">1게임당 기대 당첨금</th>
                  <td className="num">
                    {formatWon(ev.expectedPrize)}
                    <span className="cell-note">1등 {formatKoreanWon(prizeOne)} 기준</span>
                  </td>
                </tr>
                <tr>
                  <th scope="row">기대 환수율</th>
                  <td className="num">{formatPercent(ev.returnRate * 100, 1)}</td>
                </tr>
                <tr>
                  <th scope="row">이번 조건의 기대 당첨금</th>
                  <td className="num">{formatKoreanWon(ev.expectedPrize * (gamesPerWeek * DRAWS_PER_YEAR * years))}</td>
                </tr>
                <tr>
                  <th scope="row">이번 조건의 기대 손익</th>
                  <td className="num">
                    {formatKoreanWon(
                      ev.expectedPrize * (gamesPerWeek * DRAWS_PER_YEAR * years) -
                        gamesPerWeek * DRAWS_PER_YEAR * years * LOTTO_PRICE,
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="hint tiny">
              로또는 구조적으로 1게임 {formatWon(LOTTO_PRICE)} 중 평균 {formatWon(ev.expectedPrize)} 정도가
              돌아오는 상품이에요. 1등 당첨금이 커지면 환수율도 조금 올라가지만 100%를 넘지는 않아요. 운을
              즐기는 비용으로 보고, 생활비는 빼고 사는 게 좋아요.
            </p>
          </div>
        </>
      )}

      {!result && (
        <div className="card empty-card">
          <p className="empty">
            조건을 고르고 <strong>시뮬레이션 시작</strong>을 누르면, 실제 추첨처럼 번호를 뽑아 몇 등에 몇 번
            당첨됐는지 보여 드려요.
          </p>
          <p className="hint tiny">
            매주 {gamesPerWeek}게임 · {years}년이면{' '}
            {(gamesPerWeek * DRAWS_PER_YEAR * years).toLocaleString('ko-KR')}게임을 한 번에 추첨해요. 1등 확률은
            1/8,145,060이라 대부분의 결과가 ‘꽝’인 게 정상이에요.
          </p>
        </div>
      )}
    </section>
  )
}
