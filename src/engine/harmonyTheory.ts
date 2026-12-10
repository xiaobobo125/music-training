const letters = 'CDEFGAB'
const naturalPitches = [0, 2, 4, 5, 7, 9, 11]

export const scaleModeNames = {
  major: '自然大调', harmonicMajor: '和声大调', melodicMajor: '旋律大调（下行）',
  naturalMinor: '自然小调', harmonicMinor: '和声小调', melodicMinor: '旋律小调（上行）',
}
export type ScaleMode = keyof typeof scaleModeNames
export type Tonality = { tonic: string; mode: 'major' | 'minor'; signature: number }
export type SpelledNote = { name: string; midi: number; octave: number }
export type HarmonySettings = { key?: Tonality; mode?: ScaleMode; degree?: number }
const keysBySignature = {
  major: ['C♭', 'G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯'],
  minor: ['A♭', 'E♭', 'B♭', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'D♯', 'A♯'],
}
export const tonalities: Tonality[] = (['major', 'minor'] as const).flatMap(mode =>
  keysBySignature[mode].map((tonic, i) => ({ tonic, mode, signature: i - 7 })))
export function scaleModesFor(key: Tonality): ScaleMode[] {
  return key.mode === 'major' ? ['major', 'harmonicMajor', 'melodicMajor'] : ['naturalMinor', 'harmonicMinor', 'melodicMinor']
}
export const scaleSteps: Record<ScaleMode, number[]> = {
  major: naturalPitches, harmonicMajor: [0, 2, 4, 5, 7, 8, 11], melodicMajor: [0, 2, 4, 5, 7, 8, 10],
  naturalMinor: [0, 2, 3, 5, 7, 8, 10], harmonicMinor: [0, 2, 3, 5, 7, 8, 11], melodicMinor: [0, 2, 3, 5, 7, 9, 11],
}

const accidental = (change: number) => (change < 0 ? '♭' : '♯').repeat(Math.abs(change))
function noteOffset(name: string) {
  if (!/^[A-G](?:♭*|♯*)$/.test(name)) throw new Error('无法识别音名 ' + name)
  return naturalPitches[letters.indexOf(name[0])] + [...name.slice(1)].reduce((n, mark) => n + (mark === '♭' ? -1 : 1), 0)
}
export function spelledMidi(name: string, octave: number) {
  return 12 * (octave + 1) + noteOffset(name)
}
export function pitchClass(name: string) {
  return (noteOffset(name) + 12) % 12
}
function spellAt(root: SpelledNote, steps: number, semitones: number): SpelledNote {
  const position = letters.indexOf(root.name[0]) + steps
  const letter = (position % 7 + 7) % 7
  const octave = root.octave + Math.floor(position / 7)
  const midi = root.midi + semitones
  const change = midi - (12 * (octave + 1) + naturalPitches[letter])
  return { name: letters[letter] + accidental(change), midi, octave }
}
export function spellScaleFrom(name: string, octave: number, steps: number[]): SpelledNote[] {
  const root = { name, midi: spelledMidi(name, octave), octave }
  return steps.map((semitones, index) => spellAt(root, index, semitones))
}
export function spellScale(tonality: Tonality, mode: ScaleMode = scaleModesFor(tonality)[0]) {
  return spellScaleFrom(tonality.tonic, 3, scaleSteps[mode])
}

const majorInterval = (degree: number) => naturalPitches[(degree - 1) % 7] + 12 * Math.floor((degree - 1) / 7)
type ChordGroup = 'triad' | 'seventh' | 'extended'
export type ChordQuality = {
  symbol: string; name: string; formula: string; group: ChordGroup; tones: { degree: number; semitones: number }[]
}
export function chordQualityFromFormula(symbol: string, name: string, formula: string, group: ChordGroup): ChordQuality {
  const tones = formula.split('–').map(tone => {
    const [, marks, number] = /^([♭♯]*)([0-9]+)$/.exec(tone)!
    const degree = Number(number)
    return { degree, semitones: majorInterval(degree) + marks.length * (marks[0] === '♭' ? -1 : 1) }
  })
  return { symbol, name, formula, group, tones }
}

export const chordQualities = [
  chordQualityFromFormula('', '大三和弦', '1–3–5', 'triad'),
  chordQualityFromFormula('m', '小三和弦', '1–♭3–5', 'triad'),
  chordQualityFromFormula('dim', '减三和弦', '1–♭3–♭5', 'triad'),
  chordQualityFromFormula('aug', '增三和弦', '1–3–♯5', 'triad'),
  chordQualityFromFormula('sus2', '挂二和弦', '1–2–5', 'triad'),
  chordQualityFromFormula('sus4', '挂四和弦', '1–4–5', 'triad'),
  chordQualityFromFormula('5', '五和弦', '1–5', 'triad'),
  chordQualityFromFormula('6', '大六和弦', '1–3–5–6', 'seventh'),
  chordQualityFromFormula('m6', '小六和弦', '1–♭3–5–6', 'seventh'),
  chordQualityFromFormula('7', '属七和弦', '1–3–5–♭7', 'seventh'),
  chordQualityFromFormula('maj7', '大七和弦', '1–3–5–7', 'seventh'),
  chordQualityFromFormula('m7', '小七和弦', '1–♭3–5–♭7', 'seventh'),
  chordQualityFromFormula('mMaj7', '小大七和弦', '1–♭3–5–7', 'seventh'),
  chordQualityFromFormula('ø7', '半减七和弦', '1–♭3–♭5–♭7', 'seventh'),
  chordQualityFromFormula('°7', '减七和弦', '1–♭3–♭5–♭♭7', 'seventh'),
  chordQualityFromFormula('+maj7', '增大七和弦', '1–3–♯5–7', 'seventh'),
  chordQualityFromFormula('7♭5', '属七降五和弦', '1–3–♭5–♭7', 'seventh'),
  chordQualityFromFormula('7♯5', '属七升五和弦', '1–3–♯5–♭7', 'seventh'),
  chordQualityFromFormula('add9', '加九和弦', '1–3–5–9', 'extended'),
  chordQualityFromFormula('m(add9)', '小加九和弦', '1–♭3–5–9', 'extended'),
  chordQualityFromFormula('9', '属九和弦', '1–3–5–♭7–9', 'extended'),
  chordQualityFromFormula('maj9', '大九和弦', '1–3–5–7–9', 'extended'),
  chordQualityFromFormula('m9', '小九和弦', '1–♭3–5–♭7–9', 'extended'),
  chordQualityFromFormula('11', '属十一和弦', '1–3–5–♭7–9–11', 'extended'),
  chordQualityFromFormula('maj11', '大十一和弦', '1–3–5–7–9–11', 'extended'),
  chordQualityFromFormula('m11', '小十一和弦', '1–♭3–5–♭7–9–11', 'extended'),
  chordQualityFromFormula('13', '属十三和弦', '1–3–5–♭7–9–11–13', 'extended'),
  chordQualityFromFormula('maj13', '大十三和弦', '1–3–5–7–9–11–13', 'extended'),
  chordQualityFromFormula('m13', '小十三和弦', '1–♭3–5–♭7–9–11–13', 'extended'),
  chordQualityFromFormula('7♭9', '属七降九和弦', '1–3–5–♭7–♭9', 'extended'),
  chordQualityFromFormula('7♯9', '属七升九和弦', '1–3–5–♭7–♯9', 'extended'),
  chordQualityFromFormula('7♯11', '属七升十一和弦', '1–3–5–♭7–♯11', 'extended'),
  chordQualityFromFormula('7♭13', '属七降十三和弦', '1–3–5–♭7–♭13', 'extended'),
  chordQualityFromFormula('7♭9♯11', '属七降九升十一和弦', '1–3–5–♭7–♭9–♯11', 'extended'),
  chordQualityFromFormula('7♯9♯11', '属七升九升十一和弦', '1–3–5–♭7–♯9–♯11', 'extended'),
  chordQualityFromFormula('7sus4', '属七挂四和弦', '1–4–5–♭7', 'seventh'),
  chordQualityFromFormula('6/9', '六九和弦', '1–3–5–6–9', 'extended'),
  chordQualityFromFormula('m6/9', '小六九和弦', '1–♭3–5–6–9', 'extended'),
]

export function spellChord(root: SpelledNote, chord: ChordQuality) {
  return chord.tones.map(({ degree, semitones }) => spellAt(root, degree - 1, semitones))
}

export function diatonicChord(scale: SpelledNote[], degree: number, size: number) {
  const notes = Array.from({ length: size }, (_, i) => {
    const index = degree + i * 2
    const note = scale[index % 7]
    const octaves = Math.floor(index / 7)
    return { name: note.name, midi: note.midi + octaves * 12, octave: note.octave + octaves }
  })
  const root = notes[0]
  const parts = notes.map((note, i) => {
    const span = 2 * i + 1
    return accidental(note.midi - root.midi - majorInterval(span)) + span
  })
  const formula = parts.join('–')
  const exact = chordQualities.find(chord => chord.formula === formula)
  const base = chordQualities.find(chord => chord.formula === parts.slice(0, 4).join('–'))
    ?? chordQualities.find(chord => chord.formula === parts.slice(0, 3).join('–'))!
  const extensions = parts.slice(base.tones.length).map(tone => 'add' + tone).join(',')
  const label = root.name + (exact?.symbol ?? base.symbol + '(' + extensions + ')')
  const qualityName = exact?.name ?? base.name + '加 ' + parts.slice(base.tones.length).join('、') + ' 音'
  let roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][degree]
  if (parts[1] === '♭3') roman = roman.toLowerCase()
  if (parts[2] === '♭5') roman += parts[3] === '♭7' ? 'ø' : '°'
  if (parts[2] === '♯5') roman += '+'
  if (size > 3) roman += 2 * size - 1
  return { notes, label, roman, formula, quality: qualityName }
}

const degreeNames = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五']
type IntervalQuality = '纯' | '大' | '小' | '增' | '减'
export type IntervalDefinition = { degree: number; semitones: number; quality: IntervalQuality; name: string; earName: string }
export const intervalDefinitions: IntervalDefinition[] = degreeNames.flatMap((degreeName, index) => {
  const degree = index + 1
  const perfect = [0, 3, 4].includes(index % 7)
  const alterations: [IntervalQuality, number][] = perfect ? [['减', -1], ['纯', 0], ['增', 1]] : [['减', -2], ['小', -1], ['大', 0], ['增', 1]]
  return alterations.map(([quality, change]) => {
    const semitones = majorInterval(degree) + change
    const name = quality + degreeName + '度'
    const earName = semitones === 6 ? '三全音' : semitones === 18 ? '八度加三全音' : name
    return { degree, quality, name, semitones, earName }
  }).filter(interval => interval.semitones >= 0)
})
const earIntervals = intervalDefinitions.filter(interval => ['纯', '大', '小'].includes(interval.quality)
  || interval.name === '增四度' || interval.name === '增十一度')
export function intervalEarOptions() {
  return earIntervals
}
export function spellInterval(root: SpelledNote, interval: IntervalDefinition, direction: 1 | -1 = 1) {
  return spellAt(root, direction * (interval.degree - 1), direction * interval.semitones)
}
