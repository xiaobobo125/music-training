import { groups } from '../engine/intervalGenerator.ts'
import { practiceModules } from './DailyPractice.tsx'
import { Icon } from './Visual.tsx'

const sections = [
  {
    title: '听辨答题',
    entries: [
      { page: 'interval', name: groups.interval.name, icon: 'interval', description: '听两个音，判断它们相隔多远' },
      { page: 'pitch', name: groups.pitch.name, icon: 'note', description: '以中央 C 为参考，辨认第二个音' },
      { page: 'rhythm', name: practiceModules.rhythm, icon: 'rhythm', description: '听一段节奏，选出对应的节奏谱' },
    ],
  },
  {
    title: '模唱与视唱',
    entries: [
      { page: 'vocal', name: practiceModules.vocal, icon: 'mic', description: '跟唱目标音，用麦克风查看音准' },
      { page: 'sight', name: practiceModules.sight, icon: 'score', description: '看简谱唱旋律，再听示范对照' },
    ],
  },
  {
    title: '连续聆听',
    entries: [
      { page: 'continuous', name: '连续练耳', icon: 'replay', description: '跟随逐步加长的钢琴乐句练耳' },
      { page: 'harmony', name: '音程与和弦', icon: 'headphones', description: '按章节聆听音程与和弦示范' },
      { page: 'shuffle', name: '随机连播', icon: 'shuffle', description: '随机聆听单音、音程与和弦' },
    ],
  },
] as const

export type TrainingEntry = typeof sections[number]['entries'][number]['page']

export function TrainingHub({ open }: { open: (page: TrainingEntry) => void }) {
  return <div className="training-hub">
    <h1>训练台</h1>
    <section className="hub-section"><h2>按课程练</h2>
      <a className="course-row" href="#course"><span><strong>视唱练耳与基础乐理</strong><small>从音高、节拍到旋律听写、和弦与和声应用</small></span><Icon name="arrow" size={16} /></a>
      <a className="course-row" href="#course/5"><span><strong>全调性和弦与音程</strong><small>查各调的级数和弦，练习构写组成音、反推和弦名称与辨认音程</small></span><Icon name="arrow" size={16} /></a>
    </section>
    {sections.map(({ title, entries }) => <section className="hub-section" key={title}>
      <h2>{title}</h2>
      <div className="hub-links">
        {entries.map(({ page, name, icon, description }) => <button className="hub-link" key={page} onClick={() => open(page)}>
          <span className="hub-icon"><Icon name={icon} /></span>
          <span className="hub-link-text"><strong>{name}</strong><small>{description}</small></span>
          <Icon name="arrow" size={16} />
        </button>)}
      </div>
    </section>)}
  </div>
}
