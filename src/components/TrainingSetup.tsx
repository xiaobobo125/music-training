import { groupOf, groups, modes, type Mode } from '../engine/intervalGenerator.ts'
import { instruments, type Instrument } from '../engine/audioEngine.ts'
import { Icon } from './Visual.tsx'

export function TrainingSetup({ mode, choose, instrument, chooseInstrument, start, goHome }: {
  mode: Mode; choose: (mode: Mode) => void; instrument: Instrument; chooseInstrument: (instrument: Instrument) => void
  start: () => void; goHome: () => void
}) {
  const group = groupOf(mode)
  return <section className="setup-page">
    <button className="back" onClick={goHome}><Icon name="back" size={16} />返回训练台</button>
    <div className="page-title">
      <h1>{groups[group].name}</h1>
      <p>{group === 'pitch' ? '先听中央 C，再辨认第二个音的音名。' : '先听本题根音，再判断第二个音与它的距离。'}</p>
    </div>
    <div className="modes">
      <div className="mode-heading"><h2>选择训练模式</h2></div>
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
    </div>
  </section>
}
