import { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { api } from '../lib/api';
import { Card, EmptyState, InlineAlert, LoadingSpinner, PageHeader } from '../components/UI';

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/activity/audit-logs?limit=100')
      .then((res) => setLogs(res.logs || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Activity & Audit Logs"
        subtitle="Append-only record of administrative actions across FRESHORA."
      />
      {error && <InlineAlert type="error" message={error} />}

      {loading ? (
        <LoadingSpinner />
      ) : logs.length === 0 ? (
        <EmptyState icon={Activity} title="No audit logs yet" description="Admin actions will be recorded here automatically." />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-soft-border bg-pale-sage/60 uppercase text-muted-text">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Admin</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-soft-border">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-warm-cream/60">
                  <td className="px-4 py-3 whitespace-nowrap text-muted-text">
                    {new Date(log.created_at).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3">{log.actor_email || 'System'}</td>
                  <td className="px-4 py-3 font-mono text-leaf-green">{log.action}</td>
                  <td className="px-4 py-3 text-muted-text">{log.entity_type}</td>
                  <td className="px-4 py-3 text-charcoal">{log.summary || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
