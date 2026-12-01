import { useApp } from '../../context/AppContext';
import { Card, PageHead, Empty } from '../../components/ui';
import { timeAgo } from '../../data/bmsce';

export default function Notifications() {
  const { notifications, notificationsLoading, notificationsError, notificationsUpdating, markAllRead } = useApp();
  return (
    <>
      <PageHead title="Notifications">
        <button className="btn" onClick={markAllRead} disabled={notificationsUpdating || notifications.length === 0}>
          {notificationsUpdating ? 'Updating...' : 'Mark all read'}
        </button>
      </PageHead>
      {notificationsError && <p className="small" role="alert" style={{ color: 'var(--bad, #b91c1c)', marginBottom: 12 }}>{notificationsError}</p>}
      <Card flush className="list">
        {notificationsLoading ? <Empty text="Loading notifications..." /> : notifications.length === 0 ? <Empty text="You are all caught up." /> : notifications.map((n) => (
          <div className="item" key={n.id}>
            <span className="status-dot" style={{ background: n.read ? 'transparent' : 'var(--accent)' }} />
            <div className="grow">
              <div style={{ fontWeight: n.read ? 400 : 500 }}>{n.text}</div>
              <div className="small faint">{timeAgo(n.at)}</div>
            </div>
          </div>
        ))}
      </Card>
    </>
  );
}
