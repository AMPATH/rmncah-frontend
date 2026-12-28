
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, InlineLoading } from '@carbon/react'
import { Notification, TrashCan } from '@carbon/icons-react'

import NotificationIcon from './NotificationIcon'
import {
  deleteNotification,
  formatWhen,
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  notificationPathOf,
  type EmoncNotification,
} from '../services/notifications.service.ts'

import '../styles/notifications.scss'

const POLL_MS = 60_000

interface NotificationsBellProps {
  onNavigate: (path: string) => void
}

function NotificationsBell({ onNavigate }: NotificationsBellProps) {
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const [items, setItems] = useState<EmoncNotification[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const wrapper = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  const refreshCount = useCallback(() => {
    getUnreadCount()
      .then(setUnread)
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    refreshCount()

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshCount()
      }
    }, POLL_MS)

    function onVisible() {
      if (document.visibilityState === 'visible') {
        refreshCount()
      }
    }

    document.addEventListener('visibilitychange', onVisible)

    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refreshCount])

  const loadList = useCallback(() => {
    setError(null)

    getNotifications()
      .then((list) => {
        setItems(list)
        setUnread(list.filter((item) => !item.read).length)
        refreshCount()
      })
      .catch((reason: unknown) => {
        setError(
          reason instanceof Error && reason.message
            ? reason.message
            : 'Notifications could not be loaded.',
        )
      })
  }, [refreshCount])

  useEffect(() => {
    if (!open) return

    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }

    function onClick(event: MouseEvent) {
      if (
        wrapper.current &&
        !wrapper.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }

    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)

    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open])

  function toggle() {
    const next = !open
    setOpen(next)

    if (next) {
      loadList()
    }
  }

  async function run(
    change: () => Promise<void>,
    update: (list: EmoncNotification[]) => EmoncNotification[],
  ) {
    if (busy) return

    setBusy(true)
    setError(null)

    try {
      await change()

      setItems((current) => {
        const next = update(current ?? [])
        setUnread(next.filter((item) => !item.read).length)
        return next
      })

      refreshCount()
    } catch (reason) {
      setError(
        reason instanceof Error && reason.message
          ? reason.message
          : 'That did not work.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function openNotification(item: EmoncNotification) {
    if (busy) return

    setError(null)

    if (!item.read) {
      setBusy(true)

      try {
        await markNotificationRead(item.id)

        setItems((current) =>
          (current ?? []).map((entry) =>
            entry.id === item.id
              ? { ...entry, read: true }
              : entry,
          ),
        )

        setUnread((current) => Math.max(0, current - 1))
        refreshCount()
      } catch (reason) {
        setError(
          reason instanceof Error && reason.message
            ? reason.message
            : 'The notification could not be marked as read.',
        )
        setBusy(false)
        return
      }

      setBusy(false)
    }

    const path = notificationPathOf(item.actionUrl)

    if (path) {
      setOpen(false)
      onNavigate(path)
    }
  }

  const label =
    unread > 0
      ? `Notifications, ${unread} unread`
      : 'Notifications'

  return (
    <div className="mws-bell" ref={wrapper}>
      <button
        ref={button}
        type="button"
        className="emonc-topbar__icon-button mws-bell__button"
        aria-label={label}
        aria-expanded={open}
        aria-controls="mentee-notifications-panel"
        onClick={toggle}
      >
        <Notification size={20} />

        {unread > 0 && (
          <span className="mws-bell__badge" aria-hidden="true">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <section
          id="mentee-notifications-panel"
          className="mws-bell__panel"
          aria-labelledby="mentee-notifications-title"
        >
          <div className="mws-bell__header">
            <h2 id="mentee-notifications-title">
              Notifications
            </h2>

            <Button
              kind="ghost"
              size="sm"
              disabled={busy || unread === 0}
              onClick={() =>
                void run(
                  markAllNotificationsRead,
                  (list) =>
                    list.map((item) => ({
                      ...item,
                      read: true,
                    })),
                )
              }
            >
              Mark all read
            </Button>
          </div>

          {error && (
            <p className="mws-bell__error" role="alert">
              {error}
            </p>
          )}

          {items === null ? (
            !error && (
              <div className="mws-bell__loading">
                <InlineLoading description="Loading notifications..." />
              </div>
            )
          ) : items.length === 0 ? (
            <p className="mws-bell__empty">
              You have no notifications.
            </p>
          ) : (
            <ul className="mws-bell__list">
              {items.map((item) => {
                const destination = notificationPathOf(
                  item.actionUrl,
                )

                return (
                  <li
                    key={item.id}
                    className={
                      item.read
                        ? ''
                        : 'mws-bell__item--unread'
                    }
                  >
                    <NotificationIcon kind={item.kind} />

                    <button
                      type="button"
                      className="mws-bell__item-main"
                      disabled={
                        busy || (item.read && !destination)
                      }
                      onClick={() =>
                        void openNotification(item)
                      }
                    >
                      <strong>{item.title}</strong>
                      <span>{item.message}</span>

                      <small>
                        {formatWhen(item.createdAt)}
                        {!item.read && ' · New'}
                      </small>
                    </button>

                    <button
                      type="button"
                      className="mws-bell__delete"
                      aria-label={`Delete notification: ${item.title}`}
                      disabled={busy}
                      onClick={() =>
                        void run(
                          () => deleteNotification(item.id),
                          (list) =>
                            list.filter(
                              (entry) => entry.id !== item.id,
                            ),
                        )
                      }
                    >
                      <TrashCan size={16} />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}

export default NotificationsBell
