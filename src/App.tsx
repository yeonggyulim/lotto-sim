import { useEffect, useState } from 'react'
import { Generator } from './tabs/Generator'
import { TaxCalc } from './tabs/TaxCalc'
import { Simulator } from './tabs/Simulator'

type TabKey = 'gen' | 'tax' | 'sim'

const TABS: { key: TabKey; label: string; short: string; icon: string }[] = [
  { key: 'gen', label: '번호 생성기', short: '번호', icon: '🎲' },
  { key: 'tax', label: '세후 실수령액', short: '세후', icon: '🧾' },
  { key: 'sim', label: '본전 시뮬레이터', short: '시뮬', icon: '🎰' },
]

function tabFromHash(): TabKey {
  const hash = window.location.hash.replace('#', '')
  if (hash === 'tax' || hash === 'sim' || hash === 'gen') return hash
  return 'gen'
}

export function App() {
  const [tab, setTab] = useState<TabKey>(() => tabFromHash())

  useEffect(() => {
    function onHashChange() {
      setTab(tabFromHash())
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  function selectTab(key: TabKey) {
    setTab(key)
    window.history.replaceState(null, '', `#${key}`)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="app">
      <div className="app-glow" aria-hidden="true" />

      <header className="app-header">
        <div className="brand">
          <span className="brand-emoji" aria-hidden="true">
            🎱
          </span>
          <div className="brand-text">
            <h1>로또 시뮬레이터</h1>
            <p>번호 생성 · 세후 실수령액 · 본전 확률</p>
          </div>
        </div>

        <nav className="tabbar" role="tablist" aria-label="메뉴">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              id={`tab-${item.key}`}
              aria-selected={tab === item.key}
              aria-controls={`panel-${item.key}`}
              className={`tab-btn ${tab === item.key ? 'is-active' : ''}`}
              onClick={() => selectTab(item.key)}
            >
              <span className="tab-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span className="tab-label-full">{item.label}</span>
              <span className="tab-label-short">{item.short}</span>
            </button>
          ))}
        </nav>
      </header>

      <main className="app-main">
        {tab === 'gen' && <Generator />}
        {tab === 'tax' && <TaxCalc />}
        {tab === 'sim' && <Simulator />}
      </main>

      <footer className="app-footer">
        <p>
          <strong>로또 시뮬레이터</strong> · 재미와 계산 연습을 위한 도구예요. 당첨을 보장하지 않으며, 실제 구매는
          만 19세 이상만 가능해요.
        </p>
        <p className="tiny muted">
          세율은 2023년 1월 1일 이후 당첨분 기준(200만 원 이하 비과세 · 22% · 3억 초과분 33%)이고, 1·2등 당첨금은
          회차마다 달라 입력한 값을 기준으로 계산해요. 번호 기록은 이 브라우저에만 저장되고 어디로도 전송되지 않아요.
        </p>
      </footer>
    </div>
  )
}
