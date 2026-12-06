import { intervalEndLabel, names, noteLabel } from './intervalGenerator.ts'
import { qualities } from './harmony.ts'

export const topics = {
  direction: '音高方向', keys: '音名、唱名与琴键', beats: '小节补拍', written: '读谱与构写音程',
  rhythmRead: '节奏与演奏记号', staff: '五线谱定位', scales: '构建音阶', simultaneous: '和声音程盲听',
  melody: '旋律听写', transpose: '多调视唱', quality: '和弦性质盲听', inversion: '和弦转位盲听',
  structure: '和弦构成', cadence: '功能与终止式', arranging: '旋律配和声', transcription: '短句扒谱',
} as const
export type Topic = keyof typeof topics
export const courseStages: { title: string; lessons: string; topics: Topic[] }[] = [
  { title: '音高与节拍入门', lessons: '第 1–17 课', topics: ['direction', 'keys', 'beats', 'written'] },
  { title: '节奏、调式与识谱', lessons: '第 18–27 课', topics: ['rhythmRead', 'staff', 'scales'] },
  { title: '和声音程与短旋律', lessons: '第 28–36 课', topics: ['simultaneous', 'melody'] },
  { title: '多调号视唱与听写', lessons: '第 37–49 课', topics: ['transpose', 'scales', 'melody'] },
  { title: '和弦性质与转位', lessons: '第 50–65 课', topics: ['quality', 'inversion', 'structure', 'transcription'] },
]
export const levels: Partial<Record<Topic, string[]>> = {
  keys: ['简谱找琴键', '音名找音级'], written: ['辨认音程', '写出冠音'],
  melody: ['三音 · C 大调', '四音 · 自然大小调', '五音 · 多调式'],
  transpose: ['自然大小调', '和声与旋律调式'], quality: ['大三与小三', '四种三和弦', '七和弦'],
  inversion: ['三和弦', '七和弦'], rhythmRead: ['节奏型', '读谱记号'],
  scales: ['大小调音阶', '关系大小调', '五声调式'],
}
export type Tone = { key: number; at: number; duration?: number; volume?: number }
export type Staff = { clef: '高音' | '低音'; notes: string[]; signature?: string[] }
export type Question = {
  prompt: string; options: string[]; answer: string[]; explanation: string
  audio?: Tone[]; reference?: Tone[]; demo?: Tone[]; staff?: Staff; keyboard?: boolean
  inputScale?: number[]; rhythm?: number[]; tempo?: number; freeLength?: boolean
  comparisons?: { label: string; audio: Tone[]; description?: string }[]
  selfCheck?: boolean
}

const pick = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]
const count = (n: number) => Array.from({ length: n }, (_, i) => i)
const letters = 'CDEFGAB'
const natural = [0, 2, 4, 5, 7, 9, 11]
const solfege = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si']
const degrees = count(7).map(i => String(i + 1))
export const pianoNames = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']
export function noteNumber(name: string) {
  const match = /^([A-G])([♭♯]*)(\d)$/.exec(name)!
  const alter = [...match[2]].reduce((n, accidental) => n + (accidental === '♯' ? 1 : -1), 0)
  return (Number(match[3]) + 1) * 12 + natural[letters.indexOf(match[1])] + alter
}
const plain = (s: string) => s.replace(/\d$/, '')
const major = [0, 2, 4, 5, 7, 9, 11]
const minor = [0, 2, 3, 5, 7, 8, 10]
const modes = [
  { name: '自然大调', steps: major }, { name: '自然小调', steps: minor },
  { name: '和声小调', steps: [0, 2, 3, 5, 7, 8, 11] },
  { name: '旋律小调上行', steps: [0, 2, 3, 5, 7, 9, 11] },
  { name: '和声大调', steps: [0, 2, 4, 5, 7, 8, 11] },
  { name: '旋律大调下行', steps: [0, 2, 4, 5, 7, 8, 10] },
]
function scale(root: string, steps: number[]) {
  const first = letters.indexOf(root[0])
  return steps.map((step, i) => {
    const letter = first + i
    const base = letters[letter % 7] + (Number(root.slice(-1)) + Math.floor(letter / 7))
    const alter = noteNumber(root) + step - noteNumber(base)
    return base[0] + (alter < 0 ? '♭' : '♯').repeat(Math.abs(alter)) + base.slice(-1)
  })
}
const roots = ['C4', 'G4', 'F4']
const single = (prompt: string, options: string[], answer: string, explanation: string): Question =>
  ({ prompt, options, answer: [answer], explanation })
export function tune(keys: number[], beats = keys.map(() => 1), tempo = 84): Tone[] {
  let at = 0
  return keys.map((key, i) => {
    const duration = beats[i] * 60 / tempo
    const event = { key, at, duration: duration * .93 }
    at += duration
    return event
  })
}
const together = (keys: number[], at = 0) => keys.map(key => ({ key, at }))
const invert = (keys: number[], index: number) => [...keys.slice(index), ...keys.slice(0, index).map(n => n + 12)]
const inversionNames = ['原位', '第一转位', '第二转位', '第三转位']

function writtenInterval(level: number): Question {
  const root = pick(['C4', 'D4', 'F4', 'G4'])
  const distance = pick([1, 2, 3, 4, 5, 7, 8, 9])
  const augmented = distance === 3 && Math.random() < .5
  const end = augmented ? intervalEndLabel(noteNumber(root), 2).replace(/(\d)$/, '♯$1') : intervalEndLabel(noteNumber(root), distance)
  const name = augmented ? '增二度' : names[distance]
  const correct = level ? plain(end) : name
  const alternatives = level ? [plain(intervalEndLabel(noteNumber(root), 3)), plain(intervalEndLabel(noteNumber(root), 2)) + '♯',
    ...[1, 2, 4, 5, 7, 8, 9].map(d => plain(intervalEndLabel(noteNumber(root), d)))] : ['小二度', '大二度', '增二度', '小三度', '大三度', '纯四度', '纯五度', '小六度', '大六度']
  return { ...single(level ? '从 ' + root + ' 向上构写' + name + '，选出冠音的正确拼写。' : '从左到右读谱，两个音构成什么音程？',
    [...new Set([...alternatives, correct])], correct, root + ' 到 ' + end + ' 是' + name + '，相距 ' + distance + ' 个半音。'),
    staff: { clef: '高音', notes: level ? [root] : [root, end] }, demo: tune([noteNumber(root), noteNumber(end)]) }
}

function melody(level: number, sight: boolean, free: boolean): Question {
  const root = level >= 2 ? pick([...roots, 'D4', 'B♭3', 'A3', 'E♭4', 'E4', 'A♭3', 'D♭4']) : level ? pick(roots) : 'C4'
  const mode = level === 0 ? modes[0] : pick(level === 1 ? modes.slice(0, 2) : modes)
  const notes = scale(root, mode.steps)
  const beats: number[] = []
  if (free) {
    for (let bar = 0; bar < 2; bar++) {
      let remaining = 3
      while (remaining > 0) {
        const beat = pick([.5, 1, 1.5].filter(value => value <= remaining))
        beats.push(beat)
        remaining -= beat
      }
    }
  } else beats.push(...count(3 + level).map(() => 1))
  const length = beats.length
  const indices = count(length).map(() => pick(count(7)))
  if (mode.name.includes('上行')) indices.sort((a, b) => a - b)
  if (mode.name.includes('下行')) indices.sort((a, b) => b - a)
  const answer = indices.map(i => degrees[i])
  const tempo = free ? pick([60, 80, 100]) : 84
  const keys = notes.map(noteNumber)
  const demo = tune(indices.map(i => keys[i]), beats, tempo)
  const context = plain(root) + mode.name + '，以主音为第 1 级'
  const explanation = '音级 ' + answer.join('–') + '；音名 ' + indices.map(i => plain(notes[i])).join('–') + '。'
  if (sight) return { prompt: context + '。每音一拍，听起音后按谱唱，再听示范。', options: [], answer, explanation,
    staff: { clef: '高音', notes: indices.map(i => notes[i]) }, reference: together([keys[indices[0]]]), demo, selfCheck: true }
  return { prompt: context + (free ? '。听两小节三拍子，估计速度并输入音级与时值。' : '。依次输入听到的 ' + length + ' 个音级。'),
    options: degrees, answer, explanation, audio: demo, reference: together([keys[0]]), inputScale: keys, freeLength: free, rhythm: free ? beats : undefined, tempo: free ? tempo : undefined }
}

function toneQuestion(topic: Topic, level: number): Question {
  const root = pick([53, 55, 57, 60, 62, 65])
  if (topic === 'direction') {
    const delta = pick([-1, 0, 1]) * pick([2, 3, 4, 5, 7])
    const answer = delta > 0 ? '更高' : delta < 0 ? '更低' : '相同'
    return { ...single('第二个音比第一个音怎样？', ['更高', '更低', '相同'], answer, noteLabel(root) + ' → ' + noteLabel(root + delta)),
      audio: tune([root, root + delta]) }
  }
  if (topic === 'simultaneous') {
    const distances = [2, 3, 4, 5, 7, 8, 9, 12]
    const d = pick(distances)
    return { ...single('两个音同时响，它们构成什么音程？', distances.map(n => names[n]), names[d], noteLabel(root) + ' 与 ' + intervalEndLabel(root, d)),
      audio: together([root, root + d]), demo: tune([root, root + d]) }
  }
  const pool = topic === 'inversion' ? qualities.slice(level ? 4 : 0, level ? 7 : 2) :
    level === 2 ? qualities.slice(4) : qualities.slice(0, level ? 4 : 2)
  const [quality, offsets] = pick(pool)
  const index = topic === 'inversion' ? pick(count(offsets.length)) : 0
  const keys = invert(offsets.map(n => root + n), index)
  return { ...single(topic === 'quality' ? '齐奏和弦是什么性质？' : '根音 ' + noteLabel(root) + '，' + quality + '。请听低音判断转位。',
    topic === 'quality' ? pool.map(([name]) => name) : inversionNames.slice(0, keys.length),
    topic === 'quality' ? quality : inversionNames[index], '根音 ' + noteLabel(root) + '，低音 ' + noteLabel(keys[0]) + '。' + quality + ' · ' + inversionNames[index]),
    audio: together(keys), demo: tune(keys) }
}

const rhythmPatterns = [
  { name: '三连音', beats: [1/3, 1/3, 1/3, 1, 1, 1] }, { name: '二八', beats: [.5, .5, 1, 1, 1] },
  { name: '小切分', beats: [.25, .5, .25, 1, 1, 1] }, { name: '前附点', beats: [.75, .25, 1, 1, 1] },
]
const notation = [
  ['两个同音用延音线相连', '只在第一个音起音，时值相加'], ['两个同音之间没有连线', '两个音分别起音'],
  ['音符上方有跳音点', '缩短实际发声时间'], ['谱上标有渐强记号', '音量逐渐增大'],
  ['反复记号框住两个小节，无其他指示', '将框内乐段再奏一遍'],
  ['四四拍乐句从第四拍开始', '先唱一拍弱起，再进入完整小节'],
  ['两个跨小节的四分音符用延音线相连', '跨过小节线连续保持两拍'], ['六八拍按常规复拍子划分', '每小节两个附点四分音符拍'],
  ['三八拍按三个八分音符打拍', '每小节三拍，第一拍较强'],
]
function theory(topic: Topic, level: number): Question {
  const root = pick(roots)
  const index = pick(count(7))
  if (topic === 'keys') {
    const note = plain(scale(root, major)[index])
    const value = level ? degrees[index] : pianoNames[noteNumber(scale(root, major)[index]) % 12]
    return { ...single('1 = ' + plain(root) + (level ? '，音名 ' + note + ' 对应哪个简谱音级？' : '，简谱 ' + degrees[index] + ' 在哪个琴键上？'),
      level ? degrees : pianoNames, value, '简谱 ' + degrees[index] + ' ｜ 首调唱名 ' + solfege[index] + ' ｜ 音名 ' + note),
      keyboard: !level, demo: together([noteNumber(root) + major[index]]) }
  }
  if (topic === 'written') return writtenInterval(level)
  if (topic === 'beats') {
    const total = pick([2, 3, 4])
    const beat = pick([.5, 1, 1.5])
    let used = total - beat
    const filled: number[] = []
    while (used > 0) { const value = pick([.5, 1, 1.5].filter(n => n <= used)); filled.push(value); used -= value }
    const values = new Map([[.5, '八分'], [1, '四分'], [1.5, '附点四分']])
    const answer = values.get(beat) + '休止符'
    const audio = tune(filled.map(() => 64), filled)
    audio.push({ key: 72, at: total * 60 / 84, duration: .12 })
    return { ...single(total + '/4 拍小节已有' + filled.map(v => values.get(v) + '音符').join('、') + '。应补哪个休止符？',
      [...values.values()].map(v => v + '休止符'), answer, '已占 ' + (total - beat) + ' 拍，余 ' + beat + ' 拍。回放末尾高音标记下一小节的第一拍。'), demo: audio }
  }
  if (topic === 'rhythmRead') {
    if (level) {
      const [mark, answer] = pick(notation)
      return single(mark + '，应该怎么演奏？', notation.map(n => n[1]), answer, mark + '：' + answer + '。')
    }
    const pattern = pick(rhythmPatterns)
    return { ...single('听一小节，第一拍使用哪种节奏型？', rhythmPatterns.map(p => p.name), pattern.name,
      '第一拍各音时值占比为 ' + pattern.beats.slice(0, -3).map(v => v === 1/3 ? '1/3' : v).join('、') + '。'),
      audio: tune(pattern.beats.map(() => 60), pattern.beats) }
  }
  if (topic === 'staff') {
    const clef = pick(['高音', '低音'] as const)
    const base = clef === '高音' ? pick(['C4', 'C5']) : pick(['C3', 'C4'])
    const signature = pick([[], ['F♯'], ['B♭']])
    const note = letters[index] + base.slice(-1)
    const sounding = (signature.find(s => s[0] === note[0]) ?? note[0]) + note[1]
    const alternatives = count(7).map(i => (signature.find(s => s[0] === letters[i]) ?? letters[i]) + note[1])
    // 同一字母跨八度的选项让加线与谱号参与判断。
    alternatives.push(sounding.slice(0, -1) + (Number(note[1]) + (Number(note[1]) >= 4 ? -1 : 1)))
    return { ...single('读谱并考虑调号，选出音名和组别。', alternatives, sounding, clef + '谱表，实际音高为 ' + sounding + '。'),
      staff: { clef, notes: [note], signature }, demo: together([noteNumber(sounding)]) }
  }
  if (topic === 'scales') {
    if (level === 1) {
      const notes = scale(root, major)
      const tonics = notes.map(plain)
      return { ...single('与 ' + plain(root) + ' 大调共用调号的自然小调，以哪个音为主音？', tonics, tonics[5],
        '大调第六级 ' + tonics[5] + ' 是关系小调的主音，两者共用调号。'), demo: tune([noteNumber(root), noteNumber(notes[5]) - 12]) }
    }
    if (level === 2) {
      const notes = scale(root, major).filter((_, i) => [0, 1, 2, 4, 5].includes(i))
      const degree = pick(count(5))
      const titles = ['宫', '商', '角', '徵', '羽']
      const ordered = [...notes.slice(degree).map(noteNumber), ...notes.slice(0, degree).map(s => noteNumber(s) + 12)]
      return { ...single('以 ' + plain(root) + ' 为宫音，用五声音列，以 ' + plain(notes[degree]) + ' 为主音。属于什么调式？',
        titles.map(t => t + '调式'), titles[degree] + '调式', notes.map((n, i) => plain(n) + ' 为' + titles[i]).join('，') + '。'),
        demo: tune([...ordered, ordered[0] + 12]) }
    }
    const mode = pick(modes)
    const notes = scale(root, mode.steps)
    const hole = pick([1, 2, 3, 4, 5, 6])
    const sequence = notes.map((n, i) => i === hole ? '□' : plain(n))
    if (mode.name.includes('下行')) sequence.reverse()
    const correct = plain(notes[hole])
    const letter = correct[0]
    const keys = notes.map(noteNumber)
    return { ...single(plain(root) + mode.name + '：' + sequence.join('　') + '。补出缺音。', [letter + '♭', letter, letter + '♯'], correct,
      '第 ' + (hole + 1) + ' 级为 ' + correct + '。'), demo: tune(mode.name.includes('下行') ? keys.reverse() : keys) }
  }
  const notes = scale(root, major).filter((_, i) => [0, 2, 4].includes(i))
  const position = pick([0, 1, 2])
  const keys = invert(notes.map(noteNumber), position)
  const displayed = [...notes.slice(position), ...notes.slice(0, position)].map(plain)
  const task = pick([0, 1, 2])
  return { ...single('从低到高排列 ' + displayed.join('–') + '，' + ['根音是哪个音？', '低音是哪个音？', '属于哪种转位？'][task],
    task === 2 ? inversionNames.slice(0, 3) : displayed, [plain(root), displayed[0], inversionNames[position]][task],
    '根音 ' + plain(root) + '，低音 ' + displayed[0] + '，' + inversionNames[position] + '。'), demo: together(keys) }
}

function harmonyApplication(compare: boolean): Question {
  const shift = pick([0, 5, 7])
  const tonic = [48, 55, 64, 72], dominant = [43, 55, 62, 71], subdominant = [41, 57, 65, 72], sixth = [45, 57, 64, 72]
  const patterns = [
    { name: '正格终止', chords: [dominant, tonic], detail: 'V–I，低音从属音回主音，导音上行到主音。' },
    { name: '变格终止', chords: [subdominant, tonic], detail: 'IV–I，低音从下属音回主音，上声部保持主音。' },
    { name: '阻碍进行', chords: [dominant, sixth], detail: 'V–vi，低音走向六级，导音仍上行到主音。' },
  ]
  const score = (chords: number[][]) => chords.flatMap((notes, i) => together(notes.map(n => n + shift), i * .85))
  const example = pick(patterns)
  if (!compare) return { ...single('先听主音，再听句尾的两个和弦。它们形成哪种进行？', patterns.map(p => p.name), example.name, example.detail),
    reference: together([60 + shift]), audio: score(example.chords), comparisons: [{ label: '单听低音', audio: score(example.chords.map(c => [c[0]])) }] }
  const choices = [patterns[0], patterns[2]]
  return { prompt: '旋律从导音上行到主音。试听两种配法，选出你想保留的一种，再比较句尾效果。', options: choices.map(p => p.name),
    answer: [], explanation: '两种配法都保留同一条旋律。', selfCheck: true, reference: tune([71 + shift, 72 + shift]),
    comparisons: choices.flatMap(p => [{ label: p.name + ' · 全声部', audio: score(p.chords), description: p.detail },
      { label: p.name + ' · 低音', audio: score(p.chords.map(c => [c[0]])) }]) }
}

export function makeQuestion(topic: Topic, level = 0): Question {
  if (topic === 'melody' || topic === 'transpose' || topic === 'transcription')
    return melody(topic === 'transpose' ? level + 1 : topic === 'transcription' ? 2 : level, topic === 'transpose', topic === 'transcription')
  if (topic === 'direction' || topic === 'quality' || topic === 'inversion' || topic === 'simultaneous') return toneQuestion(topic, level)
  if (topic === 'cadence' || topic === 'arranging') return harmonyApplication(topic === 'arranging')
  return theory(topic, level)
}

export function compareAnswer(question: Question, input: string[], beats: number[] = [], tempo?: number) {
  const differences = count(Math.max(question.answer.length, input.length)).filter(i =>
    question.answer[i] !== input[i] || (question.rhythm && question.rhythm[i] !== beats[i]))
  return { correct: differences.length === 0 && question.tempo === tempo, differences }
}
export function answerAudio(question: Question, input: string[], beats: number[]) {
  return tune(input.map(s => question.inputScale![Number(s) - 1]), question.rhythm ? beats : undefined, question.tempo)
}
