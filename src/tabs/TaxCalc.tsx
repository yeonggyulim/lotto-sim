import { useMemo, useState } from 'react'
import {
  DEFAULT_PRIZES,
  HIGH_BRACKET_START,
  LOW_RATE,
  RANK_INFO,
  TAX_FREE_LIMIT,
  calcTax,
  formatKoreanWon,
  formatOdds,
  formatPercent,
  formatWon,
} from '../lib/lotto'

const BIG_PRESETS = [
  { label: '15억', value: 1_500_000_000 },
  { label: '20억', value: 2_000_000_000 },
  { label: '30억', value: 3_000_000_000 },
  { label: '50억', value: 5_000_000_000 },
]

const SMALL_PRESETS = [
  { label: '1억', value: 100_000_000 },
  { label: '3억', value: 300_000_000 },
  { label: '5억', value: 500_000_000 },
  { label: '10억', value: 1_000_000_000 },
]

function toDigits(raw: string): string {
  return raw.replace(/[^0-9]/g, '').slice(0, 15)
}

function withComma(digits: string): string {
  if (digits === '') return ''
  return Number(digits).toLocaleString('ko-KR')
}

export function TaxCalc() {
  const [digits, setDigits] = useState('2000000000')
  const gross = Number(digits || '0')
  const tax = useMemo(() => calcTax(gross), [gross])

  const taxShare = gross > 0 ? 100 - (tax.net / gross) * 100 : 0
  const netShare = gross > 0 ? (tax.net / gross) * 100 : 0

  function setAmount(value: number) {
    setDigits(String(value))
  }

  return (
    <section className="tab-panel" aria-labelledby="tab-tax">
      <div className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">당첨금 세후 실수령액</h2>
            <p className="card-sub">200만 원 초과분부터 과세되는 우리나라 복권 세율 그대로 계산해요.</p>
          </div>
        </div>

        <label className="field">
          <span className="field-label">세전 당첨금</span>
          <div className="amount-input">
            <input
              type="text"
              inputMode="numeric"
              value={withComma(digits)}
              onChange={(e) => setDigits(toDigits(e.target.value))}
              placeholder="0"
              aria-label="세전 당첨금(원)"
            />
            <span className="unit">원</span>
          </div>
        </label>

        <div className="preset-row">
          {BIG_PRESETS.map((p) => (
            <button
              key={p.value}
              type="button"
              className={`preset ${gross === p.value ? 'is-active' : ''}`}
              onClick={() => setAmount(p.value)}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="preset-row small">
          {SMALL_PRESETS.map((p) => (
            <button
              key={p.value}
              type="button"
              className={`preset ${gross === p.value ? 'is-active' : ''}`}
              onClick={() => setAmount(p.value)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="result-hero">
          <span className="result-label">세후 실수령액</span>
          <strong className="result-amount">{formatKoreanWon(tax.net)}</strong>
          <span className="result-sub">{formatWon(tax.net)}</span>
        </div>

        <div className="ratio-bar" aria-hidden="true">
          <div className="ratio-net" style={{ width: `${netShare}%` }} />
          <div className="ratio-tax" style={{ width: `${taxShare}%` }} />
        </div>
        <div className="ratio-legend">
          <span>
            <i className="dot dot-net" /> 실수령 {formatPercent(netShare, gross > 0 ? 1 : 0)}
          </span>
          <span>
            <i className="dot dot-tax" /> 세금 {formatPercent(taxShare, gross > 0 ? 1 : 0)}
          </span>
        </div>

        <table className="data-table">
          <tbody>
            <tr>
              <th scope="row">세전 당첨금</th>
              <td className="num">{formatWon(tax.gross)}</td>
            </tr>
            <tr>
              <th scope="row">비과세</th>
              <td className="num">
                {gross === 0 ? '-' : tax.taxFree > 0 ? formatWon(tax.taxFree) : '해당 없음'}
                <span className="cell-note">{formatKoreanWon(TAX_FREE_LIMIT)} 이하 전액 비과세</span>
              </td>
            </tr>
            <tr>
              <th scope="row">22% 구간 ({formatKoreanWon(tax.lowBase)})</th>
              <td className="num">{formatWon(tax.lowTax)}</td>
            </tr>
            {tax.highBase > 0 && (
              <tr>
                <th scope="row">33% 구간 ({formatKoreanWon(tax.highBase)})</th>
                <td className="num">{formatWon(tax.highTax)}</td>
              </tr>
            )}
            <tr>
              <th scope="row">소득세</th>
              <td className="num">{formatWon(tax.incomeTax)}</td>
            </tr>
            <tr>
              <th scope="row">지방소득세</th>
              <td className="num">{formatWon(tax.localTax)}</td>
            </tr>
            <tr className="row-strong">
              <th scope="row">총 세금</th>
              <td className="num">
                {formatWon(tax.totalTax)}
                <span className="cell-note">실효세율 {formatPercent(tax.effectiveRate * 100, 1)}</span>
              </td>
            </tr>
            <tr className="row-net">
              <th scope="row">세후 실수령액</th>
              <td className="num">{formatWon(tax.net)}</td>
            </tr>
          </tbody>
        </table>

        <div className="notice notice-info">
          <p>
            <strong>계산 기준</strong> · 200만 원 이하는 비과세, 200만 원 초과~3억 원 이하는 당첨금 전액에 22%(소득세
            20%+지방소득세 2%), 3억 원 초과분은 33%(소득세 30%+지방소득세 3%)를 누진 적용했어요. 원 단위 미만은
            절사했습니다.
          </p>
          <p className="tiny muted">
            3억 원 초과 시 세금 = 3억 × 22% + (당첨금 − 3억) × 33% = {formatKoreanWon(HIGH_BRACKET_START * LOW_RATE)}{' '}
            + 초과분의 33%. 분리과세라 다른 소득과 합산되지 않고, 건강보험료에도 잡히지 않아요.
          </p>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h2 className="card-title">등수별 세후 금액</h2>
          <span className="pill">1·2등은 평균 회차 기준</span>
        </div>
        <div className="table-scroll">
          <table className="data-table rank-table">
            <thead>
              <tr>
                <th scope="col">등수</th>
                <th scope="col">확률</th>
                <th scope="col">세전</th>
                <th scope="col">세금</th>
                <th scope="col">세후</th>
              </tr>
            </thead>
            <tbody>
              {RANK_INFO.map((info) => {
                const prize = DEFAULT_PRIZES[info.rank]
                const rowTax = calcTax(prize)
                return (
                  <tr key={info.rank}>
                    <th scope="row">
                      <span className="rank-chip" style={{ color: info.color }}>
                        {info.label}
                      </span>
                      <span className="cell-note">{info.matchesLabel}</span>
                    </th>
                    <td className="num">{formatOdds(info.oneIn)}</td>
                    <td className="num">{formatKoreanWon(prize)}</td>
                    <td className="num">{rowTax.totalTax > 0 ? formatKoreanWon(rowTax.totalTax) : '비과세'}</td>
                    <td className="num strong">{formatKoreanWon(rowTax.net)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="hint tiny">
          3등 {formatKoreanWon(DEFAULT_PRIZES[3])}, 4등 {formatKoreanWon(DEFAULT_PRIZES[4])}, 5등{' '}
          {formatKoreanWon(DEFAULT_PRIZES[5])}은 고정 금액이라 세금이 붙지 않아요(200만 원 이하). 1등은 회차별
          당첨금에 따라 위 입력창에서 직접 확인해 보세요.
        </p>
      </div>
    </section>
  )
}
