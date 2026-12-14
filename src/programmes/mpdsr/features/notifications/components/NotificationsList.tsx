import { Fragment } from 'react';
import { Link } from 'react-router';
import { ArrowRight, ArrowUp, Checkmark, Time, WarningAlt } from '@carbon/icons-react';
import TablePager from '../../../components/shared/TablePager';
import { pageOf, usePager } from '../../../components/shared/tablePagerUtils';
import { addDays, formatDateTime, getToday } from '../../../utils/dates';
import { notificationLink } from '../utils/notificationLink';
import type { AppNotification, NotificationCategory } from '../types/notification.types';

type Kind = 'action' | 'reminder' | 'escalation' | 'decision';

const kindOf: Record<NotificationCategory, Kind> = {
  assigned: 'action',
  'acceptance-needed': 'action',
  'approval-needed': 'action',
  'review-needed': 'action',
  reminder: 'reminder',
  escalated: 'escalation',
  overdue: 'escalation',
  approved: 'decision',
  rejected: 'decision',
  cancelled: 'decision',
  reviewed: 'decision',
};

const kindLabels: Record<Kind, string> = {
  action: 'Action needed',
  reminder: 'Reminder',
  escalation: 'Escalation',
  decision: 'Decision',
};

const kindIcons: Record<Kind, typeof Checkmark> = {
  action: WarningAlt,
  reminder: Time,
  escalation: ArrowUp,
  decision: Checkmark,
};

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "Today", "Yesterday", or the day and month ("8 Dec"), with the year when it isn't this year.
function dayLabel(date: string, today: string): string {
  if (date === today) return 'Today';
  if (date === addDays(today, -1)) return 'Yesterday';
  const [year, month, day] = date.split('-').map(Number);
  const short = `${day} ${months[month - 1] ?? ''}`;
  return year === Number(today.slice(0, 4)) ? short : `${short} ${year}`;
}

function dayOf(notification: AppNotification): string {
  return notification.at ? formatDateTime(notification.at).slice(0, 10) : notification.date;
}

function timeOf(notification: AppNotification): string {
  return notification.at ? formatDateTime(notification.at).slice(11) : '';
}

interface NotificationsListProps {
  notifications: AppNotification[];
  onOpen: (notification: AppNotification) => void;
  // A PCN Coordinator: every notification opens Overdue and reassign.
  coordinator?: boolean;
}

// The notifications as an inbox: newest first, grouped by day, unread ones bold with a blue dot.
function NotificationsList({ notifications, onOpen, coordinator = false }: NotificationsListProps) {
  const pager = usePager();
  const today = getToday();
  const sorted = [...notifications].sort((a, b) => (b.at ?? b.date).localeCompare(a.at ?? a.date));
  const page = pageOf(sorted, pager.page, pager.pageSize);

  if (sorted.length === 0) {
    return <p className="notifications__empty">No notifications here.</p>;
  }

  return (
    <>
      <ul className="notifications__list" aria-label="Notifications">
        {page.map((notification, index) => {
          const day = dayOf(notification);
          const newDay = index === 0 || dayOf(page[index - 1]) !== day;
          const kind = kindOf[notification.category] ?? 'decision';
          const Icon = kindIcons[kind];
          const time = timeOf(notification);
          return (
            <Fragment key={notification.id}>
              {newDay && (
                <li className="notifications__day">
                  {dayLabel(day, today)}
                </li>
              )}
              <li className={`notifications__item${notification.read ? '' : ' notifications__item--unread'}`}>
                <span className={`notifications__icon notifications__icon--${kind}`} aria-hidden="true">
                  <Icon size={16} />
                </span>
                <span className="notifications__body">
                  <span className="notifications__message">
                    {!notification.read && <span className="cds--visually-hidden">Unread: </span>}
                    {notification.message}
                  </span>
                  <span className="notifications__meta">
                    {[kindLabels[kind], notification.recommendationId, notification.from, time].filter(Boolean).join(' · ')}
                  </span>
                </span>
                {!notification.read && <span className="notifications__dot" aria-hidden="true" />}
                <Link
                  className="notifications__open"
                  to={notificationLink(notification, coordinator)}
                  onClick={() => onOpen(notification)}
                  aria-label={`Open ${notification.recommendationId}`}
                >
                  <span className="notifications__open-text">Open</span> <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </li>
            </Fragment>
          );
        })}
      </ul>
      <TablePager total={sorted.length} pager={pager} />
    </>
  );
}

export default NotificationsList;
