import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Clock, CheckCircle2, ClipboardList } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card, Stat, RequestRow, Empty } from '../../components/ui';
import RequestDetail from '../../components/RequestDetail';
import { DEPARTMENTS } from '../../data/bmsce';

export default function StaffDashboard() {
  const { user, requests, requestsLoading, requestsError } = useApp();
  const [open, setOpen] = useState(null);
  const dept = DEPARTMENTS.find((d) => d.id === user.dept);
  const mine = requests.filter((r) => r.dept === user.dept);
  const pending = mine.filter((r) => ['Submitted', 'Assigned'].includes(r.status));
  const review = mine.filter((r) => r.status === 'In review');
  const done = mine.filter((r) => r.status === 'Resolved');

  return (
    <>
      {/* Staff Specific Hero: Warm Focus Theme */}
      <div className="role-hero staff">
        <div>
          <div className="row" style={{ gap: 8, marginBottom: 6 }}>
            <span className="badge warn" style={{ fontSize: '0.72rem' }}>
              <ShieldCheck size={12} /> Staff Duty Desk
            </span>
            <span className="small faint">{user.title || 'Department Officer'}</span>
          </div>
          <h1 style={{ fontSize: '1.4rem' }}>{dept?.name || 'Department Office'}</h1>
          <p className="small muted" style={{ marginTop: 2 }}>
            Officer in charge: {user.name}
          </p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <span className="tag" style={{ background: '#fff', border: '1px solid #fce0c0', color: '#ad6215', fontWeight: 500 }}>
            ● Active Queue: {pending.length} awaiting action
          </span>
        </div>
      </div>

      <div className="grid c3">
        <Stat num={pending.length} label="Waiting for action" />
        <Stat num={review.length} label="In review" />
        <Stat num={done.length} label="Resolved" />
      </div>

      {requestsError && <p className="small" role="alert" style={{ color: 'var(--bad, #b91c1c)', marginTop: 12 }}>{requestsError}</p>}
      <div className="section">
        <div className="row between">
          <h2>Needs your attention <span className="faint mono">({pending.length})</span></h2>
          <Link className="link small" to="/staff/requests">View all requests</Link>
        </div>
        <Card flush className="list">
          {requestsLoading ? <Empty text="Loading requests..." /> : pending.length === 0 ? (
            <Empty text="Nothing waiting in queue right now. Great job!" />
          ) : (
            pending.map((r) => (
              <RequestRow key={r.id} r={r} showStudent onClick={() => setOpen(r)} />
            ))
          )}
        </Card>
      </div>

      {open && <RequestDetail request={open} onClose={() => setOpen(null)} />}
    </>
  );
}
