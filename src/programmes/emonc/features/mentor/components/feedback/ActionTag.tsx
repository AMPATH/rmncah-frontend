import { Tag } from '@carbon/react'

import type { MentorActionRecord } from '../../types/mentor-challenge.types'
import { ACTION_STATUS, isOverdue } from './supportHelpers'

function ActionTag({ action }: { action: MentorActionRecord }) {
  const { label, color } = ACTION_STATUS[action.status] ?? ACTION_STATUS.PENDING
  return (
    <>
      <Tag type={color} size="sm">{label}</Tag>
      {isOverdue(action) && <Tag type="red" size="sm">Overdue</Tag>}
    </>
  )
}

export default ActionTag
