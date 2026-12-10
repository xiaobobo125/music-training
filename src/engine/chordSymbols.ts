import { noteNumber, pianoNames, type Question } from './curriculum.ts'
import { chordQualities, chordQualityFromFormula, scaleModeNames, scaleModesFor, spellChord, spellScale,
  type ScaleMode, type Tonality } from './harmonyTheory.ts'

const qualitiesByLength = [...chordQualities].sort((a, b) => b.symbol.length - a.symbol.length)
const modifier = /^(add|no|omit|sus)?([♭♯]?)(13|11|9|7|6|5|4|3|2)/
const degreeOf = (tone: string) => Number(tone.replace(/[♭♯]/g, ''))

function readQuality(suffix: string) {
  const normalized = suffix.replace(/^m(?:\(maj7\)|maj7)/, 'mMaj7').replace(/^dim7/, '°7')
    .replace(/^m7♭5/, 'ø7').replace(/^ø(?!7)/, 'ø7').replace(/^°(?!7)/, 'dim')
    .replace(/^Δ(?=\d)/, 'maj').replace(/^M(?=\d)/, 'maj').replace(/^(?:\+|aug)7/, '7♯5').replace(/^\+(?!maj7)/, 'aug')
    .replace(/sus$/, 'sus4').replace(/^maj$/, '')
  const exact = qualitiesByLength.find(item => item.symbol === normalized)
  if (exact) return exact
  const base = qualitiesByLength.find(item => !/[♭♯]/.test(item.symbol) && normalized.startsWith(item.symbol))!
  const tail = normalized.slice(base.symbol.length)

  const fail = () => new Error('无法识别和弦后缀「' + suffix + '」。可写成 7(♭9,♯11)、sus4 或 m7(no5)。')
  let formula = base.formula.split('–')
  const modified = new Map<number, Set<string>>()
  function apply(text: string) {
    const token = modifier.exec(text)
    if (!token) throw fail()
    const [, operation, mark, value] = token
    const degree = Number(value)
    const prior = modified.get(degree)
    if (prior && (!mark || prior.has(mark) || prior.has(''))) throw new Error('和弦内重复指定了 ' + degree + ' 音。')
    modified.set(degree, new Set([...(prior ?? []), mark]))
    if (operation === 'no' || operation === 'omit') {
      if (mark || !formula.some(tone => degreeOf(tone) === degree)) throw fail()
      formula = formula.filter(tone => degreeOf(tone) !== degree)
    } else {
      if (operation === 'sus') {
        if (mark || ![2, 4].includes(degree) || !formula.some(tone => degreeOf(tone) === 3)) throw fail()
        formula = formula.filter(tone => degreeOf(tone) !== 3)
      } else if (!operation && !mark) throw fail()
      if (!prior) formula = formula.filter(tone => degreeOf(tone) !== degree)
      formula.push(mark + value)
    }
    return token[0].length
  }

  for (let rest = tail; rest.length;) {
    if (rest[0] === '(') {
      const group = /^\(([^()]*)\)/.exec(rest)
      if (!group) throw fail()
      for (const item of group[1].split(',')) if (apply(item) !== item.length) throw fail()
      rest = rest.slice(group[0].length)
    } else {
      rest = rest.slice(apply(rest))
    }
  }
  formula.sort((a, b) => degreeOf(a) - degreeOf(b))
  return chordQualityFromFormula(suffix, base.name, formula.join('–'), base.group)
}

export function makeSymbolQuestion(symbol: string, key: Tonality, mode: ScaleMode = scaleModesFor(key)[0]): Question {
  const text = symbol.trim().replace(/\s+/g, '').replace(/#/g, '♯').replace(/b/g, '♭')
  const match = /^([A-G](?:♭{1,2}|♯{1,2})?)(.*)$/.exec(text)
  if (!match) throw new Error('请以大写音名 A 到 G 开头，例如 Dm7 或 B♭13(♯11)。')
  const [, root, suffix] = match
  const slash = /\/([A-G](?:♭{1,2}|♯{1,2})?)$/.exec(suffix)
  const bass = slash?.[1]
  const quality = readQuality(slash ? suffix.slice(0, slash.index) : suffix)
  const notes = spellChord({ name: root, midi: noteNumber(root + '3'), octave: 3 }, quality)
  const answer = [...new Set(notes.map(note => note.name))]
  const options = [...new Set([...spellScale(key, mode).map(note => note.name), ...pianoNames, ...answer])]
    .sort((a, b) => 'CDEFGAB'.indexOf(a[0]) - 'CDEFGAB'.indexOf(b[0]) || a.localeCompare(b))
  let sounding = notes.map(note => note.midi)
  let bassExplanation = ''
  if (bass) {
    let low = noteNumber(bass + '3')
    while (low >= sounding[0]) low -= 12
    const member = notes.find(note => (note.midi - low) % 12 === 0)
    sounding = [low, ...notes.filter(note => note !== member).map(note => note.midi)]
    if (member?.name === bass) bassExplanation = '其中 ' + bass + ' 在最低声部，作答时写一次即可。'
    else if (member) bassExplanation = '低音 ' + bass + ' 与和弦音 ' + member.name + ' 等音，答案沿用左侧和弦的拼写。'
    else bassExplanation = '斜杠后的 ' + bass + ' 是另加的低音。'
  }
  return {
    prompt: key.tonic + scaleModeNames[mode] + '，' + symbol.trim() + ' 的组成音有哪些？' + (bass ? '只填写斜杠左侧和弦的组成音。' : ''),
    options, answer, multiSelect: true, textInput: true,
    explanation: '从根音 ' + root + ' 按 ' + quality.formula + ' 取音，得到 ' + answer.join('、') + '。' + bassExplanation,
    demo: sounding.map(key => ({ key, at: 0 })),
  }
}
