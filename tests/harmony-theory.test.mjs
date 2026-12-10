import test from 'node:test'
import assert from 'node:assert/strict'
import { compareAnswer, makeQuestion, parseNoteAnswer } from '../src/engine/curriculum.ts'
import {
  chordQualities, diatonicChord, intervalDefinitions, intervalEarOptions, pitchClass, scaleModesFor, spellChord, spellInterval, spellScale, tonalities,
} from '../src/engine/harmonyTheory.ts'

const letters = 'CDEFGAB'
const getKey = (tonic, mode) => tonalities.find(key => key.tonic === tonic && key.mode === mode)
const namesOf = notes => notes.map(note => note.name)

function letterOf(note) {
  return note.name[0]
}

test('15 种大调与 15 种小调均按调号拼写自然、和声与旋律音阶', () => {
  assert.equal(tonalities.filter(key => key.mode === 'major').length, 15)
  assert.equal(tonalities.filter(key => key.mode === 'minor').length, 15)
  assert.equal(new Set(tonalities.map(key => key.mode + key.tonic)).size, 30)
  for (const key of tonalities) {
    assert.ok(Math.abs(key.signature) <= 7)
    const variants = key.mode === 'major' ? ['major', 'harmonicMajor', 'melodicMajor'] : ['naturalMinor', 'harmonicMinor', 'melodicMinor']
    assert.deepEqual(scaleModesFor(key), variants)
    for (const variant of variants) {
      const scale = spellScale(key, variant)
      const steps = {
        major: [0, 2, 4, 5, 7, 9, 11], harmonicMajor: [0, 2, 4, 5, 7, 8, 11], melodicMajor: [0, 2, 4, 5, 7, 8, 10],
        naturalMinor: [0, 2, 3, 5, 7, 8, 10],
        harmonicMinor: [0, 2, 3, 5, 7, 8, 11], melodicMinor: [0, 2, 3, 5, 7, 9, 11],
      }[variant]
      assert.equal(scale.length, 7)
      assert.equal(scale[0].name, key.tonic)
      for (let degree = 0; degree < 7; degree++) {
        assert.equal(letterOf(scale[degree]), letters[(letters.indexOf(key.tonic[0]) + degree) % 7])
        assert.equal(scale[degree].midi - scale[0].midi, steps[degree])
        assert.equal(((pitchClass(scale[degree].name) - pitchClass(key.tonic) + 12) % 12), steps[degree] % 12)
      }
    }
  }
})

test('常见三和弦、七和弦、挂留、加音、扩展与变化和弦拼写符合公式', () => {
  assert.ok(chordQualities.length >= 30)
  assert.equal(new Set(chordQualities.map(chord => chord.symbol)).size, chordQualities.length)
  for (const key of tonalities) {
    for (const mode of scaleModesFor(key)) {
      for (const root of spellScale(key, mode)) {
        for (const quality of chordQualities) {
          const chord = spellChord(root, quality)
          assert.equal(chord.length, quality.tones.length)
          for (const [index, tone] of quality.tones.entries()) {
            assert.equal(chord[index].midi - root.midi, tone.semitones, key.tonic + root.name + quality.symbol)
            assert.equal(pitchClass(chord[index].name), (pitchClass(root.name) + tone.semitones) % 12)
            assert.equal(letterOf(chord[index]), letters[(letters.indexOf(root.name[0]) + tone.degree - 1) % 7])
          }
        }
      }
    }
  }
})

test('音程覆盖同度至双八度的常见增减、大、小、纯音程', () => {
  assert.equal(new Set(intervalDefinitions.map(interval => interval.name)).size, intervalDefinitions.length)
  assert.deepEqual([...new Set(intervalDefinitions.map(interval => interval.degree))], Array.from({ length: 15 }, (_, i) => i + 1))
  assert.deepEqual(intervalEarOptions().map(interval => interval.semitones), Array.from({ length: 25 }, (_, i) => i))
  assert.equal(new Set(intervalEarOptions().map(interval => interval.earName)).size, 25)
  for (const key of tonalities) {
    const root = spellScale(key)[3]
    for (const interval of intervalDefinitions) {
      for (const direction of [-1, 1]) {
        const end = spellInterval(root, interval, direction)
        assert.equal(end.midi, root.midi + interval.semitones * direction)
        const absoluteLetter = root.octave * 7 + letters.indexOf(root.name[0]) + direction * (interval.degree - 1)
        assert.equal(letterOf(end), letters[absoluteLetter % 7])
        assert.equal(end.octave, Math.floor(absoluteLetter / 7))
        assert.equal(pitchClass(end.name), end.midi % 12)
      }
    }
  }
})

test('和弦构成题与反推题覆盖三类和弦，答案、选项及示范彼此一致', () => {
  for (const level of [0, 1, 2]) {
    for (let index = 0; index < 300; index++) {
      const build = makeQuestion('chordConstruction', level)
      assert.ok(build.multiSelect && build.textInput)
      assert.ok(build.answer.length >= 2)
      assert.ok(build.answer.every(note => build.options.includes(note)))
      assert.ok(compareAnswer(build, build.answer).correct)
      assert.ok(compareAnswer(build, [...build.answer].reverse()).correct)
      assert.equal(build.demo.length, build.answer.length)
      assert.ok(build.demo.every(tone => tone.at === 0 && tone.key > 0 && tone.key < 128))

      const identify = makeQuestion('chordRecognition', level)
      assert.ok(identify.options.includes(identify.answer[0]))
      assert.ok(compareAnswer(identify, identify.answer).correct)
      assert.equal(identify.demo.length > 0, true)
      assert.ok(identify.demo.every(tone => tone.at === 0 && tone.key > 0 && tone.key < 128))
    }
  }
})

test('音程练习包含旋律、和声、谱面辨认及构写四种方向', () => {
  for (let level = 0; level < 4; level++) {
    for (let index = 0; index < 200; index++) {
      const question = makeQuestion('intervalRelations', level)
      assert.ok(question.options.includes(question.answer[0]))
      assert.ok(compareAnswer(question, question.answer).correct)
      assert.ok(question.demo?.length)
      if (level < 2) {
        assert.equal(question.audio.length, level === 1 && question.answer[0] === '纯一度' ? 1 : 2)
        assert.equal(Math.abs(question.demo[0].key - question.demo[1].key),
          intervalEarOptions().find(item => item.earName === question.answer[0]).semitones)
      }
      else assert.equal(question.audio, undefined)
      if (level === 3) assert.match(question.answer[0], /^[A-G][♯♭]*\d$/)
      for (const tone of question.audio ?? question.demo) assert.ok(tone.key > 0 && tone.key < 128)
    }
  }
})

test('多选答案不看顺序，音名输入接受常见升降号写法并保留拼写差异', () => {
  const question = makeQuestion('chordConstruction', 0)
  assert.deepEqual(parseNoteAnswer('C, eb G4 B♭ Abb B## f𝄪 e𝄫 Dx'), ['C', 'E♭', 'G', 'B♭', 'A♭♭', 'B♯♯', 'F♯♯', 'E♭♭', 'D♯♯'])
  assert.ok(compareAnswer(question, [...question.answer].reverse()).correct)
  assert.equal(compareAnswer(question, [...question.answer, question.answer[0]]).correct, false)
  assert.equal(compareAnswer({ answer: ['E♭'], multiSelect: true }, ['D♯']).correct, false)
})

test('斜杠题按符号计入实际低音，转位去重，分解及判分与发声音高一致', t => {
  let state = 123
  t.mock.method(Math, 'random', () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 2 ** 32
  })
  const cases = new Set()
  const settings = { key: getKey('C','major'), mode:'major', degree:0 }
  for (let i = 0; i < 100; i++) {
    const q = makeQuestion('chordConstruction', 3, settings)
    const [, bass] = /C(?:maj7)?\/([A-G])/.exec(q.prompt)
    const upper = q.prompt.includes('Cmaj7/') ? ['C','E','G','B'] : ['C','E','G']
    const names = [...new Set([bass,...upper])]
    assert.deepEqual(q.answer, names)
    assert.ok(q.demo.every(t => t.at === 0))
    assert.equal(q.demo[0].key % 12, pitchClass(bass))
    assert.ok(q.demo.slice(1).every(t => t.key > q.demo[0].key))
    cases.add(upper.includes(bass) ? '转位' : '额外低音')
    const reverse = makeQuestion('chordRecognition', 3, settings)
    assert.ok(reverse.options.includes(reverse.answer[0]))
    assert.ok(reverse.prompt.includes('低音为 ' + reverse.answer[0].split('/')[1]))
  }
  assert.equal(cases.size, 2)
})

test('调号、重升重降、变化属和弦和复音程的固定谱例', () => {
  assert.deepEqual(namesOf(spellScale(getKey('C♭', 'major'))), ['C♭','D♭','E♭','F♭','G♭','A♭','B♭'])
  const sharpMinor = spellScale(getKey('A♯', 'minor'), 'harmonicMinor')
  assert.deepEqual(namesOf(sharpMinor), ['A♯','B♯','C♯','D♯','E♯','F♯','G♯♯'])
  assert.deepEqual(namesOf(diatonicChord(sharpMinor, 6, 4).notes), ['G♯♯','B♯','D♯','F♯'])
  const c = spellScale(getKey('C', 'major'))[0]
  for (const [symbol, expected] of [
    ['°7',['C','E♭','G♭','B♭♭']], ['7♯11',['C','E','G','B♭','F♯']],
    ['7♭13',['C','E','G','B♭','A♭']], ['sus2',['C','D','G']],
    ['mMaj7',['C','E♭','G','B']], ['7♯9',['C','E','G','B♭','D♯']],
  ]) assert.deepEqual(namesOf(spellChord(c, chordQualities.find(chord => chord.symbol === symbol))), expected)
  for (const [name, direction, target] of [
    ['增四度',1,'F♯3'], ['减五度',1,'G♭3'], ['减二度',1,'D♭♭3'], ['纯一度',1,'C3'],
    ['大九度',-1,'B♭1'], ['小十度',1,'E♭4'], ['纯八度',-1,'C2'],
  ]) {
    const end = spellInterval(c, intervalDefinitions.find(interval => interval.name === name), direction)
    assert.equal(end.name + end.octave, target)
  }
})

test('各调各级的三至十三和弦均隔级叠置，无遗漏或错位，题面可按指定调和级数重建', () => {
  let checked = 0
  for (const key of tonalities) for (const mode of scaleModesFor(key)) {
    const scale = spellScale(key, mode)
    for (let degree = 0; degree < 7; degree++) for (let level = 0; level < 5; level++) {
      const expected = Array.from({length: level + 3}, (_, i) => scale[(degree + 2 * i) % 7].name)
      const chord = diatonicChord(scale, degree, level + 3)
      const q = makeQuestion('diatonicChords', level, {key, mode, degree})
      assert.ok(q.prompt.includes(chord.label) && q.prompt.includes('第 ' + (degree + 1) + ' 级'))
      assert.deepEqual(q.answer, expected)
      assert.deepEqual(namesOf(chord.notes), expected)
      assert.deepEqual(q.demo.map(t => t.key), chord.notes.map(n => n.midi))
      assert.ok(q.demo.every((note, i) => !i || note.key > q.demo[i - 1].key))
      assert.ok(q.multiSelect && q.textInput && q.answer.every(note => q.options.includes(note)))
      checked++
    }
  }
  assert.equal(checked, 3150)
  const major = spellScale(getKey('C', 'major'))
  assert.deepEqual(major.map((_, i) => diatonicChord(major, i, 4).label), ['Cmaj7','Dm7','Em7','Fmaj7','G7','Am7','Bø7'])
  const altered = diatonicChord(spellScale(getKey('A', 'minor'), 'harmonicMinor'), 4, 7)
  assert.deepEqual(namesOf(altered.notes), ['E','G♯','B','D','F','A','C'])
  assert.equal(altered.formula, '1–3–5–♭7–♭9–11–♭13')
  const majorThird = diatonicChord(spellScale(getKey('E♭', 'major'), 'harmonicMajor'), 5, 4)
  assert.deepEqual(namesOf(majorThird.notes), ['C♭','E♭','G','B♭'])
  assert.equal(majorThird.label, 'C♭+maj7')
})
