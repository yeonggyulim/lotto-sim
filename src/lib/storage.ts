/** localStorage 저장 도우미: 생성 기록과 마지막 설정 */

export interface SavedGameSet {
  id: string
  /** ISO 문자열 */
  createdAt: string
  games: number[][]
  include: number[]
  exclude: number[]
}

export interface Prefs {
  include: number[]
  exclude: number[]
  gamesPerWeek: number
}

const HISTORY_KEY = 'lotto-sim.history.v1'
const PREFS_KEY = 'lotto-sim.prefs.v1'
const MAX_HISTORY = 30

function readJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 저장 공간이 없거나 사생활 보호 모드인 경우 조용히 넘어간다.
  }
}

function isValidSet(value: unknown): value is SavedGameSet {
  if (!value || typeof value !== 'object') return false
  const v = value as SavedGameSet
  return (
    typeof v.id === 'string' &&
    typeof v.createdAt === 'string' &&
    Array.isArray(v.games) &&
    v.games.every((g) => Array.isArray(g) && g.length === 6)
  )
}

export function loadHistory(): SavedGameSet[] {
  const data = readJson<unknown>(HISTORY_KEY)
  if (!Array.isArray(data)) return []
  return data.filter(isValidSet).slice(0, MAX_HISTORY)
}

export function saveHistory(history: SavedGameSet[]): void {
  writeJson(HISTORY_KEY, history.slice(0, MAX_HISTORY))
}

export function addHistory(entry: SavedGameSet): SavedGameSet[] {
  const next = [entry, ...loadHistory().filter((item) => item.id !== entry.id)].slice(0, MAX_HISTORY)
  saveHistory(next)
  return next
}

export function removeHistory(id: string): SavedGameSet[] {
  const next = loadHistory().filter((item) => item.id !== id)
  saveHistory(next)
  return next
}

export function clearHistory(): void {
  writeJson(HISTORY_KEY, [])
}

export function loadPrefs(): Prefs {
  const data = readJson<Partial<Prefs>>(PREFS_KEY)
  const gamesPerWeek =
    data && typeof data.gamesPerWeek === 'number' && data.gamesPerWeek >= 1 && data.gamesPerWeek <= 5
      ? Math.round(data.gamesPerWeek)
      : 1
  return {
    include: Array.isArray(data?.include) ? data!.include.filter((n) => typeof n === 'number') : [],
    exclude: Array.isArray(data?.exclude) ? data!.exclude.filter((n) => typeof n === 'number') : [],
    gamesPerWeek,
  }
}

export function savePrefs(prefs: Prefs): void {
  writeJson(PREFS_KEY, prefs)
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}
