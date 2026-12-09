import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createShuffleState, makeShuffleRound, renderShuffle } from '../src/engine/shuffle.ts'
import { harmonySections } from '../src/engine/harmony.ts'
import { noteCueRanges } from '../src/engine/noteCueRanges.ts'
import { noteLabel } from '../src/engine/intervalGenerator.ts'
import { letters, sampleRate, semitones } from '../src/engine/listening.ts'

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

test('每轮交替播放随机音序和四章听例，每组两遍，显示音名与琴键一致', () => {
  for (const random of [() => 0, () => .3, () => .99]) {
    for (const fixedFirst of [true, false]) {
      const round = makeShuffleRound(random, fixedFirst)
      const chapters = []
      const pairs = []
      assert.equal(round.length, 8)
      for (const [i, segment] of round.entries()) {
        if ((i % 2 === 0) === fixedFirst) {
          const [a, b, c, d] = segment.phrases
          assert.equal(segment.trainingCue, '训练音高')
          assert.deepEqual(a, b)
          assert.deepEqual(c, d)
          assert.deepEqual(a.slice(0, -1), c.slice(0, -1))
          assert.notDeepEqual(a.at(-1), c.at(-1))
          const names = [a, c].map(phrase => phrase.map(([key]) => {
            const degree = semitones.indexOf(key - 60)
            assert.ok(degree >= 0)
            return letters[degree]
          }).join(' '))
          assert.equal(segment.label, '随机音序 · ' + names.join(' → '))
          pairs.push(segment.label)
        } else {
          const section = harmonySections.find(section => segment.label.startsWith(section.title + ' · '))
          assert.equal(segment.trainingCue, section.title === '音程' ? '训练音程' : '训练和弦')
          const original = section.examples.find(example => segment.label === section.title + ' · ' + example.label)
          assert.deepEqual(segment.phrases, [original.beats])
          chapters.push(section.title)
        }
      }
      assert.equal(new Set(pairs).size, 4)
      assert.deepEqual(chapters.sort(), harmonySections.map(section => section.title).sort())
    }
  }
  assert.notDeepEqual(makeShuffleRound(() => .2, true), makeShuffleRound(() => .8, true))
})

test('各章跨轮覆盖所有听辨目标，同一目标轮换具体听例，轮换交界处避开重复', () => {
  function assertRotation(actual, expected) {
    assert.ok(actual.length >= 2 * expected.size)
    for (let start = 0; start + expected.size <= actual.length; start += expected.size) {
      assert.deepEqual(new Set(actual.slice(start, start + expected.size)), expected)
      if (start > 0) assert.notEqual(actual[start], actual[start - 1])
    }
  }
  const state = createShuffleState()
  const random = seededRandom(41)
  const count = Math.max(...harmonySections.map(section => section.examples.length)) * 2
  const rounds = Array.from({ length: count }, () => makeShuffleRound(random, true, state))
  for (const { title, examples } of harmonySections) {
    const prefix = title + ' · '
    const played = rounds.map(round => round.find(segment => segment.label.startsWith(prefix)).label.slice(prefix.length))
    const targetOf = label => label.split(' · ')[0]
    const targets = new Set(examples.map(example => targetOf(example.label)))
    assertRotation(played.map(targetOf), targets)
    for (const target of targets) {
      const variants = examples.map(example => example.label).filter(label => targetOf(label) === target)
      assertRotation(played.filter(label => targetOf(label) === target), new Set(variants))
    }
  }
})

test('同一组长乐句能抽到不同音序，即使抽中原排列也会打乱', () => {
  const firstPhrase = value => {
    // 固定章节、听辨目标、具体听例和长乐句模板，只改变音高排列。
    let draws = 0
    const random = () => ++draws <= 4 ? .99 : value
    return makeShuffleRound(random, true)[0].phrases[0].slice(0, 8).flat()
  }
  const scale = semitones.map(n => 60 + n)
  const orders = [0, .5, .99].map(firstPhrase)
  for (const order of orders) {
    assert.deepEqual([...order].sort((a, b) => a - b), scale)
    assert.notDeepEqual(order.slice(0, 7), scale.slice(0, 7))
  }
  assert.equal(new Set(orders.map(order => order.join(','))).size, orders.length)
})

test('和弦分解按三度叠置读出升降音名', () => {
  const state = createShuffleState()
  const examples = harmonySections.find(section => section.title === '和弦性质').examples
  const chords = Array.from({ length: examples.length }, () =>
    makeShuffleRound(() => .4, true, state).find(segment => segment.label.startsWith('和弦性质 · ')))
  for (const [name, key, spoken] of [
    ['小三和弦 · 根音 C4', 63, 'E♭'], ['减三和弦 · 根音 F4', 71, 'C♭'],
    ['增三和弦 · 根音 C4', 68, 'G♯'], ['属七和弦 · 根音 F4', 75, 'E♭'],
  ]) {
    const example = chords.find(segment => segment.label === '和弦性质 · ' + name)
    assert.ok(example, name)
    assert.equal(example.noteNames?.[key] ?? noteLabel(key).replace(/\d+$/, ''), spoken)
  }
})

test('单音依次弹奏、报字母、复弹，和弦按谱齐奏且切段时间与整轨一致', t => {
  const random = () => .64
  t.mock.method(Math, 'random', random)
  const round = makeShuffleRound(random, false)
  const piano = new Float32Array(37 * sampleRate / 2)
  for (let i = 0; i < 37; i++) piano.fill((i + 1) / 70, i * sampleRate / 2, (i + 1) * sampleRate / 2)
  const recording = readFileSync(new URL('../src/engine/note-cues.wav', import.meta.url))
  const start = recording.indexOf('data') + 8
  assert.equal(recording.readUInt32LE(24), sampleRate)
  const raw = new Int16Array(recording.buffer, recording.byteOffset + start, (recording.length - start) / 2)
  const voice = Float32Array.from(raw, value => value / 32768)
  for (const [name, [from, to]] of Object.entries(noteCueRanges)) {
    assert.ok(to > from && to <= raw.length && raw.subarray(from, to).some(x => Math.abs(x) > 100), name)
  }
  const tempo = 140
  const { wav, markers } = renderShuffle(piano, voice, tempo, false)
  const pcm = new Int16Array(wav, 44)
  let beat = 0
  const frames = sampleRate * 60 / tempo
  for (const [i, segment] of round.entries()) {
    assert.deepEqual(markers[i], { time: beat * 60 / tempo, label: segment.label })
    const [trainingFrom, trainingTo] = noteCueRanges[segment.trainingCue]
    const trainingOffset = Math.round(beat * frames)
    for (let k = trainingFrom; k < trainingTo; k += 97) {
      assert.equal(pcm[trainingOffset + k - trainingFrom], Math.round(voice[k] * 32767) || 0, segment.trainingCue)
    }
    beat += Math.ceil((trainingTo - trainingFrom + sampleRate * .10) / frames)
    for (const phrase of segment.phrases) {
      for (const [j, notes] of phrase.entries()) {
        const note = notes.reduce((sum, key) => sum + (key - 47) / 70, 0) / notes.length
        const click = .09 * Math.sin(2 * Math.PI * (j === 0 ? 1600 : 1200) / sampleRate) * Math.exp(-210 / sampleRate)
        assert.ok(Math.abs(pcm[Math.round(beat * frames) + 1] - 32767 * (note * .85 + click)) < 1)
        beat++
        if (notes.length === 1) {
          const key = notes[0]
          const name = segment.noteNames?.[key] ?? noteLabel(key).replace(/\d+$/, '')
          const [from, to] = noteCueRanges[name]
          const offset = Math.round(beat * frames)
          for (let k = from; k < to; k += 97) {
            assert.equal(pcm[offset + k - from], Math.round(32767 * voice[k]) || 0, name)
          }
          beat += Math.ceil((to - from + sampleRate * .10) / frames)
          assert.ok(Math.abs(pcm[Math.round(beat * frames) + 1000] - 32767 * note * .85) < 1, name)
          beat++
        }
      }
    }
  }
  assert.equal(pcm.length, Math.round(beat * frames))
})
