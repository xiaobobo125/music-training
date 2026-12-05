import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { answerKey, createRound, groupOf, groups, intervalEndLabel, modes, noteLabel, type Group, type Mode, type Verdict } from './engine/intervalGenerator.ts'
import { instruments, playNotes, stopSound, type Instrument } from './engine/audioEngine.ts'
import { readRounds, saveRound, summarize, type RecordEntry } from './services/storageService.ts'
import { Icon, WaveDisplay } from './components/Visual.tsx'
import { ContinuousTraining } from './components/ContinuousTraining.tsx'
import { HarmonyListening } from './components/HarmonyListening.tsx'
import { DailyPractice, practiceModules, type Practice } from './components/DailyPractice.tsx'
import './style.css'

type Page = 'home' | 'training' | 'stats' | 'result' | 'continuous' | 'harmony' | 'shuffle' | Practice
type Summary = ReturnType<typeof summarize>

function listeningPage(): Page {
  const practice = location.hash.slice(1)
  if (isPractice(practice)) return practice
  if (location.hash === '#shuffle') return 'shuffle'
  if (location.hash === '#harmony') return 'harmony'
  return location.hash === '#continuous' ? 'continuous' : 'home'
}

function isPractice(page: string): page is Practice {
  return Object.prototype.hasOwnProperty.call(practiceModules, page)
}

function isListening(page: Page) {
  return page === 'continuous' || page === 'harmony' || page === 'shuffle'
}

function GroupPicker({ group, choose }: { group: Group; choose: (m: Mode) => void }) {
  return <div className="group-picker" role="group" aria-label="训练类型">{(['interval', 'pitch'] as const).map(key =>
    <button key={key} aria-pressed={key === group} onClick={() => { if (key !== group) choose(groups[key].modes[0]) }}>{groups[key].name}</button>
  )}</div>
}

function Overview({ stats }: { stats: Summary }) {
  const items = [
    { icon: 'calendar', label: '今日训练', value: stats.today, unit: '轮' },
    { icon: 'pie', label: '历史正确率', value: stats.rate ?? '—', unit: stats.rate == null ? '' : '%' },
    { icon: 'fire', label: '连续答对', value: stats.streak, unit: '题' },
  ] as const
  return <section className="panel overview"><h2>训练概览</h2>
    {items.map(i => <div className="metric" key={i.label}><i className={'tile ' + i.icon}><Icon name={i.icon} /></i><span>{i.label}</span><b>{i.value}<small>{i.unit}</small></b></div>)}
  </section>
}

function Home({ mode, choose, instrument, chooseInstrument, start, stats }: {
  mode: Mode; choose: (m: Mode) => void; instrument: Instrument; chooseInstrument: (value: Instrument) => void
  start: () => void; stats: Summary
}) {
  const group = groupOf(mode)
  return <div className="home">
    <section className="home-title">
      <h1>{groups[group].name}训练</h1>
      <p>{group === 'pitch' ? '先听中央 C，再辨认第二个音的音名。' : '先听本题根音，再判断第二个音与它的距离。'}</p>
    </section>
    <div className="home-layout">
      <section className="modes">
        <div className="mode-heading">
          <h2>选择训练模式</h2>
          <GroupPicker group={group} choose={choose} />
        </div>
        <div className="mode-list" role="group" aria-label="训练模式">
          {groups[group].modes.map(m => <button key={m} className="mode" aria-pressed={mode === m} onClick={() => choose(m)}>
            <span className="radio" aria-hidden="true" />
            <span className="mode-text"><strong>{modes[m].name}</strong><small>{modes[m].description}</small></span>
            <span className="count">{modes[m].size} 题</span>
          </button>)}
        </div>
        <div className="training-actions">
          <label className="instrument-picker">训练音色
            <select value={instrument} onChange={e => chooseInstrument(e.target.value as Instrument)}>
              {Object.entries(instruments).map(([key, item]) => <option key={key} value={key}>{item.name}</option>)}
            </select>
          </label>
          <button className="primary start" onClick={start}><Icon name="play" size={16} />开始训练</button>
        </div>
      </section>
      <Overview stats={stats} />
    </div>
  </div>
}

function Statistics({ group, choose, stats }: { group: Group; choose: (m: Mode) => void; stats: Summary }) {
  const { rows } = stats
  return <><div className="page-title"><h1>训练统计</h1><GroupPicker group={group} choose={choose} /><p>累计答对 {stats.correct} 题，共作答 {stats.total} 题。</p></div>
    <div className="dashboard"><section className="panel"><h2>{group === 'pitch' ? '各音名正确率' : '各音程正确率'}</h2><div className="rates">{groups[group].options.map(n => {
      const c = stats.counts[n], pct = c.total ? Math.round(c.correct * 100 / c.total) : 0
      return <div className="rate" key={n}><span>{groups[group].labels[n]}</span><div className="track"><i style={{ width: pct + '%' }} /></div><small>{c.correct}/{c.total}</small><b>{c.total ? pct + '%' : '—'}</b></div>
    })}</div></section><Overview stats={stats} /></div>
    <section className="panel history"><h2>训练记录</h2>{rows.length === 0 ? <p>完成第一道题后，这里会显示训练记录。</p> :
      [...rows].sort((a, b) => b.answers[b.answers.length - 1].time - a.answers[a.answers.length - 1].time).map(row => <div className="history-row" key={row.id}><strong>{modes[row.mode].name}</strong><small>{new Date(row.answers[row.answers.length - 1].time).toLocaleString('zh-CN')}</small><span>已答 {row.answers.length}/{modes[row.mode].size} · {row.answers.filter(a => a.correct).length} 分</span></div>)}</section></>
}

function App() {
  const [page, setPage] = useState<Page>(listeningPage)
  const pageRef = useRef(page)
  pageRef.current = page
  const [mode, setMode] = useState<Mode>('basic')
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
    const followHash = () => { playId.current++; stopSound(); setPage(listeningPage()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', followHash)
    document.addEventListener('visibilitychange', hide)
    return () => { window.removeEventListener('storage', sync); window.removeEventListener('hashchange', followHash); document.removeEventListener('visibilitychange', hide); stopSound() }
  }, [])

  function navigate(to: Page) {
    playId.current++
    stopSound()
    const hash = isListening(to) || isPractice(to) ? '#' + to : ''
    if (location.hash !== hash) history.pushState(null, '', location.pathname + location.search + hash)
    setPage(to)
    window.scrollTo(0, 0)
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
    <nav aria-label="主导航"><button aria-current={page !== 'stats' && !isListening(page) ? 'page' : undefined} onClick={() => { if (page !== 'training') navigate('home') }}><Icon name="console" size={17} />训练台</button><button aria-current={page === 'continuous' ? 'page' : undefined} onClick={() => navigate('continuous')}>连续练耳</button><button aria-current={page === 'harmony' ? 'page' : undefined} onClick={() => navigate('harmony')}>音程与和弦</button><button aria-current={page === 'shuffle' ? 'page' : undefined} onClick={() => navigate('shuffle')}>随机连播</button><button aria-current={page === 'stats' ? 'page' : undefined} onClick={() => navigate('stats')}><Icon name="chart" size={17} />统计</button></nav></div></header>
    <main>{notice && <p role="alert">{notice}</p>}
      {page === 'home' && <Home mode={mode} choose={setMode} instrument={instrument} chooseInstrument={chooseInstrument} start={start} stats={stats} />}
      {page === 'home' && <section className="daily-modules"><h2>每日视唱练耳</h2><div>
        {(Object.keys(practiceModules) as Practice[]).map(key => <button className="mode" key={key} onClick={() => navigate(key)}>
          <span className="mode-text"><strong>{practiceModules[key]}</strong><small>{{ vocal: '用麦克风查看音准轨迹', rhythm: '听节奏，选出节奏谱', sight: '看简谱唱，再听示范' }[key]}</small></span><Icon name="arrow" size={17} /></button>)}
      </div></section>}
      {isPractice(page) && <DailyPractice key={page} module={page} goHome={() => navigate('home')} />}
      {page === 'home' && <div className="listening-entries">
        <button className="continuous-entry" onClick={() => navigate('continuous')}>进入连续练耳<Icon name="arrow" size={17} /></button>
        <button className="continuous-entry" onClick={() => navigate('harmony')}>进入音程与和弦<Icon name="arrow" size={17} /></button>
        <button className="continuous-entry" onClick={() => navigate('shuffle')}>进入随机连播<Icon name="arrow" size={17} /></button>
      </div>}
      {page === 'stats' && <Statistics group={group} choose={setMode} stats={stats} />}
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
