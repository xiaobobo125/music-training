import { groups, modes, type Group, type Mode } from '../engine/intervalGenerator.ts'
import type { summarize } from '../services/storageService.ts'
import { Icon } from './Visual.tsx'

type Summary = ReturnType<typeof summarize>

function Overview({ stats }: { stats: Summary }) {
  const items = [
    { icon: 'calendar', label: '今日训练', value: stats.today, unit: '轮' },
    { icon: 'pie', label: '历史正确率', value: stats.rate ?? '—', unit: stats.rate == null ? '' : '%' },
    { icon: 'fire', label: '连续答对', value: stats.streak, unit: '题' },
  ] as const
  return <section className="panel overview">
    <h2>训练概览</h2>
    {items.map(item => <div className="metric" key={item.label}>
      <i className={'tile ' + item.icon}><Icon name={item.icon} /></i>
      <span>{item.label}</span><b>{item.value}<small>{item.unit}</small></b>
    </div>)}
  </section>
}

export function Statistics({ group, choose, stats }: { group: Group; choose: (m: Mode) => void; stats: Summary }) {
  const category = groups[group]
  const rows = [...stats.rows].sort((a, b) => b.answers[b.answers.length - 1].time - a.answers[a.answers.length - 1].time)
  return <div className="stats-page">
    <div className="page-title">
      <h1>训练统计</h1>
      <div className="group-picker" role="group" aria-label="训练类型">
        {(['interval', 'pitch'] as const).map(key => <button key={key} aria-pressed={key === group}
          onClick={() => { if (key !== group) choose(groups[key].modes[0]) }}>{groups[key].name}</button>)}
      </div>
      <p>{category.name}累计作答 {stats.total} 题，答对 {stats.correct} 题。</p>
    </div>
    <Overview stats={stats} />
    <div className="dashboard">
      <section className="panel">
        <h2>{group === 'pitch' ? '各音名正确率' : '各音程正确率'}</h2>
        <div className="rates">{category.options.map(option => {
          const count = stats.counts[option]
          const percent = count.total ? Math.round(count.correct * 100 / count.total) : 0
          return <div className="rate" key={option}>
            <span>{category.labels[option]}</span>
            <div className="track"><i style={{ width: percent + '%' }} /></div>
            <small>{count.correct}/{count.total}</small><b>{count.total ? percent + '%' : '—'}</b>
          </div>
        })}</div>
      </section>
    </div>
    <section className="panel history">
      <h2>训练记录</h2>
      {rows.length === 0 ? <p>完成第一道题后，这里会显示训练记录。</p> :
        rows.map(row => <div className="history-row" key={row.id}>
          <strong>{modes[row.mode].name}</strong>
          <small>{new Date(row.answers[row.answers.length - 1].time).toLocaleString('zh-CN')}</small>
          <span>已答 {row.answers.length}/{modes[row.mode].size} · {row.answers.filter(answer => answer.correct).length} 分</span>
        </div>)}
    </section>
  </div>
}
