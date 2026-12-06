import { useEffect, useRef, useState } from 'react'
import { playScore, stopSound } from '../engine/audioEngine.ts'
import { names, noteLabel } from '../engine/intervalGenerator.ts'
import { detectPitch, heldInTune, pitchFeedback, secondsPerNote, type PitchPoint } from '../engine/vocalPitch.ts'
import { PitchChart } from './PitchChart.tsx'

export function VocalPractice({ complete }: { complete: () => void }) {
  const [targets, setTargets] = useState([48])
  const [construct, setConstruct] = useState<{ root: number; distance: number } | null>(null)
  const [points, setPoints] = useState<PitchPoint[]>([])
  const [reference, setReference] = useState<'playing' | 'ready' | 'failed'>('playing')
  const [mic, setMic] = useState<'connecting' | 'live' | 'failed'>('connecting')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const ctxRef = useRef<AudioContext | null>(null)
  const referenceId = useRef(0)
  const start = useRef<number | null>(null)
  const exercise = useRef({ targets, held: new Set<number>() })
  const onComplete = useRef(complete)
  onComplete.current = complete

  async function listen(notes: number[], newExercise = false, referenceNotes = notes) {
    const id = ++referenceId.current
    if (newExercise) exercise.current = { targets: notes, held: new Set<number>() }
    setTargets(notes)
    start.current = null
    setPoints([])
    setReference('playing')
    // 用户主动点键时，也可恢复浏览器暂缓启动的音频环境。
    void ctxRef.current?.resume().catch(() => {})
    try {
      await playScore(referenceNotes.map(key => ({ key, at: 0 })))
      if (id !== referenceId.current) return
      setReference('ready')
      start.current = performance.now()
    } catch {
      if (id === referenceId.current) setReference('failed')
    }
  }

  useEffect(() => {
    void listen(exercise.current.targets)
    return () => { referenceId.current++; stopSound() }
  }, [])

  useEffect(() => {
    let disposed = false
    let ctx: AudioContext | undefined
    let media: MediaStream | undefined
    let timer: number | undefined
    function close() {
      window.clearInterval(timer)
      media?.getTracks().forEach(track => track.stop())
      if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {})
      ctxRef.current = null
    }
    async function connect() {
      setError('')
      setMic('connecting')
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('请通过 HTTPS 或本机 localhost 打开，以使用麦克风。')
        ctx = new AudioContext()
        ctxRef.current = ctx
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
        if (disposed) { stream.getTracks().forEach(track => track.stop()); return }
        media = stream
        media.getAudioTracks()[0].onended = () => {
          if (!disposed) { close(); setMic('failed'); setError('麦克风已断开，连接设备后可重试。') }
        }
        await ctx.resume()
        if (disposed || ctx.state !== 'running') return
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 4096
        ctx.createMediaStreamSource(media).connect(analyser)
        const samples = new Float32Array(analyser.fftSize)
        const rate = ctx.sampleRate
        let history: PitchPoint[] = []
        let origin: number | null = null
        if (start.current !== null) start.current = performance.now()
        setMic('live')
        timer = window.setInterval(() => {
          if (start.current === null) return
          if (origin !== start.current) { history = []; origin = start.current }
          const time = (performance.now() - origin) / 1000
          analyser.getFloatTimeDomainData(samples)
          history = history.filter(point => point.time >= time - 2 * secondsPerNote)
          history.push({ time, pitch: detectPitch(samples, rate) })
          setPoints(history)
          const { targets: notes, held } = exercise.current
          const segment = Math.floor(time / secondsPerNote)
          const target = notes[segment % notes.length]
          const from = notes.length === 1 ? Math.max(0, time - 1) : segment * secondsPerNote
          if (!held.has(target) && heldInTune(history, target, from)) {
            held.add(target)
            if (held.size === notes.length) onComplete.current()
          }
        }, 50)
      } catch (cause) {
        if (disposed) return
        close()
        setMic('failed')
        setError(cause instanceof DOMException && cause.name === 'NotAllowedError'
          ? '请在浏览器的网站设置中允许麦克风，然后重试。'
          : !navigator.mediaDevices?.getUserMedia ? '请通过 HTTPS 或本机 localhost 打开，以使用麦克风。' : '麦克风未能启动，请检查输入设备后重试。')
      }
    }
    void connect()
    return () => { disposed = true; close() }
  }, [attempt])

  const pair = targets.length === 2
  const distance = pair ? targets[1] - targets[0] : 4
  function select(root: number) {
    if (construct) {
      const bounded = Math.min(84 - construct.distance, root)
      setConstruct({ ...construct, root: bounded })
      void listen([bounded + construct.distance], bounded !== construct.root, [bounded])
      return
    }
    void listen(pair ? [root, root + distance] : [root], root !== targets[0])
  }
  function next() {
    const choices = [48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67].filter(key => key !== targets[0])
    const key = choices[Math.floor(Math.random() * choices.length)]
    if (construct) {
      const distance = [2, 3, 4, 5, 7][Math.floor(Math.random() * 5)]
      setConstruct({ root: key, distance })
      void listen([key + distance], true, [key])
      return
    }
    void listen(pair ? [key, key + [3, 4, 7][Math.floor(Math.random() * 3)]] : [key], true)
  }
  const last = points[points.length - 1]
  const target = targets[Math.floor((last?.time ?? 0) / secondsPerNote) % targets.length]
  const current = mic === 'live' && reference === 'ready' ? last?.pitch ?? null : null
  return <>
    <p>听完参考音即可跟唱。点击琴键换音，黄色曲线会持续显示你的音高。</p>
    <div className="group-picker">{['单音模唱', '和声音程模唱', '给定根音构唱'].map((label, i) => <button key={label} aria-pressed={(construct ? 2 : Number(pair)) === i} onClick={() => {
      if ((construct ? 2 : Number(pair)) === i) return
      const root = Math.min(targets[0], 80)
      if (i === 2) {
        setConstruct({ root, distance: 4 })
        void listen([root + 4], true, [root])
        return
      }
      setConstruct(null)
      void listen(i ? [root, root + 4] : [targets[0]], true)
    }}>{label}</button>)}</div>
    <h2>{construct ? '从 ' + noteLabel(construct.root) + ' 向上唱' + names[construct.distance] : '目标音　' + targets.map(noteLabel).join(' → ')}</h2>
    {pair && <p>参考音同时响，跟唱时每四秒在低音与高音之间交替。</p>}
    <PitchChart targets={targets} points={points} current={current} select={select} />
    <div className="pitch-reading" role="status">{reference === 'playing' ? '正在播放参考音' : reference === 'failed' ? '请点重听参考音' : mic === 'connecting' ? '正在连接麦克风…' : mic === 'failed' ? '麦克风未连接' : '请唱 ' + noteLabel(target)}
      {mic === 'live' && reference === 'ready' && <strong>{current === null ? '等待稳定人声' : noteLabel(Math.round(current)) + ' · ' + pitchFeedback(current, target)}</strong>}
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="practice-actions">
      <button className="continuous-entry" onClick={() => void listen(targets, false, construct ? [construct.root] : targets)}>重听参考音</button>
      {construct && <button className="continuous-entry" disabled={!exercise.current.held.has(target)} onClick={() => void listen(targets)}>听目标音核对</button>}
      {mic === 'failed' && <button className="continuous-entry" onClick={() => setAttempt(n => n + 1)}>重新连接麦克风</button>}
      <button className="back" onClick={next}>换一题</button>
    </div>
  </>
}
