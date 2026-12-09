import { useEffect, useRef, useState } from 'react'
import pianoUrl from '../engine/piano.wav?url'
import cueUrl from '../engine/harmony-cues.wav?url'
import noteCueUrl from '../engine/note-cues.wav?url'
import { harmonySections } from '../engine/harmony.ts'
import { renderHarmony } from '../engine/harmonyAudio.ts'
import { createShuffleState, renderShuffle } from '../engine/shuffle.ts'
import { defaultTempo, sampleRate } from '../engine/listening.ts'
import { Icon } from './Visual.tsx'

const descriptions = [
  '先听上行，再听下行，最后听两个音同时响。同一音程会换一个起音再弹。',
  '先听完整和弦，再依次听它的组成音，最后回到齐奏。',
  '先听原位和弦，再听指定排列、单独的低音，以及同一排列的齐奏。',
  '先听四个和弦，再听它们的低音，最后听完整进行。同一进行会移调重弹。',
]

async function loadSamples(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('音频素材加载失败')
  const decoder = new OfflineAudioContext(1, 1, sampleRate)
  return (await decoder.decodeAudioData(await response.arrayBuffer())).getChannelData(0)
}

type Marker = ReturnType<typeof renderHarmony>['markers'][number] | ReturnType<typeof renderShuffle>['markers'][number]

export function HarmonyListening({ goHome, shuffle = false }: { goHome: () => void; shuffle?: boolean }) {
  const player = useRef<HTMLAudioElement>(null)
  const track = useRef<{ url: string; tempo: number; markers: Marker[] } | null>(null)
  const nextRound = useRef<ReturnType<typeof renderShuffle> | null>(null)
  const [fixedFirst] = useState(() => shuffle && Math.random() < .5)
  const [shuffleState] = useState(() => shuffle ? createShuffleState() : undefined)
  const [sounds, setSounds] = useState<Float32Array[]>()
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState('')
  const [tempo, setTempo] = useState(defaultTempo)
  const [draft, setDraft] = useState(String(defaultTempo))
  const [position, setPosition] = useState({ section: 0, example: 0 })
  const [shuffleLabel, setShuffleLabel] = useState('准备播放')
  const [running, setRunning] = useState(false)
  const pendingSeek = useRef<number | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const audio = player.current!
    setError('')
    Promise.all([loadSamples(pianoUrl, controller.signal), loadSamples(shuffle ? noteCueUrl : cueUrl, controller.signal)])
      .then(result => { if (!controller.signal.aborted) setSounds(result) })
      .catch(() => { if (!controller.signal.aborted) setError('无法载入音频，请重试。') })
    return () => {
      controller.abort()
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      if (track.current) URL.revokeObjectURL(track.current.url)
      track.current = null
      nextRound.current = null
    }
  }, [attempt, shuffle])

  function commitTempo() {
    const parsed = Number(draft)
    const value = draft.trim() && Number.isFinite(parsed) ? Math.max(40, Math.min(180, Math.round(parsed))) : tempo
    setTempo(value)
    setDraft(String(value))
    if (track.current) player.current!.playbackRate = value / track.current.tempo
    return value
  }

  function selectSection(section: number) {
    setPosition({ section, example: 0 })
    const marker = track.current?.markers.find(item => 'section' in item && item.section === section)
    if (!marker) return
    if (player.current!.readyState > 0) player.current!.currentTime = marker.time
    else pendingSeek.current = marker.time
  }

  async function play(bpm: number, advance = false) {
    if (!sounds) return
    const audio = player.current!
    setError('')
    try {
      if (!track.current || audio.error || advance) {
        const previous = track.current
        const base = previous?.tempo ?? Math.max(48, Math.min(140, bpm))
        const { wav, markers } = shuffle
          ? (nextRound.current ?? renderShuffle(sounds[0], sounds[1], base, fixedFirst, shuffleState))
          : renderHarmony(sounds[0], sounds[1], base)
        nextRound.current = null
        const url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }))
        track.current = { url, markers, tempo: base }
        const first = markers[0]
        if ('label' in first) setShuffleLabel(first.label)
        pendingSeek.current = shuffle ? 0 : markers.find(mark => 'section' in mark && mark.section === position.section && mark.example === position.example)!.time
        audio.src = url
        if (previous) URL.revokeObjectURL(previous.url)
      }
      audio.preservesPitch = true
      audio.defaultPlaybackRate = bpm / track.current.tempo
      audio.playbackRate = audio.defaultPlaybackRate
      await audio.play()
    } catch (cause) {
      if ((cause as Error).name !== 'AbortError') setError('无法播放，请再点一次播放。')
    }
  }

  function sync() {
    if (!track.current || pendingSeek.current !== null) return
    const time = player.current!.currentTime
    let active = track.current.markers[0]
    for (const mark of track.current.markers) {
      if (mark.time > time + .001) break
      active = mark
    }
    if ('label' in active) setShuffleLabel(active.label)
    else if (active.section !== position.section || active.example !== position.example) setPosition(active)
  }

  const section = harmonySections[position.section]
  return <section className="panel continuous">
    <div className="exercise-top"><button className="back" onClick={goHome}><Icon name="back" size={16} />返回训练台</button></div>
    <h1>{shuffle ? '随机连播' : '音程与和弦'}</h1>
    <p className="continuous-intro">{shuffle ? '钢琴先弹单音，读出音名，再弹一次。和弦齐奏时听钢琴，各段自动切换。' : '每组先报名称，再听钢琴。四个章节依次播放，听完自动循环。'}</p>
    <div className="continuous-settings">
      {!shuffle && <label>跳到章节<select value={position.section} onChange={e => selectSection(Number(e.target.value))}>
        {harmonySections.map((item, i) => <option key={item.title} value={i}>{item.title}</option>)}</select></label>}
      <label>速度（BPM）<input type="number" min="40" max="180" inputMode="numeric" value={draft}
        onChange={e => setDraft(e.target.value)} onBlur={commitTempo}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} /></label>
    </div>
    <div className="continuous-status harmony-status">
      {shuffle ? <strong>{shuffleLabel}</strong> : <>
      <small>{section.title} · 第 {position.example + 1} / {section.examples.length} 组</small>
      <strong>{section.examples[position.example].label}</strong>
      <p>{descriptions[position.section]}</p>
      </>}
    </div>
    <audio ref={player} loop={!shuffle} onTimeUpdate={sync} onSeeked={sync}
      onPlaying={() => {
        if (shuffle && sounds && track.current && !nextRound.current)
          nextRound.current = renderShuffle(sounds[0], sounds[1], track.current.tempo, fixedFirst, shuffleState)
      }}
      onEnded={() => { if (shuffle && player.current?.ended) void play(tempo, true) }}
      onLoadedMetadata={() => {
        if (pendingSeek.current !== null) player.current!.currentTime = pendingSeek.current
        pendingSeek.current = null
      }}
      onPlay={() => setRunning(true)} onPause={() => setRunning(false)}
      onError={() => { if (track.current) setError('播放中断，请重新播放。') }} />
    {error && <p role="alert">{error}</p>}
    {!sounds && error ? <button className="primary" onClick={() => setAttempt(n => n + 1)}>重新载入音频</button> :
      <button className="primary" disabled={!sounds} onClick={() => running ? player.current?.pause() : void play(commitTempo())}>
        {!sounds ? '正在载入音频…' : running ? '暂停' : track.current ? '继续播放' : '开始播放'}</button>}
  </section>
}
