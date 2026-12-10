import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { answerKey, createRound, groupOf, groups, intervalEndLabel, modes, noteLabel, type Mode, type Verdict } from './engine/intervalGenerator.ts'
import { instruments, playNotes, stopSound, type Instrument } from './engine/audioEngine.ts'
import { readRounds, saveRound, summarize, type RecordEntry } from './services/storageService.ts'
import { Icon, WaveDisplay } from './components/Visual.tsx'
import { ContinuousTraining } from './components/ContinuousTraining.tsx'
import { HarmonyListening } from './components/HarmonyListening.tsx'
import { DailyPractice, practiceModules, type Practice } from './components/DailyPractice.tsx'
import { Statistics } from './components/Statistics.tsx'
import { TrainingHub, type TrainingEntry } from './components/TrainingHub.tsx'
import { TrainingSetup } from './components/TrainingSetup.tsx'
import { CourseLinks, CoursePractice, CourseStatistics, isCoursePage, type CoursePage } from './components/CoursePractice.tsx'
import './style.css'

type Page = 'home' | 'training' | 'result' | 'stats' | TrainingEntry | CoursePage

function pageFromHash(): Page {
  const page = location.hash.slice(1)
  if (isCoursePage(page)) return page
  if (page === 'stats' || page === 'interval' || page === 'pitch' || isListening(page) || isPractice(page)) return page
  return 'home'
}

function isPractice(page: string): page is Practice {
  return Object.prototype.hasOwnProperty.call(practiceModules, page)
}

function isListening(page: string): page is 'continuous' | 'harmony' | 'shuffle' {
  return page === 'continuous' || page === 'harmony' || page === 'shuffle'
}

function App() {
  const [page, setPage] = useState<Page>(pageFromHash)
  const pageRef = useRef(page)
  pageRef.current = page
  const [mode, setMode] = useState<Mode>(page === 'pitch' ? groups.pitch.modes[0] : groups.interval.modes[0])
  const [instrument, setInstrument] = useState<Instrument>(() => {
    try {
      const saved = localStorage.getItem('yinchang.instrument')
      if (saved && Object.prototype.hasOwnProperty.call(instruments, saved)) return saved as Instrument
    } catch { /* 浏览器禁用存储时仍可训练。 */ }
    return 'piano'
  })
  const [notice, setNotice] = useState('')
  const [rows, setRows] = useState<RecordEntry[]>(() => {
    try { return readRounds() } catch { return [] }
  })
  const group = groupOf(mode)
  const isPitch = group === 'pitch'
  const { labels } = groups[group]
  const stats = summarize(rows, new Date(), group)
  const round = useRef<ReturnType<typeof createRound> | null>(null)
  const record = useRef<RecordEntry | null>(null)
  const playId = useRef(0)
  const [number, setNumber] = useState(1)
  const [feedback, setFeedback] = useState<(Verdict & { choice: number }) | null>(null)
  const [audio, setAudio] = useState<'playing' | 'reference' | 'ready' | 'failed'>('playing')
  const busy = audio === 'playing' || audio === 'reference'
  const config = modes[mode]

  useEffect(() => {
    const sync = () => {
      try { setRows(readRounds()) } catch { setNotice('浏览器无法读取训练记录。') }
    }
    sync()
    window.addEventListener('storage', sync)
    const hide = () => { if (document.hidden && !isListening(pageRef.current)) stopSound() }
    const followHash = () => showPage(pageFromHash())
    window.addEventListener('hashchange', followHash)
    document.addEventListener('visibilitychange', hide)
    return () => { window.removeEventListener('storage', sync); window.removeEventListener('hashchange', followHash); document.removeEventListener('visibilitychange', hide); stopSound() }
  }, [])

  function showPage(to: Page) {
    playId.current++
    stopSound()
    if (to === 'interval' || to === 'pitch') {
      setMode(previous => groupOf(previous) === to ? previous : groups[to].modes[0])
    }
    setPage(to)
    window.scrollTo(0, 0)
  }
  function navigate(to: Page) {
    if (to !== 'training' && to !== 'result') {
      const hash = to === 'home' ? '' : '#' + to
      if (location.hash !== hash) history.pushState(null, '', location.pathname + location.search + hash)
    }
    showPage(to)
  }
  function chooseInstrument(value: Instrument) {
    setInstrument(value)
    try { localStorage.setItem('yinchang.instrument', value) }
    catch { setNotice('浏览器无法保存音色选择，本次训练仍会使用所选音色。') }
  }
  async function listen(referenceOnly = false) {
    const id = ++playId.current
    setAudio(referenceOnly ? 'reference' : 'playing')
    try {
      const play = (first: number, second?: number) => playNotes(first, second, instrument)
      if (referenceOnly) await play(round.current!.reference)
      else await round.current!.play(play)
      if (id === playId.current) setAudio('ready')
    } catch {
      if (id === playId.current) setAudio('failed')
    }
  }
  function start() {
    navigate('training')
    round.current = createRound(mode, stats.counts, stats.last && answerKey(stats.last))
    record.current = { id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2), mode, answers: [] }
    setNumber(1)
    setFeedback(null)
    void listen()
  }
  function submit(choice: number) {
    if (audio !== 'ready') return
    const result = round.current!.grade(choice)
    if (!result) return
    const row = record.current!
    const updated = { ...row, answers: [...row.answers, { ...result, time: Date.now() }] }
    record.current = updated
    setFeedback({ ...result, choice })
    setRows(all => [...all.filter(r => r.id !== updated.id), updated])
    try { saveRound(updated) } catch { setNotice('浏览器无法保存训练记录，本次成绩仅在当前页面可见。') }
  }
  function next() {
    if (number === config.size) { navigate('result'); return }
    if (!round.current!.next()) return
    setFeedback(null)
    setNumber(n => n + 1)
    void listen()
  }
  const score = record.current?.answers.filter(a => a.correct).length ?? 0
  return <><header><div className="header-inner"><div className="brand"><i><Icon name="wave" size={24} /></i>音场<span>听力工作室</span></div>
    <nav aria-label="主导航">
      <button aria-current={page !== 'stats' ? 'page' : undefined} onClick={() => navigate('home')}><Icon name="console" size={17} />训练台</button>
      <button aria-current={page === 'stats' ? 'page' : undefined} onClick={() => navigate('stats')}><Icon name="chart" size={17} />训练统计</button>
    </nav></div></header>
    <main>{notice && <p role="alert">{notice}</p>}
      {page === 'home' && <TrainingHub open={navigate} />}
      {isCoursePage(page) && <CoursePractice key={page} page={page} />}
      {(page === 'interval' || page === 'pitch') && <TrainingSetup mode={mode} choose={setMode} instrument={instrument}
        chooseInstrument={chooseInstrument} start={start} goHome={() => navigate('home')} />}
      {isPractice(page) && <DailyPractice key={page} module={page} goHome={() => navigate('home')} />}
      {page === 'interval' && <CourseLinks items={['direction', 'simultaneous', 'written', 'melody']} />}
      {page === 'pitch' && <CourseLinks items={['keys', 'staff', 'scales']} />}
      {page === 'rhythm' && <CourseLinks items={['beats', 'rhythmRead', 'transcription']} />}
      {page === 'sight' && <CourseLinks items={['transpose', 'staff']} />}
      {page === 'harmony' && <CourseLinks items={['quality', 'inversion', 'structure', 'chordConstruction', 'chordRecognition', 'diatonicChords', 'intervalRelations', 'cadence', 'arranging']} />}
      {page === 'stats' && <Statistics group={group} choose={setMode} stats={stats} />}
      {page === 'stats' && <CourseStatistics />}
      {page === 'continuous' && <ContinuousTraining goHome={() => navigate('home')} />}
      {(page === 'harmony' || page === 'shuffle') && <HarmonyListening key={page} shuffle={page === 'shuffle'} goHome={() => navigate('home')} />}
      {page === 'training' && <section className="panel exercise">
        <div className="exercise-top"><button className="back" onClick={() => navigate('home')}><Icon name="back" size={16} />结束本轮</button><span>{groups[group].name} · {config.name}</span></div>
        <h1>第 {String(number).padStart(2, '0')} 题 <small>/ {config.size}</small></h1>
        <progress aria-label="已答题数" value={number - 1 + Number(!!feedback)} max={config.size} />
        <div className="reference-row"><strong>{isPitch ? '参考音' : '本题根音'} <b>{noteLabel(round.current!.reference)}</b></strong><button className="back" disabled={audio !== 'ready'} onClick={() => void listen(true)}><Icon name="headphones" size={16} />{audio === 'reference' ? '正在播放参考音' : '听参考音'}</button></div>
        <div className="listen"><WaveDisplay /><button className="listen-btn" disabled={busy} onClick={() => void listen()}><Icon name={audio === 'playing' ? 'wave' : 'replay'} />{audio === 'playing' ? '正在播放' : '重播题目'}</button></div>
        {audio === 'failed' && <p role="alert">播放已中断，请点击“重播题目”。</p>}
        <h2>{isPitch ? '第二个音的音名是什么？' : '从根音到第二个音，是哪个音程？'}</h2>
        <div className="options">{config.options.map(n => <button key={n} disabled={audio !== 'ready' || !!feedback} className={feedback && answerKey(feedback) === n ? 'right' : feedback?.choice === n ? 'wrong' : ''} onClick={() => submit(n)}>{labels[n]}</button>)}</div>
        {feedback && <div className="feedback" role="status"><strong>{feedback.correct ? '回答正确' : '回答错误'} · {feedback.correct ? '+1' : '0'} 分</strong>
          <span>{'interval' in feedback
            ? `${noteLabel(round.current!.reference)} → ${intervalEndLabel(round.current!.reference, feedback.interval)}（${labels[feedback.interval]}）`
            : `正确音名为${labels[feedback.pitch]}`}</span>
          <button className="primary" onClick={next}>{number === config.size ? '查看本轮成绩' : '下一题'}<Icon name="arrow" size={17} /></button></div>}
      </section>}
      {page === 'result' && <section className="panel result"><i className="tile basic"><Icon name="check" /></i><h1>本轮训练完成</h1><p>{config.name} · 共 {config.size} 题</p><div className="score">{score}<small> / {config.size} 分</small></div><p>本轮正确率 {Math.round(score * 100 / config.size)}%</p><button className="primary" onClick={start}><Icon name="play" size={17} />再练一轮</button><button className="back" onClick={() => navigate('home')}>返回训练台</button></section>}
      <footer><Icon name="lock" size={14} />训练记录保存在此设备</footer>
    </main></>
}

createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register('./sw.js').catch(() => {}) })
}
