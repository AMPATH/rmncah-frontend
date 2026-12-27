import { Accordion, AccordionItem, Button } from '@carbon/react'
import { Add } from '@carbon/icons-react'

import type { AssessmentGap, SectionGaps } from '../../../data/assessment-gaps'

interface IdentifiedGapsProps {
  sections: SectionGaps[]
  onAddGap: (sectionId: string, gap: AssessmentGap) => void
  onAddOther: () => void
}

// Gaps the system read from the submitted answers. The mentor decides which
// ones to record as findings.
export default function IdentifiedGaps({ sections, onAddGap, onAddOther }: IdentifiedGapsProps) {
  const total = sections.reduce((count, section) => count + section.gaps.length, 0)

  return (
    <section className="emonc-findings__gaps" aria-labelledby="identified-gaps-heading">
      <div className="emonc-findings__register-heading">
        <div>
          <h2 id="identified-gaps-heading">Gaps identified by the system</h2>
          <p>
            {total === 0
              ? 'There are no gaps left to review in the submitted answers.'
              : `${total} ${total === 1 ? 'gap' : 'gaps'} in the submitted answers not yet recorded as findings. Open a section and add the ones that matter.`}
          </p>
        </div>
        <Button kind="tertiary" size="sm" renderIcon={Add} onClick={onAddOther}>
          Add another finding
        </Button>
      </div>

      {total > 0 && (
        <Accordion>
          {sections.map((section) => (
            <AccordionItem
              key={section.sectionId}
              title={`${section.sectionTitle} (${section.gaps.length})`}
            >
              <ul className="emonc-findings__gap-list">
                {section.gaps.map((gap) => (
                  <li key={gap.questionId}>
                    <div>
                      <strong>{gap.question}</strong>
                      {gap.details.map((detail) => (
                        <p key={detail}>{detail}</p>
                      ))}
                    </div>
                    <Button
                      kind="tertiary"
                      size="sm"
                      renderIcon={Add}
                      aria-label={`Add as finding: ${gap.question}`}
                      onClick={() => onAddGap(section.sectionId, gap)}
                    >
                      Add as finding
                    </Button>
                  </li>
                ))}
              </ul>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </section>
  )
}
