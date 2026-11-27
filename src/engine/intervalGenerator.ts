export const names = ['', '小二度', '大二度', '小三度', '大三度', '纯四度', '增四度/减五度', '纯五度', '小六度', '大六度', '小七度', '大七度', '纯八度']
export const intervals = names.slice(1).map((_, i) => i + 1)
export const pitchNames = ['C', 'C♯ / D♭', 'D', 'D♯ / E♭', 'E', 'F', 'F♯ / G♭', 'G', 'G♯ / A♭', 'A', 'A♯ / B♭', 'B']
export const pitches = pitchNames.map((_, i) => i)
const naturalPitches = [0, 2, 4, 5, 7, 9, 11]
export const groups = {
  interval: { name: '音程听辨', modes: ['basic', 'full', 'weak'], labels: names, options: intervals },
  pitch: { name: '单音辨认', modes: ['natural', 'chromatic'], labels: pitchNames, options: pitches },
} as const
export type Group = keyof typeof groups
export const modes = {
  basic: { name: '基础模式', description: '从六种常见音程开始', size: 10, options: [2, 3, 4, 5, 7, 12] },
  full: { name: '完整模式', description: '覆盖全部十二种上行音程', size: 20, options: intervals },
  weak: { name: '弱项模式', description: '多练习容易听错的音程', size: 20, options: intervals },
  natural: { name: '基础模式', description: '辨认 C 到 B 七个自然音', size: 10, options: naturalPitches },
  chromatic: { name: '困难模式', description: '辨认全部十二个音，含升降音', size: 20, options: pitches },
}
export type Mode = keyof typeof modes
export type Counts = { total: number; correct: number }
export type Sound = (first: number, second: number) => Promise<void>
export type Verdict = ({ interval: number } | { pitch: number }) & { correct: boolean }

export function groupOf(mode: Mode): Group {
  return mode === 'natural' || mode === 'chromatic' ? 'pitch' : 'interval'
}

export function answerKey(result: Verdict) {
  return 'pitch' in result ? result.pitch : result.interval
}

export function noteLabel(midi: number) {
  return pitchNames[midi % 12].split(' / ')[0] + (Math.floor(midi / 12) - 1)
}

export function intervalEndLabel(root: number, semitones: number) {
  const target = root + semitones
  if (semitones === 6) return noteLabel(target)
  // 音程决定字母跨度，例如 C 上方的小三度写作 E♭。
  const letters = 'CDEFGAB'
  const steps = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7]
  const letter = letters.indexOf(noteLabel(root)[0]) + steps[semitones]
  const octave = Math.floor(root / 12) - 1 + Math.floor(letter / 7)
  const natural = (octave + 1) * 12 + naturalPitches[letter % 7]
  const alter = target - natural
  return letters[letter % 7] + (alter < 0 ? '♭' : '♯').repeat(Math.abs(alter)) + octave
}

const index = (length: number) => Math.floor(Math.random() * length)

export function createRound(mode: Mode, counts: Counts[], previous = -1) {
  const { options, size } = modes[mode]
  const isPitch = groupOf(mode) === 'pitch'
  let bag: number[] = []
  let answer = previous
  let root = 0
  let graded = true
  let number = 0

  function next() {
    if (!graded || number >= size) return false
    if (mode === 'weak' && counts.some(c => c.total > 0)) {
      const candidates = options.filter(n => n !== answer)
      const weights = candidates.map(n => {
        const { total, correct } = counts[n]
        return 1 + 5 * (total - correct + 1) / (total + 2)
      })
      let draw = Math.random() * weights.reduce((a, b) => a + b, 0)
      answer = candidates[candidates.findIndex((_, i) => (draw -= weights[i]) < 0)] ?? candidates[candidates.length - 1]
    } else {
      if (!bag.length) bag = [...options]
      const candidates = bag.length > 1 ? bag.filter(n => n !== answer) : bag
      answer = candidates[index(candidates.length)]
      bag.splice(bag.indexOf(answer), 1)
    }
    root = isPitch ? 60 : 48 + index(25)
    number++
    graded = false
    return true
  }

  next()
  return {
    next,
    get reference() { return root },
    play(sound: Sound) { return sound(root, root + answer) },
    grade(choice: number): Verdict | null {
      if (graded || !options.includes(choice)) return null
      graded = true
      const correct = choice === answer
      return isPitch ? { pitch: answer, correct } : { interval: answer, correct }
    },
  }
}
