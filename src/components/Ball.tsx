import { ballColor } from '../lib/lotto'

type BallSize = 'xs' | 'sm' | 'md' | 'lg'

interface BallProps {
  number: number
  size?: BallSize
  /** 보너스 번호처럼 별도 표시할 때 */
  bonus?: boolean
}

const COLOR_NAME: Record<string, string> = {
  yellow: '노랑',
  blue: '파랑',
  red: '빨강',
  gray: '검정',
  green: '초록',
}

export function Ball({ number, size = 'md', bonus = false }: BallProps) {
  const color = ballColor(number)
  return (
    <span
      className={`ball ball-${color} ball-${size}${bonus ? ' ball-bonus' : ''}`}
      aria-label={`${number}번 (${COLOR_NAME[color]} 구간)`}
    >
      {number}
    </span>
  )
}

interface BallRowProps {
  game: number[]
  size?: BallSize
  /** 보너스 번호를 뒤에 '+'와 함께 붙여 보여 줄 때 */
  bonus?: number
}

export function BallRow({ game, size = 'md', bonus }: BallRowProps) {
  return (
    <div className="ball-row">
      {game.map((n) => (
        <Ball key={n} number={n} size={size} />
      ))}
      {bonus !== undefined && <span className="ball-plus">+</span>}
      {bonus !== undefined && <Ball number={bonus} size={size} bonus />}
    </div>
  )
}
