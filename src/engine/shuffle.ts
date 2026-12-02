import { harmonySections } from './harmony.ts'
import { renderSegments } from './harmonyAudio.ts'
import { letters, makeLesson, semitones } from './listening.ts'

// 从原乐谱抽相邻的两组，每组两遍，共用同一段前缀。
const phrases = makeLesson().filter(beat => beat.index === 0 && beat.repeat === 1).map(beat => beat.phrase)
const fixedPairs = phrases.flatMap((first, i) => {
  const next = phrases[i + 1]
  if (next?.length !== first.length) return []
  const notes = [first, next].map(phrase => phrase.map(degree => [60 + semitones[degree]]))
  const phraseNames = [first, next].map(phrase => phrase.map(degree => letters[degree]).join(' '))
  return [{ label: '固定音序 · ' + phraseNames.join(' → '), phrases: [notes[0], notes[0], notes[1], notes[1]] }]
})

export function makeShuffleRound(random = Math.random, fixedFirst = random() < .5) {
  function draw<T>(pool: T[]) {
    return pool.splice(Math.floor(random() * pool.length), 1)[0]
  }

  const fixed = [...fixedPairs]
  const sections = [...harmonySections]
  const segments = []
  while (sections.length) {
    const { title, examples } = draw(sections)
    const { label, beats } = examples[Math.floor(random() * examples.length)]
    const harmony = { label: title + ' · ' + label, cue: label.split(' · ')[0], phrases: [beats] }
    const pair = draw(fixed)
    if (fixedFirst) segments.push(pair, harmony)
    else segments.push(harmony, pair)
  }
  return segments
}

export function renderShuffle(piano: Float32Array, voice: Float32Array, tempo: number, fixedFirst?: boolean) {
  const segments = makeShuffleRound(Math.random, fixedFirst)
  const { wav, times } = renderSegments(segments, piano, voice, tempo)
  return { wav, markers: segments.map(({ label }, i) => ({ time: times[i], label })) }
}
