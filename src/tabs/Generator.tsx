import { useEffect, useMemo, useState } from 'react'
import { BallRow } from '../components/Ball'
import { NumberPad } from '../components/NumberPad'
import {
  LottoInputError,
  formatWon,
  generateGames,
  summarizeGame,
  type Game,
} from '../lib/lotto'
import {
  addHistory,
  clearHistory,
  loadHistory,
  loadPrefs,
  newId,
  removeHistory,
  savePrefs,
  type SavedGameSet,
} from '../lib/storage'

type PickMode = 'include' | 'exclude'

const GAME_LABELS = ['A', 'B', 'C', 'D', 'E']

function formatSavedAt(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('ko-KR', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function Generator() {
  const prefs = useMemo(() => loadPrefs(), [])
  const [include, setInclude] = useState<number[]>(
    prefs.include.filter((n) => n >= 1 && n <= 45).slice(0, 5),
  )
  const [exclude, setExclude] = useState<number[]>(
    prefs.exclude.filter((n) => n >= 1 && n <= 45),
  )
  const [mode, setMode] = useState<PickMode>('include')
  const [gameCount, setGameCount] = useState(5)
  const [games, setGames] = useState<Game[]>([])
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')
  const [history, setHistory] = useState<SavedGameSet[]>([])
  const [historyOpen, setHistoryOpen] = useState(true)

  useEffect(() => {
    setHistory(loadHistory())
  }, [])

  useEffect(() => {
    savePrefs({ include, exclude, gamesPerWeek: gameCount })
  }, [include, exclude, gameCount])

  function toggleNumber(n: number) {
    setError('')
    if (mode === 'include') {
      if (include.includes(n)) {
        setInclude(include.filter((x) => x !== n))
        return
      }
      if (include.length >= 5) {
        setError('고정수는 5개까지 고를 수 있어요. 6개를 다 정하면 번호를 고를 자리가 없어요.')
        return
      }
      setExclude(exclude.filter((x) => x !== n))
      setInclude([...include, n].sort((a, b) => a - b))
      return
    }

    if (exclude.includes(n)) {
      setExclude(exclude.filter((x) => x !== n))
      return
    }
    if (exclude.length >= 39) {
      setError('제외수는 39개까지 고를 수 있어요. 6개 번호를 채울 자리는 남겨 둬야 해요.')
      return
    }
    setInclude(include.filter((x) => x !== n))
    setExclude([...exclude, n].sort((a, b) => a - b))
  }

  function handleGenerate() {
    try {
      const next = generateGames(gameCount, { include, exclude })
      setGames(next)
      setError('')
      setCopied('')
      const entry: SavedGameSet = {
        id: newId(),
        createdAt: new Date().toISOString(),
        games: next,
        include,
        exclude,
      }
      setHistory(addHistory(entry))
    } catch (err) {
      if (err instanceof LottoInputError) {
        setError(err.message)
      } else {
        setError('번호를 만들지 못했어요. 선택한 번호를 확인해 주세요.')
      }
    }
  }

  function resetPicks() {
    setInclude([])
    setExclude([])
    setError('')
  }

  async function copyText(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      window.setTimeout(() => setCopied(''), 1500)
    } catch {
      setError('클립보드 복사가 막혀 있어요. 번호를 직접 선택해 복사해 주세요.')
    }
  }

  function allText(): string {
    return games.map((g, i) => `${GAME_LABELS[i]} ${g.join(', ')}`).join('\n')
  }

  return (
    <section className="tab-panel" aria-labelledby="tab-gen">
      <div className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">번호 만들기</h2>
            <p className="card-sub">1~5게임을 한 번에. 고정수·제외수를 정하면 그대로 지켜서 뽑아요.</p>
          </div>
          <div className="chip-count" role="group" aria-label="게임 수">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={`chip ${gameCount === n ? 'is-active' : ''}`}
                onClick={() => setGameCount(n)}
                aria-pressed={gameCount === n}
              >
                {n}게임
              </button>
            ))}
          </div>
        </div>

        <div className="mode-row">
          <div className="segmented" role="group" aria-label="번호 선택 모드">
            <button
              type="button"
              className={`seg ${mode === 'include' ? 'is-active' : ''}`}
              onClick={() => setMode('include')}
              aria-pressed={mode === 'include'}
            >
              고정수 <span className="seg-badge">{include.length}/5</span>
            </button>
            <button
              type="button"
              className={`seg ${mode === 'exclude' ? 'is-active' : ''}`}
              onClick={() => setMode('exclude')}
              aria-pressed={mode === 'exclude'}
            >
              제외수 <span className="seg-badge">{exclude.length}</span>
            </button>
          </div>
          <button type="button" className="btn-ghost" onClick={resetPicks} disabled={include.length + exclude.length === 0}>
            선택 초기화
          </button>
        </div>

        <p className="hint">
          {mode === 'include'
            ? '꼭 넣고 싶은 번호를 눌러 주세요. (최대 5개)'
            : '빼고 싶은 번호를 눌러 주세요. 이미 고른 고정수는 자동으로 풀려요.'}
        </p>

        <NumberPad include={include} exclude={exclude} mode={mode} onToggle={toggleNumber} />

        <div className="selected-summary">
          <div className="picks">
            <span className="picks-label">고정수</span>
            {include.length === 0 ? (
              <span className="picks-empty">없음</span>
            ) : (
              include.map((n) => (
                <button
                  key={n}
                  type="button"
                  className="pick-tag pick-include"
                  onClick={() => toggleNumber(n)}
                  aria-label={`${n}번 고정수 빼기`}
                >
                  {n}
                  <span aria-hidden="true">×</span>
                </button>
              ))
            )}
          </div>
          <div className="picks">
            <span className="picks-label">제외수</span>
            {exclude.length === 0 ? (
              <span className="picks-empty">없음</span>
            ) : (
              exclude.map((n) => (
                <button
                  key={n}
                  type="button"
                  className="pick-tag pick-exclude"
                  onClick={() => toggleNumber(n)}
                  aria-label={`${n}번 제외 풀기`}
                >
                  {n}
                  <span aria-hidden="true">×</span>
                </button>
              ))
            )}
          </div>
        </div>

        {error && (
          <p className="notice notice-error" role="alert">
            {error}
          </p>
        )}

        <div className="actions">
          <button type="button" className="btn-primary btn-lg" onClick={handleGenerate}>
            🎲 번호 {gameCount}게임 뽑기
          </button>
          {games.length > 0 && (
            <button type="button" className="btn-ghost" onClick={() => copyText(allText(), 'all')}>
              {copied === 'all' ? '복사했어요 ✓' : '전체 복사'}
            </button>
          )}
        </div>
        <p className="hint tiny">1게임 {formatWon(1000)} · 생성한 번호는 아래 기록에 자동 저장돼요.</p>
      </div>

      {games.length > 0 && (
        <div className="card">
          <div className="card-head">
            <h2 className="card-title">이번에 뽑은 번호</h2>
            <span className="pill">{games.length}게임 · {formatWon(games.length * 1000)}</span>
          </div>
          <ul className="game-list">
            {games.map((game, idx) => {
              const summary = summarizeGame(game)
              return (
                <li className="game-item" key={`${game.join('-')}-${idx}`}>
                  <div className="game-item-head">
                    <span className="game-label">{GAME_LABELS[idx]}</span>
                    <BallRow game={game} size="md" />
                    <button
                      type="button"
                      className="btn-copy"
                      onClick={() => copyText(game.join(', '), `g-${idx}`)}
                      aria-label={`${GAME_LABELS[idx]} 게임 번호 복사`}
                    >
                      {copied === `g-${idx}` ? '✓' : '복사'}
                    </button>
                  </div>
                  <div className="meta-row">
                    <span className="meta">합 {summary.sum}</span>
                    <span className="meta">
                      홀{summary.odd}:짝{summary.even}
                    </span>
                    <span className="meta">
                      구간 {summary.ranges.join('·')}
                    </span>
                    <span className="meta">
                      저{summary.low}:고{summary.high}
                    </span>
                    {summary.consecutive > 0 && <span className="meta">연속 {summary.consecutive}쌍</span>}
                  </div>
                </li>
              )
            })}
          </ul>
          <p className="hint tiny">
            구간은 1~10·11~20·21~30·31~40·41~45, 저·고는 1~22·23~45 기준이에요. 모든 조합은 같은 확률로
            나오니 참고용 지표로만 봐 주세요.
          </p>
        </div>
      )}

      <div className="card">
        <div className="card-head">
          <h2 className="card-title">생성 기록</h2>
          <div className="head-actions">
            <span className="pill">{history.length}개</span>
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() => setHistoryOpen((v) => !v)}
              aria-expanded={historyOpen}
            >
              {historyOpen ? '접기' : '펼치기'}
            </button>
          </div>
        </div>

        {historyOpen && (
          <>
            {history.length === 0 ? (
              <p className="empty">아직 기록이 없어요. 번호를 뽑으면 여기에 쌓여요.</p>
            ) : (
              <ul className="history-list">
                {history.map((entry) => (
                  <li className="history-item" key={entry.id}>
                    <div className="history-head">
                      <span className="history-time">{formatSavedAt(entry.createdAt)}</span>
                      <span className="history-tags">
                        {entry.include.length > 0 && <span className="mini-tag">고정 {entry.include.join(',')}</span>}
                        {entry.exclude.length > 0 && <span className="mini-tag">제외 {entry.exclude.join(',')}</span>}
                      </span>
                      <button
                        type="button"
                        className="btn-copy"
                        onClick={() => setHistory(removeHistory(entry.id))}
                        aria-label={`${formatSavedAt(entry.createdAt)} 기록 삭제`}
                      >
                        삭제
                      </button>
                    </div>
                    <div className="history-games">
                      {entry.games.map((game, idx) => (
                        <BallRow key={`${entry.id}-${idx}`} game={game} size="xs" />
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {history.length > 0 && (
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => {
                  clearHistory()
                  setHistory([])
                }}
              >
                기록 전체 삭제
              </button>
            )}
          </>
        )}
      </div>
    </section>
  )
}
