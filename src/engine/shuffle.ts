import { harmonySections } from './harmony.ts'
import { renderSegments, type TrainingCue } from './harmonyAudio.ts'
import { letters, makeLesson, semitones } from './listening.ts'

// 沿用相邻两组乐句的长度和重复方式，实际音高在抽组后分配。
const phrases = makeLesson().filter(beat => beat.index === 0 && beat.repeat === 1).map(beat => beat.phrase)
const fixedPairs = phrases.flatMap((first, i) => {
  const next = phrases[i + 1]
  if (next?.length !== first.length) return []
  return [[first, next]]
})

type ShuffleSegment = { label: string; trainingCue: TrainingCue; phrases: number[][][]; noteNames?: Record<number, string> }

export function makeShuffleRound(random = Math.random, fixedFirst = random() < .5) {
  function draw<T>(pool: T[]) {
    return pool.splice(Math.floor(random() * pool.length), 1)[0]
  }

  const fixed = [...fixedPairs]
  const sections = [...harmonySections]
  const segments: ShuffleSegment[] = []
  while (sections.length) {
    const { title, examples } = draw(sections)
    const { label, beats, noteNames } = examples[Math.floor(random() * examples.length)]
    const harmony: ShuffleSegment = {
      label: title + ' · ' + label,
      trainingCue: title === '音程' ? '训练音程' : '训练和弦',
      noteNames,
      phrases: [beats],
    }
    const templates = draw(fixed)
    const pool = semitones.map((_, i) => i)
    const order = semitones.map(() => draw(pool))
    // 即使恰好抽到原来的七级上行音阶，也要打乱后播放。
    if (order.slice(0, 7).every((degree, i) => degree === i)) {
      ;[order[0], order[1]] = [order[1], order[0]]
    }
    const phrases = templates.map(phrase => phrase.map(degree => order[degree]))
    const [a, b] = phrases.map(phrase => phrase.map(degree => [60 + semitones[degree]]))
    const names = phrases.map(phrase => phrase.map(degree => letters[degree]).join(' '))
    const pair: ShuffleSegment = { label: '随机音序 · ' + names.join(' → '), trainingCue: '训练音高', phrases: [a, a, b, b] }
    if (fixedFirst) segments.push(pair, harmony)
    else segments.push(harmony, pair)
  }
  return segments
}

export function renderShuffle(piano: Float32Array, voice: Float32Array, tempo: number, fixedFirst?: boolean) {
  const segments = makeShuffleRound(Math.random, fixedFirst)
  const { wav, times } = renderSegments(segments, piano, voice, tempo, true)
  return { wav, markers: segments.map(({ label }, i) => ({ time: times[i], label })) }
}
