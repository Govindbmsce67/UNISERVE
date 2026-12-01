import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileCheck2, Wrench, MessageSquareWarning, IdCard, ArrowRight, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card, RequestRow, Empty } from '../../components/ui';
import RequestDetail from '../../components/RequestDetail';
import { BRANCHES, timeAgo } from '../../data/bmsce';

const QUICK = [
  { to: '/student/services?type=document', icon: FileCheck2, title: 'Verify a document', sub: 'Bonafide, marks card, transcripts' },
  { to: '/student/services?type=service', icon: IdCard, title: 'Student service', sub: 'ID card, no-dues, hostel' },
  { to: '/student/services?type=complaint', icon: MessageSquareWarning, title: 'Raise a complaint', sub: 'Academic, hostel, fees' },
  { to: '/student/services?type=maintenance', icon: Wrench, title: 'Report a fault', sub: 'Classroom, Wi-Fi, water' },
];

export default function Dashboard() {
  const { user, requests, availability } = useApp();
  const [open, setOpen] = useState(null);
  const mine = requests.filter((r) => r.studentId === user.id);
  const active = mine.filter((r) => !['Resolved', 'Rejected'].includes(r.status));
  const branch = BRANCHES.find((b) => b.code === user.branch);
  const first = user.name.split(' ')[0];
  const offices = availability.slice(0, 4);

  return (
    <>
      {/* Student Specific Hero: Mint Dew Theme */}
      <div className="role-hero student">
        <div>
          <div className="row" style={{ gap: 8, marginBottom: 6 }}>
            <span className="badge ok" style={{ fontSize: '0.72rem' }}>
              <Sparkles size={12} /> Student Portal
            </span>
            <span className="small faint">BMSCE #{user.usn}</span>
          </div>
          <h1 style={{ fontSize: '1.4rem' }}>Good day, {first}!</h1>
          <p className="small muted" style={{ marginTop: 2 }}>
            {branch?.name || 'Engineering'} · Semester {user.sem}
          </p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <span className="badge info" style={{ fontWeight: 600 }}>
            {active.length} active {active.length === 1 ? 'request' : 'requests'}
          </span>
        </div>
      </div>

      <div className="grid c4">
        {QUICK.map(({ to, icon: Icon, title, sub }) => (
          <Link key={title} to={to} className="action">
            <span className="ico"><Icon size={18} strokeWidth={1.75} /></span>
            <div>
              <div style={{ fontWeight: 500 }}>{title}</div>
              <div className="small muted">{sub}</div>
            </div>
          </Link>
        ))}
      </div>

      <div className="section">
        <div className="row between">
          <h2>In progress <span className="faint mono" style={{ fontWeight: 400 }}>({active.length})</span></h2>
          <Link className="link small" to="/student/requests">View all requests</Link>
        </div>
        <Card flush className="list">
          {active.length === 0 ? (
            <Empty text="No active requests right now." />
          ) : (
            active.slice(0, 4).map((r) => <RequestRow key={r.id} r={r} onClick={() => setOpen(r)} />)
          )}
        </Card>
      </div>

      <div className="section">
        <div className="row between">
          <h2>Who is available now</h2>
          <Link className="link small" to="/student/availability">
            See all <ArrowRight size={13} style={{ verticalAlign: -2 }} />
          </Link>
        </div>
        <Card flush className="list">
          {offices.map((o) => {
            const statusKey = o.status.toLowerCase();
            return (
              <div className={`office-row ${statusKey}`} key={o.id}>
                <div className="grow">
                  <div className="row between">
                    <div className="title" style={{ fontWeight: 600 }}>{o.name}</div>
                    <div className={`status-pill ${statusKey}`}>
                      <span className={`status-indicator ${statusKey}`} />
                      <span>{o.status}</span>
                    </div>
                  </div>
                  <div className="small faint" style={{ marginTop: 2 }}>{o.place} · updated {timeAgo(o.updatedAt)}</div>
                </div>
              </div>
            );
          })}
        </Card>
      </div>

      {open && <RequestDetail request={open} onClose={() => setOpen(null)} />}
    </>
  );
}
