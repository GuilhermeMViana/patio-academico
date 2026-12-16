import React, { useState } from 'react'
import { ArrowUpRight, ChevronDown, ArrowRight } from 'lucide-react'
import type { Catalog } from '../../src/shared/contracts.js'
import { names, resources, statuses } from '../../src/shared/vocabulary.js'
import { icons, type Model, type Editor } from './model.js'
import { Records } from './Records.js'

function History({ data }: { data: Catalog }) {
  const [months, setMonths] = useState(6)
  const [focus, setFocus] = useState<number>()
  const [now] = useState(() => new Date())
  const points = Array.from({ length: months }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - months + 1 + i, 1)
    const month = date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0')
    const label = date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
    return {
      label: label[0]!.toUpperCase() + label.slice(1),
      value: data.matriculas.filter((m) => m.data.startsWith(month)).length,
    }
  })
  const step = Math.max(1, Math.ceil(Math.max(...points.map((p) => p.value)) / 5))
  const coords = points.map(({ value }, i) => ({
    x: (500 * i) / (months - 1),
    y: 170 - (170 * value) / (step * 5),
  }))
  const curve = coords.reduce((path, { x, y }, i) => {
    const prev = coords[i - 1]
    if (!prev) return 'M0 ' + y
    const dx = (x - prev.x) * 0.42
    return path + ' C' + (prev.x + dx) + ' ' + prev.y + ', ' + (x - dx) + ' ' + y + ', ' + x + ' ' + y
  }, '')
  return (
    <section className="box history">
      <div className="section-head">
        <h2>Novas matrículas</h2>
        <label className="select-mini">
          <select
            aria-label="Período do gráfico"
            value={months}
            onChange={(e) => {
              setMonths(Number(e.target.value))
              setFocus(undefined)
            }}
          >
            {[3, 6, 12].map((n) => (
              <option key={n} value={n}>
                Últimos {n} meses
              </option>
            ))}
          </select>
          <ChevronDown size={14} />
        </label>
      </div>
      <div className="plot">
        {[5, 4, 3, 2, 1, 0].map((n) => (
          <div key={n} className="line" style={{ top: 100 - 20 * n + '%' }}>
            <span>{step * n}</span>
          </div>
        ))}
        <svg viewBox="0 0 500 170" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6356f7" stopOpacity=".26" />
              <stop offset="100%" stopColor="#6356f7" stopOpacity=".015" />
            </linearGradient>
          </defs>
          <path d={curve + ' L500 170 L0 170 Z'} fill="url(#fill)" />
          <path d={curve} stroke="#6255ed" fill="none" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        </svg>
        {points.map((p, i) => (
          <React.Fragment key={i}>
            <span className="month" style={{ left: coords[i]!.x / 5 + '%' }}>
              {months === 12 && i % 2 ? '' : p.label}
            </span>
            <button
              className={'point ' + (focus === i ? 'focused' : '')}
              aria-label={p.label + ' • ' + p.value + ' matrículas'}
              style={{ left: coords[i]!.x / 5 + '%', top: coords[i]!.y / 1.7 + '%' }}
              onMouseEnter={() => setFocus(i)}
              onMouseLeave={() => setFocus(undefined)}
              onBlur={() => setFocus(undefined)}
              onFocus={() => setFocus(i)}
              onClick={() => setFocus(i)}
            >
              {focus === i && (
                <b>
                  {p.label} · {p.value}
                </b>
              )}
            </button>
          </React.Fragment>
        ))}
      </div>
    </section>
  )
}

function Distribution({ data }: { data: Catalog }) {
  const [focus, setFocus] = useState<number>()
  const total = data.matriculas.length
  let start = 0
  const parts = statuses.map((s, i) => {
    const count = data.matriculas.filter((m) => m.situacao === s).length
    const pct = total ? (count * 100) / total : 0
    const part = { count, pct, start, color: ['#6356ed', '#ffb54c', '#2cbf9d'][i], label: s + 's' }
    start += pct
    return part
  })
  return (
    <section className="box distribution">
      <div className="section-head">
        <h2>Situação das matrículas</h2>
      </div>
      <div className="distribution-content">
        <div className="donut">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            {!total && <circle cx="60" cy="60" r="50" stroke="#eeeff7" strokeWidth="15" fill="none" />}
            {parts.map((p, i) => {
              const gap = p.pct === 100 ? 0 : Math.min(1, p.pct * 0.16)
              return (
                <circle
                  key={p.label}
                  cx="60"
                  cy="60"
                  r="50"
                  transform="rotate(-90 60 60)"
                  fill="none"
                  pathLength="100"
                  strokeWidth={focus === i ? 18 : 15}
                  stroke={p.color}
                  strokeDasharray={p.pct - gap + ' 100'}
                  strokeDashoffset={-p.start - gap / 2}
                  onMouseEnter={() => setFocus(i)}
                  onMouseLeave={() => setFocus(undefined)}
                />
              )
            })}
          </svg>
          <div>
            <strong>{focus === undefined ? total : Math.round(parts[focus]!.pct) + '%'}</strong>
            {focus === undefined ? 'Total' : parts[focus]!.label}
          </div>
        </div>
        <div className="legend">
          {parts.map((p, i) => (
            <div
              key={p.label}
              tabIndex={0}
              onFocus={() => setFocus(i)}
              onBlur={() => setFocus(undefined)}
              onMouseEnter={() => setFocus(i)}
              onMouseLeave={() => setFocus(undefined)}
            >
              <i style={{ background: p.color }} />
              {p.label}
              <b>{p.count}</b>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Dashboard({ model, edit }: { model: Model; edit: (edit: Editor) => void }) {
  return (
    <>
      <div className="stats">
        {resources.map((r) => {
          const Icon = icons[r]
          return (
            <a className="box stat" key={r} href={'#' + r}>
              <span className={'tile ' + r}>
                <Icon size={23} />
              </span>
              <div>
                {names[r]}
                <strong>{model.data[r].length}</strong>
              </div>
              <ArrowUpRight size={16} className="arrow" />
            </a>
          )
        })}
      </div>
      <div className="charts">
        <History data={model.data} />
        <Distribution data={model.data} />
      </div>
      <section className="box recent">
        <div className="section-head">
          <h2>Matrículas recentes</h2>
          <a href="#matriculas" className="link">
            Ver todas <ArrowRight size={16} />
          </a>
        </div>
        <Records resource="matriculas" model={model} edit={edit} recent />
      </section>
    </>
  )
}
