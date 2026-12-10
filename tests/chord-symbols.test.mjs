import test from 'node:test'
import assert from 'node:assert/strict'
import { makeSymbolQuestion } from '../src/engine/chordSymbols.ts'
import { compareAnswer } from '../src/engine/curriculum.ts'
import { diatonicChord, scaleModesFor, spellScale, tonalities } from '../src/engine/harmonyTheory.ts'

const cMajor = tonalities.find(key => key.tonic === 'C' && key.mode === 'major')

test('指定调内或调外的和弦，按符号拼写标准、挂留、加音、变化和省略音', () => {
  for (const [symbol, answer] of [
    ['F#m7b5', ['F♯', 'A', 'C', 'E']],
    ['Bb13(#11)', ['B♭', 'D', 'F', 'A♭', 'C', 'E', 'G']],
    ['C6/9', ['C', 'E', 'G', 'A', 'D']],
    ['Cm6/9', ['C', 'E♭', 'G', 'A', 'D']],
    ['C7(b9,#11)', ['C', 'E', 'G', 'B♭', 'D♭', 'F♯']],
    ['Cm(maj7)', ['C', 'E♭', 'G', 'B']],
    ['Dbmaj7', ['D♭', 'F', 'A♭', 'C']],
    ['Cadd11', ['C', 'E', 'G', 'F']],
    ['Cm(add11)', ['C', 'E♭', 'G', 'F']],
    ['C7sus4', ['C', 'F', 'G', 'B♭']],
    ['G7sus', ['G', 'C', 'D', 'F']],
    ['C+7', ['C', 'E', 'G♯', 'B♭']],
    ['C7sus2(add13,no5)', ['C', 'D', 'B♭', 'A']],
    ['C7omit3', ['C', 'G', 'B♭']],
    ['C7(b9,#9)', ['C', 'E', 'G', 'B♭', 'D♭', 'D♯']],
    ['B#maj7', ['B♯', 'D♯♯', 'F♯♯', 'A♯♯']],
  ]) {
    const question = makeSymbolQuestion(symbol, cMajor, 'harmonicMajor')
    assert.deepEqual(question.answer, answer, symbol)
    assert.ok(question.prompt.includes('C和声大调') && question.prompt.includes(symbol))
    assert.ok(answer.every(note => question.options.includes(note)) && question.options.length > answer.length)
    assert.ok(question.multiSelect && question.textInput && compareAnswer(question, [...answer].reverse()).correct)
    assert.equal(question.audio, undefined)
  }
})

test('斜杠低音按实际排列试听，组成音题只要求斜杠左侧和弦', () => {
  const pedal = makeSymbolQuestion('Dm7/G', cMajor)
  assert.deepEqual(pedal.answer, ['D', 'F', 'A', 'C'])
  assert.match(pedal.prompt, /只填写斜杠左侧/)
  assert.match(pedal.explanation, /G 是另加的低音/)
  assert.deepEqual(pedal.demo.map(tone => tone.key), [43, 50, 53, 57, 60])

  const inversion = makeSymbolQuestion('C6/9/G', cMajor)
  assert.deepEqual(inversion.answer, ['C', 'E', 'G', 'A', 'D'])
  assert.match(inversion.explanation, /G 在最低声部/)
  assert.deepEqual(inversion.demo.map(tone => tone.key), [43, 48, 52, 57, 62])
  const enharmonic = makeSymbolQuestion('C/B#', cMajor)
  assert.deepEqual(enharmonic.answer, ['C', 'E', 'G'])
  assert.match(enharmonic.explanation, /B♯ 与和弦音 C 等音/)
  assert.deepEqual(enharmonic.demo.map(tone => tone.key), [36, 52, 55])
})

test('各调七个音级从三到十三和弦的符号都能再次输入', () => {
  for (const key of tonalities) for (const mode of scaleModesFor(key)) {
    const scale = spellScale(key, mode)
    for (let degree = 0; degree < 7; degree++) for (let size = 3; size <= 7; size++) {
      const chord = diatonicChord(scale, degree, size)
      const question = makeSymbolQuestion(chord.label, key, mode)
      assert.deepEqual(question.answer, chord.notes.map(note => note.name), chord.label)
    }
  }
})

test('未知后缀、畸形括号与悬空斜线会被整体拒绝', () => {
  for (const symbol of ['', 'H7', 'C9m', 'C7(foo)', 'C7garbage#9', 'C7(,#9)', 'C7(b9,)', 'C7b9b9',
    'C7(no2)', 'C7/G#x', 'C7()', 'C7((b9))', 'C7(b9', 'C7b9)', 'C/E/A', 'C/']) {
    assert.throws(() => makeSymbolQuestion(symbol, cMajor), /[一-龥]/, symbol)
  }
})
