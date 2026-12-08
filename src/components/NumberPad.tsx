interface NumberPadProps {
  include: number[]
  exclude: number[]
  mode: 'include' | 'exclude'
  onToggle: (n: number) => void
}

/**
 * 1~45 번호판. 지금 고른 모드(고정수/제외수)에 따라 누른 번호가 배치된다.
 * 한 번호는 고정수와 제외수에 동시에 들어갈 수 없다.
 */
export function NumberPad({ include, exclude, mode, onToggle }: NumberPadProps) {
  const numbers = Array.from({ length: 45 }, (_, i) => i + 1)

  return (
    <div className={`number-pad mode-${mode}`} role="group" aria-label="번호판 1부터 45">
      {numbers.map((n) => {
        const isInclude = include.includes(n)
        const isExclude = exclude.includes(n)
        const state = isInclude ? 'include' : isExclude ? 'exclude' : 'idle'
        return (
          <button
            key={n}
            type="button"
            className={`pad-cell state-${state}`}
            onClick={() => onToggle(n)}
            aria-pressed={state !== 'idle'}
            aria-label={`${n}번 ${state === 'include' ? '(고정수)' : state === 'exclude' ? '(제외수)' : ''}`}
          >
            {n}
            {isInclude && <span className="pad-mark">고정</span>}
            {isExclude && <span className="pad-mark">제외</span>}
          </button>
        )
      })}
    </div>
  )
}
