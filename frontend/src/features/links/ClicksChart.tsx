/**
 * Clicks per day as a single-series bar chart.
 *
 * Follows the system's monochrome rule: one ink hue, thin bars with 4px
 * rounded tops anchored to the baseline, 2px gaps, recessive axis labels,
 * a hover tooltip, and a visually hidden table for assistive tech.
 */
import { useState } from 'react'
import type { DailyClicks } from '../../api/types'
import { formatDay } from './format'

/**
 * Render the chart and its table equivalent.
 *
 * @param props - Chart props.
 * @param props.data - Days, oldest first.
 * @returns The chart.
 */
export function ClicksChart({ data }: { data: DailyClicks[] }) {
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(1, ...data.map((d) => d.clicks))
  const total = data.reduce((sum, d) => sum + d.clicks, 0)
  const first = data[0]
  const last = data[data.length - 1]
  const hovered = active === null ? undefined : data[active]

  return (
    <figure className="chart">
      <div className="chart__head">
        <span className="al-eyebrow">Clicks per day · last {data.length} days</span>
        <span className="chart__tip al-mono" aria-hidden="true">
          {hovered
            ? `${formatDay(hovered.day)} · ${hovered.clicks} ${hovered.clicks === 1 ? 'click' : 'clicks'}`
            : ' '}
        </span>
      </div>
      <div
        className="chart__plot"
        role="img"
        aria-label={`Clicks per day for the last ${data.length} days: ${total} in total, at most ${max} in one day.`}
        onPointerLeave={() => setActive(null)}
      >
        <span className="chart__max al-mono" aria-hidden="true">
          {max}
        </span>
        {data.map((d, i) => (
          <div
            key={d.day}
            className={i === active ? 'chart__col is-active' : 'chart__col'}
            onPointerEnter={() => setActive(i)}
            aria-hidden="true"
          >
            <div className="chart__bar" style={{ height: `${(d.clicks / max) * 100}%` }} />
          </div>
        ))}
      </div>
      {first && last ? (
        <div className="chart__axis al-mono" aria-hidden="true">
          <span>{formatDay(first.day)}</span>
          <span>{formatDay(last.day)}</span>
        </div>
      ) : null}
      <table className="al-visually-hidden">
        <caption>Clicks per day</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Clicks</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.day}>
              <td>{formatDay(d.day)}</td>
              <td>{d.clicks}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
