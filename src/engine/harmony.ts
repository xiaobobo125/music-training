import { intervalEndLabel, names, noteLabel } from './intervalGenerator.ts'

type Example = { label: string; beats: number[][]; noteNames?: Record<number, string> }

const intervals = [4, 3, 7, 5, 2, 1, 0, 12, 9, 8, 11, 10, 6].flatMap(distance =>
  [60, 65].map(root => {
    const top = root + distance
    const together = distance === 0 ? [root] : [root, top]
    const end = intervalEndLabel(root, distance)
    return {
      label: (names[distance] || '纯一度') + ' · ' + noteLabel(root) + '–' + end,
      noteNames: { [top]: end.slice(0, -1) },
      beats: [[root], [top], [top], [root], together, together],
    }
  })
)

export const qualities: [string, number[]][] = [
  ['大三和弦', [0, 4, 7]], ['小三和弦', [0, 3, 7]],
  ['减三和弦', [0, 3, 6]], ['增三和弦', [0, 4, 8]],
  ['大七和弦', [0, 4, 7, 11]], ['属七和弦', [0, 4, 7, 10]], ['小七和弦', [0, 3, 7, 10]],
]
const chords = [60, 65].flatMap(root => qualities.map(([quality, offsets]) => {
  const chord = offsets.map(offset => root + offset)
  // 三和弦的五音沿用纯五度的字母，如 F 减三和弦的五音是 C♭。
  const fifth = intervalEndLabel(root, 7).slice(0, -1)
  const noteNames: Record<number, string> = {}
  offsets.forEach((offset, index) => {
    if (index === 2 && offset === 6) noteNames[chord[index]] = fifth + '♭'
    else if (index === 2 && offset === 8) noteNames[chord[index]] = fifth + '♯'
    else noteNames[chord[index]] = intervalEndLabel(root, offset).slice(0, -1)
  })
  return {
    label: quality + ' · 根音 ' + noteLabel(root),
    noteNames,
    beats: [chord, ...chord.map(note => [note]), chord],
  }
}))

const inversions = [[60, 64, 67], [57, 60, 64]].flatMap(chord =>
  ['原位', '第一转位', '第二转位'].map((name, i) => {
    const voicing = [...chord.slice(i), ...chord.slice(0, i).map(note => note + 12)]
    return {
      label: name + ' · ' + (chord[0] === 60 ? 'C 大三' : 'A 小三') + ' · 低音 ' + noteLabel(voicing[0]),
      beats: [chord, voicing, [voicing[0]], voicing],
    }
  })
)

// 独立低音弹根音，上方三个声部保持共同音并就近移动。
const tonic = [48, 60, 64, 67]
const subdominant = [53, 60, 65, 69]
const dominant = [55, 59, 62, 67]
const submediant = [57, 60, 64, 69]
const patterns: [string, number[][]][] = [
  ['I–V–vi–IV', [tonic, dominant, submediant, subdominant]],
  ['I–IV–V–I', [tonic, subdominant, dominant, tonic]],
]
const progressions = patterns.flatMap(([degrees, pattern]) => [0, 7].map(shift => {
  const voiced = pattern.map(chord => chord.map(note => note + shift))
  return {
    label: degrees + ' · ' + (shift === 0 ? 'C 大调' : 'G 大调'),
    beats: [...voiced, ...voiced.map(chord => [chord[0]]), ...voiced],
  }
}))

export const harmonySections: { title: string; examples: Example[] }[] = [
  { title: '音程', examples: intervals },
  { title: '和弦性质', examples: chords },
  { title: '三和弦转位', examples: inversions },
  { title: '和弦进行', examples: progressions },
]
