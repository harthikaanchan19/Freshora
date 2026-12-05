import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '../lib/api';
import { Button, Card, EmptyState, InlineAlert, LoadingSpinner, PageHeader, StatusBadge } from '../components/UI';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    try {
      const res = await api.get('/activity/notifications');
      setNotifications(res.notifications || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function markRead(id) {
    await api.patch(`/activity/notifications/${id}/read`, {});
    await load();
  }

  async function markAllRead() {
    await api.patch('/activity/notifications/read-all', {});
    await load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Notifications"
        subtitle="Low-stock alerts, out-of-stock warnings, and system notices."
        actions={
          <Button variant="secondary" size="sm" onClick={markAllRead}>
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </Button>
        }
      />
      {error && <InlineAlert type="error" message={error} />}

      {loading ? (
        <LoadingSpinner />
      ) : notifications.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" description="System alerts and low-stock warnings will appear here." />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <Card key={n.id} className={`flex items-start justify-between gap-4 ${n.is_read ? 'opacity-70' : 'border-forest-green/40'}`}>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <StatusBadge status={n.severity} />
                  <h3 className="font-semibold text-charcoal">{n.title}</h3>
                </div>
                <p className="text-sm text-muted-text">{n.message}</p>
                <p className="text-xs text-muted-text">{new Date(n.created_at).toLocaleString('en-IN')}</p>
              </div>
              {!n.is_read && (
                <Button variant="secondary" size="sm" onClick={() => markRead(n.id)}>
                  Mark Read
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
