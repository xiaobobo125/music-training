import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { makeShuffleRound, renderShuffle } from '../src/engine/shuffle.ts'
import { harmonySections } from '../src/engine/harmony.ts'
import { noteCueRanges } from '../src/engine/noteCueRanges.ts'
import { noteLabel } from '../src/engine/intervalGenerator.ts'
import { sampleRate, semitones } from '../src/engine/listening.ts'

test('每轮交替播放两种听音，四章各抽一个完整听例，固定音序保留相邻两组各两遍', () => {
  for (const random of [() => 0, () => .3, () => .99]) {
    for (const fixedFirst of [true, false]) {
      const round = makeShuffleRound(random, fixedFirst)
      const chapters = []
      const pairs = []
      assert.equal(round.length, 8)
      for (const [i, segment] of round.entries()) {
        if ((i % 2 === 0) === fixedFirst) {
          const [a, b, c, d] = segment.phrases
          assert.deepEqual(a, b)
          assert.deepEqual(c, d)
          assert.equal(a[0][0], 60)
          assert.deepEqual(a.slice(0, -1), c.slice(0, -1))
          const last = semitones.indexOf(a.at(-1)[0] - 60)
          assert.equal(c.at(-1)[0], 60 + semitones[last + 1])
          pairs.push(segment.label)
        } else {
          const section = harmonySections.find(section => segment.label.startsWith(section.title + ' · '))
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

test('和弦分解按三度叠置读出升降音名', () => {
  const examples = harmonySections.find(section => section.title === '和弦性质').examples
  for (const [name, key, spoken] of [
    ['小三和弦 · 根音 C4', 63, 'E♭'], ['减三和弦 · 根音 F4', 71, 'C♭'],
    ['增三和弦 · 根音 C4', 68, 'G♯'], ['属七和弦 · 根音 F4', 75, 'E♭'],
  ]) {
    const fraction = (examples.findIndex(example => example.label === name) + .5) / examples.length
    const example = makeShuffleRound(() => fraction).find(segment => segment.label === '和弦性质 · ' + name)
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
