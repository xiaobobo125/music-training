import { useEffect, useRef, useState } from 'react'
import pianoUrl from '../engine/piano.wav?url'
import { defaultTempo, letters, makeLesson, renderLesson, sampleRate, semitones } from '../engine/listening.ts'
import { Icon } from './Visual.tsx'

const lesson = makeLesson()

async function loadPiano() {
  const response = await fetch(pianoUrl)
  if (!response.ok) throw new Error('钢琴音色加载失败')
  const decoder = new OfflineAudioContext(1, 1, sampleRate)
  const buffer = await decoder.decodeAudioData(await response.arrayBuffer())
  const samples = buffer.getChannelData(0)
  // 采样从 C3 开始，每个半音占半秒，中央 C 位于第十三格。
  return semitones.map(n => samples.subarray((12 + n) * sampleRate / 2, (13 + n) * sampleRate / 2))
}

export function ContinuousTraining({ goHome }: { goHome: () => void }) {
  const player = useRef<HTMLAudioElement>(null)
  const track = useRef<{ url: string; tempo: number } | null>(null)
  const [sounds, setSounds] = useState<Awaited<ReturnType<typeof loadPiano>>>()
  const [attempt, setAttempt] = useState(0)
  const [tempo, setTempo] = useState(defaultTempo)
  const [draft, setDraft] = useState(String(defaultTempo))
  const [running, setRunning] = useState(false)
  const [beat, setBeat] = useState(-1)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setError('')
    loadPiano().then(result => { if (active) setSounds(result) })
      .catch(() => { if (active) setError('无法载入音色，请重试。') })
    const audio = player.current!
    return () => {
      active = false
      audio.pause()
      if (track.current) URL.revokeObjectURL(track.current.url)
      track.current = null
    }
  }, [attempt])

  function commitTempo() {
    const parsed = Number(draft)
    const value = draft.trim() && Number.isFinite(parsed) ? Math.max(40, Math.min(180, Math.round(parsed))) : tempo
    setDraft(String(value))
    setTempo(value)
    if (track.current && player.current) player.current.playbackRate = value / track.current.tempo
    return value
  }

  function reset() {
    const audio = player.current!
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
    if (track.current) URL.revokeObjectURL(track.current.url)
    track.current = null
    setRunning(false)
    setBeat(-1)
    setError('')
  }

  async function start() {
    if (!sounds) return
    const audio = player.current!
    const bpm = commitTempo()
    setError('')
    try {
      if (!track.current) {
        // 保留双向调速余量，使任意两档之间切换都在媒体播放器的有声范围内。
        const baseTempo = Math.max(48, Math.min(140, bpm))
        const url = URL.createObjectURL(new Blob([renderLesson(lesson, sounds, baseTempo)], { type: 'audio/wav' }))
        track.current = { url, tempo: baseTempo }
        audio.src = url
      }
      audio.preservesPitch = true
      audio.playbackRate = bpm / track.current.tempo
      await audio.play()
    }
    catch (cause) { if ((cause as Error).name !== 'AbortError') setError('播放中断，请再点一次播放。') }
  }

  function sync() {
    const audio = player.current!
    if (!track.current) return
    setBeat(Math.min(lesson.length - 1, Math.floor(audio.currentTime * track.current.tempo / 60)))
  }

  const current = lesson[Math.max(0, beat)]
  return <section className="panel continuous">
    <div className="exercise-top"><button className="back" onClick={goHome}><Icon name="back" size={16} />返回训练台</button></div>
    <h1>连续练耳</h1>
    <p className="continuous-intro">钢琴每拍弹一个音，每组连弹两遍。末音从中央 C 逐级升到高音 C，下一轮开头多一个音。</p>
    <div className="continuous-status">
      <strong>{track.current ? `第 ${current.phrase.length - 1} 轮 · 第 ${current.repeat} 遍` : '准备播放'}</strong>
      <div className="phrase-notes" aria-label="当前乐句">{current.phrase.map((degree, i) =>
        <span key={i} aria-current={running && i === current.index ? 'true' : undefined}>{letters[degree]}</span>)}</div>
    </div>
    <div className="continuous-settings">
      <label>速度（BPM）<input type="number" min="40" max="180" inputMode="numeric" value={draft}
        onChange={e => setDraft(e.target.value)} onBlur={commitTempo}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} /></label>
    </div>
    <audio ref={player} loop onTimeUpdate={sync} onPlay={() => setRunning(true)} onPause={() => setRunning(false)}
      onError={() => { if (track.current) setError('无法播放当前音轨，请重新开始。') }} />
    {error && <p role="alert">{error}</p>}
    {!sounds && error ? <button className="primary" onClick={() => setAttempt(n => n + 1)}>重新载入音色</button> :
      <button className="primary" disabled={!sounds} onClick={() => running ? player.current?.pause() : void start()}>
        {!sounds ? '正在载入音色…' : running ? '暂停' : track.current ? '继续播放' : '开始播放'}</button>}
    {track.current && <button className="back" onClick={reset}>结束本次播放</button>}
    <p className="continuous-note">第八轮结束后，自动从 C、C 重新开始。</p>
  </section>
}
