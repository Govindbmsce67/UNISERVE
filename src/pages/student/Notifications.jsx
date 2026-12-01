import { useApp } from '../../context/AppContext';
import { Card, PageHead, Empty } from '../../components/ui';
import { timeAgo } from '../../data/bmsce';

export default function Notifications() {
  const {
    notifications,
    notificationsLoading,
    notificationsError,
    notificationsUpdating,
    markAllRead,
    markNotificationRead,
    clearReadNotifications,
    say,
  } = useApp();

  const hasRead = notifications.some((n) => n.read);
  const hasUnread = notifications.some((n) => !n.read);

  return (
    <>
      <PageHead title="Notifications">
        <div className="row wrap" style={{ gap: 8 }}>
          {hasRead && (
            <button
              className="btn ghost"
              type="button"
              disabled={notificationsUpdating}
              onClick={async () => {
                await clearReadNotifications();
                say('Cleared read notifications');
              }}
            >
              Clear read
            </button>
          )}
          <button className="btn" type="button" onClick={markAllRead} disabled={notificationsUpdating || !hasUnread}>
            {notificationsUpdating ? 'Updating...' : 'Mark all read'}
          </button>
        </div>
      </PageHead>
      {notificationsError && <p className="small" role="alert" style={{ color: 'var(--bad, #b91c1c)', marginBottom: 12 }}>{notificationsError}</p>}
      <Card flush className="list">
        {notificationsLoading ? <Empty text="Loading notifications..." /> : notifications.length === 0 ? <Empty text="You are all caught up." /> : notifications.map((n) => (
          <div
            className={`item ${n.read ? '' : 'click'}`}
            key={n.id}
            onClick={() => { if (!n.read) markNotificationRead(n.id); }}
          >
            <span className="status-dot" style={{ background: n.read ? 'transparent' : 'var(--accent)' }} />
            <div className="grow">
              <div style={{ fontWeight: n.read ? 400 : 500 }}>{n.text}</div>
              <div className="small faint">{timeAgo(n.at)}</div>
            </div>
            {!n.read && <span className="small faint">Click to mark read</span>}
          </div>
        ))}
      </Card>
    </>
  );
}
