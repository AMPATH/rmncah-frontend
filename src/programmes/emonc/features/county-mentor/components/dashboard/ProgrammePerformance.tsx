import { ChartLine } from '@carbon/icons-react'

import type { ProgrammePerformanceItem } from '../../types/county-mentor.types.ts'

interface ProgrammePerformanceProps {
  performance: ProgrammePerformanceItem[]
  unavailable?: boolean
}

function ProgrammePerformance({
  performance,
  unavailable = false,
}: ProgrammePerformanceProps) {
  return (
    <section className="county-panel county-performance">
      <div className="county-panel__heading">
        <div>
          <span className="county-panel__eyebrow">PROGRAMME INDICATORS</span>
          <h2>Programme performance</h2>
          <p>Progress reported for individual mentors.</p>
        </div>
        <span className="county-panel__heading-icon">
          <ChartLine size={20} />
        </span>
      </div>

      {unavailable ? (
        <div className="county-empty">
          <strong>Progress summaries unavailable</strong>
          <span>The county progress service could not be reached.</span>
        </div>
      ) : performance.length === 0 ? (
        <div className="county-empty">
          <span>No mentor progress summaries have been reported.</span>
        </div>
      ) : (
        <div className="county-performance__items">
          {performance.map((item) => {
            const progress = Math.min(100, Math.max(0, item.value))

            return (
              <div className="county-performance__item" key={item.id}>
                <div className="county-performance__label">
                  <strong>{item.label}</strong>
                  <span>{progress}%</span>
                </div>

                <div
                  className="county-performance__track"
                  role="progressbar"
                  aria-label={`${item.label} recorded progress`}
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="county-performance__fill"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                <p>{item.detail}</p>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default ProgrammePerformance
