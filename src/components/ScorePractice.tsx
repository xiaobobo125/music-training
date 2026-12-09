import { useEffect, useRef, useState } from 'react'
import { playScore, stopSound } from '../engine/audioEngine.ts'
import { defaultTempo, semitones } from '../engine/listening.ts'

const rhythmSets = [
  [[1, 1, 1, 1], [1, .5, .5, 1, 1], [.5, .5, 1, 1, 1], [1, 1, .5, .5, 1]],
  [[1, .25, .25, .25, .25, 1, 1], [1, .75, .25, 1, 1], [1, .25, .75, 1, 1], [1, .5, 1, .5, 1]],
]
const symbols: Record<number, string> = { 1: '♩', .5: '♪', .25: '𝅘𝅥𝅯', .75: '♪·' }
const durations: Record<number, string> = { 1: '四分', .5: '八分', .25: '十六分', .75: '附点八分' }
const melodies = [
  [1, 2, 3, 2, 1, 0, 0, 0], [3, 2, 1, 2, 3, 0, 2, 0],
  [5, 4, 3, 2, 1, 2, 3, 0], [1, 3, 5, 3, 2, 0, 1, 0],
  [5, 3, 4, 2, 3, 1, 2, 0], [1, 4, 3, 5, 3, 0, 1, 0],
]
function another(previous: number, count: number) {
  return (previous + 1 + Math.floor(Math.random() * (count - 1))) % count
}

export function ScorePractice({ rhythm, complete }: { rhythm: boolean; complete: (correct?: boolean) => void }) {
  const [level, setLevel] = useState(0)
  const [index, setIndex] = useState(() => rhythm ? Math.floor(Math.random() * 4) : 0)
  const [bpm, setBpm] = useState(defaultTempo)
  const [heard, setHeard] = useState(false)
  const [choice, setChoice] = useState<number | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState('')
  const version = useRef(0)
  useEffect(() => () => { version.current++; stopSound() }, [])
  const patterns = rhythmSets[level]
  const phrase = melodies[index]
  const beat = 60 / bpm
  type Event = Parameters<typeof playScore>[0][number]
  function countIn(): Event[] {
    return [0, 1, 2, 3].map(i => ({ key: i === 0 ? 81 : 76, at: i * beat, duration: .065 }))
  }
  function rhythmScore(n: number) {
    let at = 4 * beat
    const notes = patterns[n].map(value => {
      const note = { key: 60, at, duration: value * beat * .86 }
      at += value * beat
      return note
    })
    return [...countIn(), ...notes]
  }
  async function play(notes: Event[], after?: () => void) {
    const id = ++version.current
    setPlaying(true)
    setError('')
    try {
      await playScore(notes)
      if (id === version.current) after?.()
    } catch { if (id === version.current) setError('播放中断，请重新播放。') }
    if (id === version.current) setPlaying(false)
  }
  function next() {
    setIndex(another(index, rhythm ? patterns.length : melodies.length))
    setHeard(false)
    setRevealed(false)
    setChoice(null)
    setError('')
  }
  function demo() {
    const notes = countIn()
    phrase.forEach((degree, i) => {
      if (!degree) return
      let length = 1
      while (phrase[i + length] === 0) length++
      notes.push({ key: 60 + semitones[degree - 1], at: (4 + i) * beat, duration: length * beat * .95 })
    })
    void play(notes, () => {
      if (!revealed) complete()
      setRevealed(true)
    })
  }
  return <>
    <p>{rhythm ? '先听四拍预备拍，再听一小节节奏，选出对应的节奏谱。' : '先听起音与四拍预备拍，再独立唱两小节。唱完后听示范核对。'}</p>
    <div className="practice-actions">
      <label className="instrument-picker">速度<select disabled={playing} value={bpm} onChange={e => setBpm(Number(e.target.value))}>
        {[52, 60, 72, 84].map(n => <option key={n} value={n}>{n} 拍／分</option>)}</select></label>
      {rhythm && <label className="instrument-picker">节奏范围<select disabled={playing} value={level} onChange={e => { setLevel(Number(e.target.value)); next() }}>
        <option value={0}>四分与八分</option><option value={1}>十六分、附点与切分</option></select></label>}
    </div>
    {rhythm ? <>
      <button className="primary start" disabled={playing} onClick={() => play(rhythmScore(index), () => setHeard(true))}>{playing ? '正在播放' : heard ? '重听题目' : '听节奏'}</button>
      <div className="rhythm-options">{patterns.map((pattern, i) => <button key={i} disabled={!heard || playing || choice !== null}
        className={choice !== null && i === index ? 'correct' : choice === i ? 'incorrect' : ''} onClick={() => { setChoice(i); complete(i === index) }}>
        <strong aria-hidden="true">{pattern.map(v => symbols[v]).join('　')}</strong><small>{pattern.map(v => durations[v]).join(' · ')}</small></button>)}</div>
      {choice !== null && <div className="practice-actions"><strong role="status">{choice === index ? '回答正确' : '再听一遍，对照两条节奏。'}</strong>
        {choice !== index && <button className="continuous-entry" disabled={playing} onClick={() => play(rhythmScore(choice))}>听我的选择</button>}
        <button className="continuous-entry" disabled={playing} onClick={() => play(rhythmScore(index))}>听正确节奏</button></div>}
    </> : <>
      <div className="sight-score" aria-label="视唱简谱"><small>1 = C　4/4 拍</small>
        <div>{[0, 4].map(start => <span key={start}>{phrase.slice(start, start + 4).map(n => n || '—').join('　')}</span>)}</div></div>
      <div className="practice-actions"><button className="primary start" disabled={playing} onClick={() => {
        const intro = [{ key: 60 + semitones[phrase[0] - 1], at: 0 }, ...countIn().map(n => ({ ...n, at: n.at + beat }))]
        void play(intro, () => setHeard(true))
      }}>{playing ? '正在播放' : '听起音和预备拍'}</button>
        <button className="continuous-entry" disabled={playing || !heard} onClick={demo}>听完整示范</button></div>
      {revealed && <p role="status">已完成本条视唱，可减慢速度再唱一遍。</p>}
    </>}
    {error && <p role="alert">{error}</p>}
    <button className="back" disabled={playing} onClick={next}>换一题 →</button>
  </>
}
