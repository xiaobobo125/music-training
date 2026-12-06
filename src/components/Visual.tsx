import { useEffect, useRef } from 'react'

const paths = {
  wave: 'M2 10v4m4-8v12m4-16v20m4-17v14m4-11v8m4-6v4',
  console: 'M3 7h18M3 17h18M8 4v6m8 4v6',
  chart: 'M4 19V9m6 10V4m6 15v-7m5 7H2',
  play: 'M8 5l11 7-11 7z',
  basic: 'M3 13h3l2-6 4 11 3-9 2 4h4',
  full: 'M3 9v6m4-10v14m5-17v20m5-17v14m4-10v6',
  weak: 'M20 11a8 8 0 1 1-7-7m-1 4a4 4 0 1 0 4 4m-4 0 8-8m0 0h-4m4 0v4',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  calendar: 'M4 6h16v15H4zM8 3v6m8-6v6M4 11h16',
  check: 'm5 12 4 4L19 6',
  fire: 'M13 2c1 6-4 6-3 11-2-1-2-3-2-4-6 6-3 12 4 12 8 0 9-8 5-13 0 3-2 4-2 4 1-5-2-10-2-10z',
  headphones: 'M4 15v-3a8 8 0 0 1 16 0v3M4 13h3v7H4zm13 0h3v7h-3z',
  interval: 'M3 17h6V7h12m-4-4 4 4-4 4',
  note: 'M14 16V4l6 3m-6 9c0 2-2 4-5 4-2 0-3-1-3-3s2-4 5-4c2 0 3 1 3 3z',
  rhythm: 'M4 16V9m4 11V4m4 12V9m4 9V6m4 10V9',
  mic: 'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1m-7 8v3m-4 0h8',
  score: 'M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6v14',
  shuffle: 'M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3c2 0 3-2 4-4m4-4c1-2 2-4 4-4h3m-4-4 4 4-4 4',
  replay: 'M4 10a8 8 0 1 1 1 8M4 4v6h6',
  lock: 'M5 10h14v11H5zm3 0V7a4 4 0 0 1 8 0v3',
  back: 'm14 5-7 7 7 7',
  pie: 'M11 3a9 9 0 1 0 10 10H11zM14 2v8h8a9 9 0 0 0-8-8z',
}
export function Icon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={name === 'play' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
}

// 示意图固定，与当前题目的音高无关。
export function WaveDisplay() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    function draw() {
      const w = canvas.clientWidth, h = canvas.clientHeight
      const d = window.devicePixelRatio || 1
      canvas.width = w * d
      canvas.height = h * d
      const ctx = canvas.getContext('2d')
      if (!ctx || !w || !h) return
      ctx.scale(d, d)
      const y = h * 0.51
      const palette = getComputedStyle(canvas)
      ctx.strokeStyle = palette.getPropertyValue('--line').trim()
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let x = 0; x < w; x += 23) { ctx.moveTo(x, 0); ctx.lineTo(x, h) }
      for (let j = y % 23; j < h; j += 23) { ctx.moveTo(0, j); ctx.lineTo(w, j) }
      ctx.stroke()
      ctx.strokeStyle = palette.getPropertyValue('--accent').trim()
      for (let layer = 0; layer < 6; layer++) {
        ctx.beginPath()
        for (let x = 0; x <= w; x += 0.8) {
          const t = x / w
          const env = Math.exp(-(((t - .29) / .18) ** 2)) + .64 * Math.exp(-(((t - .70) / .15) ** 2))
          const phase = t * 115 + 4 * Math.sin(t * 11)
          const v = (.81 * Math.sin(phase + layer * .35) + .19 * Math.sin(phase * 1.9 + layer * .25))
          const py = y + v * env * h * .39
          if (x === 0) ctx.moveTo(x, py)
          else ctx.lineTo(x, py)
        }
        ctx.globalAlpha = layer === 0 ? 1 : .12
        ctx.lineWidth = layer === 0 ? 1.6 : 1
        ctx.stroke()
      }
    }
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    draw()
    return () => observer.disconnect()
  }, [])
  return <div className="scope" aria-hidden="true"><canvas ref={ref} /><div className="ticks"><span>0.0 s</span><span>0.5 s</span><span>1.0 s</span><span>1.3 s</span></div></div>
}
