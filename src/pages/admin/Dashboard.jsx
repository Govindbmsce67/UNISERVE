import { Link } from 'react-router-dom';
import { Activity, Layers, AlertCircle, Users as UsersIcon } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card, Stat } from '../../components/ui';
import { DEPARTMENTS, SERVICE_TYPES, fmtDate } from '../../data/bmsce';

export const isOverdue = (r) => {
  if (['Resolved', 'Rejected'].includes(r.status)) return false;
  const days = SERVICE_TYPES[r.type]?.items?.find((i) => i.id === r.item)?.days ?? 3;
  return (Date.now() - new Date(r.createdAt)) / 864e5 > days;
};

export default function AdminDashboard() {
  const { requests, requestsLoading, requestsError, users } = useApp();
  const open = requests.filter((r) => !['Resolved', 'Rejected'].includes(r.status));
  const overdue = requests.filter(isOverdue);
  const resolved = requests.filter((r) => r.status === 'Resolved');
  const resolutionRate = requests.length ? Math.round((resolved.length / requests.length) * 100) : 100;

  return (
    <>
      {/* Admin Specific Hero: Slate Sage Governance Theme */}
      <div className="role-hero admin">
        <div>
          <div className="row" style={{ gap: 8, marginBottom: 6 }}>
            <span className="badge info" style={{ fontSize: '0.72rem' }}>
              <Activity size={12} /> Campus Administration
            </span>
            <span className="small faint">BMSCE System Governance</span>
          </div>
          <h1 style={{ fontSize: '1.4rem' }}>Campus Telemetry & Control</h1>
          <p className="small muted" style={{ marginTop: 2 }}>
            Real-time monitor across 9 college departments and active user services
          </p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <span className="tag" style={{ background: '#fff', border: '1px solid #c2ebd6', color: '#1e754d', fontWeight: 500 }}>
            ● Resolution Rate: {resolutionRate}%
          </span>
        </div>
      </div>

      {requestsError && <p className="small" role="alert" style={{ color: 'var(--bad, #b91c1c)', marginTop: 12 }}>{requestsError}</p>}
      {requestsLoading && <p className="small faint" style={{ marginTop: 12 }}>Loading current request data...</p>}
      <div className="grid c4 keep2">
        <Stat num={requests.length} label="Total requests" />
        <Stat num={open.length} label="Open in queue" />
        <Stat num={overdue.length} label="Overdue SLA" />
        <Stat num={users.length} label="Active accounts" />
      </div>

      <div className="section">
        <div className="row between">
          <h2>Overdue requests <span className="faint mono">({overdue.length})</span></h2>
          <Link className="link small" to="/admin/requests">View all campus requests</Link>
        </div>
        <Card flush className="list">
          {overdue.length === 0 ? (
            <div className="empty" style={{ padding: '36px 20px' }}>
              All service requests are currently within the expected delivery SLA.
            </div>
          ) : (
            overdue.map((r) => (
              <div className="item" key={r.id}>
                <div className="grow">
                  <div className="title">{r.title}</div>
                  <div className="small faint">
                    {r.id} · {DEPARTMENTS.find((d) => d.id === r.dept)?.name} · raised {fmtDate(r.createdAt)}
                  </div>
                </div>
                <span className="badge bad">Overdue</span>
              </div>
            ))
          )}
        </Card>
      </div>
    </>
  );
}
