import test from 'node:test'
import assert from 'node:assert/strict'
import { answerAudio, compareAnswer, levels, makeQuestion, noteNumber, topics } from '../src/engine/curriculum.ts'
import { recordPractice, readPractice } from '../src/services/courseRecords.ts'

test('每种练习与难度均生成可提交的答案、有效的谱音与试听事件', () => {
  for (const topic of Object.keys(topics)) {
    for (let level = 0; level < (levels[topic]?.length ?? 1); level++) {
      for (let i = 0; i < 120; i++) {
        const q = makeQuestion(topic, level)
        assert.equal(new Set(q.options).size, q.options.length, topic)
        if (!q.selfCheck) {
          assert.ok(q.answer.length > 0)
          assert.ok(q.answer.every(s => q.options.includes(s)), topic + ' ' + q.answer)
          assert.ok(compareAnswer(q, q.answer, q.rhythm, q.tempo).correct)
        }
        for (const s of q.staff?.notes ?? []) assert.ok(Number.isFinite(noteNumber(s)))
        for (const n of [q.audio, q.demo, q.reference, ...(q.comparisons ?? []).map(c => c.audio)].flatMap(a => a ?? [])) {
          assert.ok(Number.isInteger(n.key) && n.key > 0 && n.key < 128)
          assert.ok(Number.isFinite(n.at) && n.at >= 0)
        }
      }
    }
  }
})

test('听写逐音比对并区分错位、漏音、时值和速度', () => {
  const q = makeQuestion('melody')
  assert.equal(q.answer.length, 3)
  const changed = [...q.answer]
  changed[1] = changed[1] === '7' ? '1' : '7'
  assert.deepEqual(compareAnswer(q, changed).differences, [1])
  assert.deepEqual(compareAnswer(q, q.answer.slice(0, 2)).differences, [2])
  assert.deepEqual(answerAudio(q, q.answer, []), q.audio)
  const free = makeQuestion('transcription')
  assert.equal(free.rhythm.reduce((a, b) => a + b), 6)
  assert.equal(compareAnswer(free, free.answer, free.rhythm, free.tempo + 20).correct, false)
  const beats = [...free.rhythm]
  beats[0] += .5
  assert.deepEqual(compareAnswer(free, free.answer, beats, free.tempo).differences, [0])
  assert.deepEqual(answerAudio(free, free.answer, free.rhythm), free.audio)
})

test('等音的书写按题意判分，盲听示范不会先报答案', () => {
  const q = {answer: ['E♭']}
  assert.equal(noteNumber('D♯4'), noteNumber('E♭4'))
  assert.equal(compareAnswer(q, ['D♯']).correct, false)
  for (const topic of ['simultaneous', 'quality', 'inversion']) {
    const blind = makeQuestion(topic)
    assert.ok(!blind.prompt.includes(blind.answer[0]))
    assert.ok(blind.audio.every(n => n.at === 0))
  }
})

test('配和声比较保留同一旋律，开放选择单独记录', () => {
  const q = makeQuestion('arranging')
  assert.ok(q.selfCheck)
  const voices = q.comparisons.filter(c => c.description)
  const melody = c => [c.audio[3].key, c.audio[7].key]
  assert.deepEqual(melody(voices[0]), melody(voices[1]))
  assert.notEqual(voices[0].audio[4].key, voices[1].audio[4].key)
  const stored = {}
  Object.defineProperty(stored, 'setItem', {value(k,v) { this[k] = v }})
  Object.defineProperty(stored, 'getItem', {value(k) { return this[k] }})
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {value: stored, configurable:true})
  try {
    recordPractice({ topic:'arranging', kind:'配和声比较' })
    recordPractice({ topic:'melody', kind:'听辨', correct:false })
    assert.equal(readPractice().length, 2)
    assert.deepEqual(readPractice().find(r => r.topic === 'arranging'), {topic:'arranging', kind:'配和声比较'})
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  }
})
