import { useState } from 'react';
import { Button, DataTableSkeleton, Tab, TabList, TabPanel, TabPanels, Tabs } from '@carbon/react';
import { CheckmarkOutline } from '@carbon/icons-react';
import NotificationsList from '../components/NotificationsList';
import { getNotifications, markAllAsRead, markAsRead } from '../services/notificationService';
import { useApiData } from '../../../hooks/useApiData';
import ApiErrorNotice from '../../../components/shared/ApiErrorNotice';
import { showToast } from '../../../components/shared/toast/toast';
import { useCurrentUser } from '../../../context/currentUserContext';
import { WITHOUT_PLACE_ID } from '../../../auth/backendIdentity';
import type { AppNotification, NotificationCategory } from '../types/notification.types';
import './NotificationsPage.scss';
import { reasonOf } from '../../../utils/problems';

interface NotificationTab {
  label: string;
  matches: (notification: AppNotification) => boolean;
  // Shows how many notifications the tab holds.
  counted?: boolean;
}

function inCategories(...categories: NotificationCategory[]) {
  return (notification: AppNotification) => categories.includes(notification.category);
}

const tabs: NotificationTab[] = [
  { label: 'All', matches: () => true, counted: true },
  { label: 'Unread', matches: (notification) => !notification.read, counted: true },
  {
    label: 'Action needed',
    matches: inCategories('assigned', 'acceptance-needed', 'approval-needed', 'review-needed'),
    counted: true,
  },
  { label: 'Reminders', matches: inCategories('reminder') },
  { label: 'Escalations', matches: inCategories('escalated', 'overdue') },
  { label: 'Decisions', matches: inCategories('approved', 'rejected', 'cancelled', 'reviewed') },
];

function NotificationsPage() {
  const [selectedTab, setSelectedTab] = useState(0);
  const { currentUser, placeChoice } = useCurrentUser();
  const coordinator = placeChoice.chosen?.organizationAssignmentId === WITHOUT_PLACE_ID;
  const userId = currentUser?.id ?? '';

  const {
    data: notifications,
    loading,
    failed,
    error,
    reload,
  } = useApiData<AppNotification[]>(() => getNotifications(userId), [], [userId]);

  const shown = notifications.filter(tabs[selectedTab].matches);
  const unreadCount = notifications.filter((notification) => !notification.read).length;

  async function handleMarkAllRead() {
    try {
      await markAllAsRead(notifications);
      reload();
    } catch (error) {
      showToast(`Couldn't update the notifications. ${reasonOf(error)}`, 'error');
    }
  }

  function handleOpen(notification: AppNotification) {
    if (!notification.read) {
      markAsRead(notification.id).catch(() => undefined);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Notifications</h1>
          <p className="page-subtitle">
            Assignments, reminders, escalations and decisions on your recommendations.
          </p>
        </div>
        <Button
          kind="ghost"
          renderIcon={CheckmarkOutline}
          disabled={unreadCount === 0}
          onClick={handleMarkAllRead}
        >
          Mark all as read
        </Button>
      </div>

      {failed && <ApiErrorNotice error={error} onRetry={reload} />}

      <div className="notifications">
        <Tabs selectedIndex={selectedTab} onChange={({ selectedIndex }) => setSelectedTab(selectedIndex)}>
          <TabList aria-label="Filter notifications" className="notifications__tabs">
            {tabs.map((tab) => (
              <Tab key={tab.label}>
                {tab.label}
                {tab.counted && !loading && (
                  <span className="notifications__count">{notifications.filter(tab.matches).length}</span>
                )}
              </Tab>
            ))}
          </TabList>
          <TabPanels>
            {tabs.map((tab, index) => (
              <TabPanel key={tab.label} className="notifications__panel">
                {index !== selectedTab ? null : loading ? (
                  <DataTableSkeleton columnCount={5} rowCount={4} showHeader={false} showToolbar={false} />
                ) : (
                  <NotificationsList notifications={shown} onOpen={handleOpen} coordinator={coordinator} />
                )}
              </TabPanel>
            ))}
          </TabPanels>
        </Tabs>
      </div>
    </div>
  );
}

export default NotificationsPage;
