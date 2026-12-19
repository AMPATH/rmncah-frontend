import { Chat, Education, Help, Notification, UserMultiple } from '@carbon/icons-react'

import type { NotificationKind } from '../../services/notifications.service.ts'

// A small round icon showing what a notification is about.
function NotificationIcon({ kind }: { kind: NotificationKind }) {
  const icon = {
    module: <Education size={16} />,
    feedback: <Chat size={16} />,
    support: <Help size={16} />,
    cohort: <UserMultiple size={16} />,
    other: <Notification size={16} />,
  }[kind]

  return (
    <span className={`mws-note-icon mws-note-icon--${kind}`} aria-hidden="true">
      {icon}
    </span>
  )
}

export default NotificationIcon
