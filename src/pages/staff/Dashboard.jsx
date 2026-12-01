import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, ArrowRight, ArrowUpRight, CheckCheck, Clock3, FileCheck2,
  ShieldCheck, Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card, Empty, RequestRow } from '../../components/ui';
import RequestDetail from '../../components/RequestDetail';
import { DEPARTMENTS } from '../../data/bmsce';

export default function StaffDashboard() {
  const { user, requests, requestsLoading, requestsError } = useApp();
  const [open, setOpen] = useState(null);
  const dept = DEPARTMENTS.find((department) => department.id === user.dept);
  const mine = requests.filter((request) => request.dept === user.dept);
  const pending = mine.filter((request) => ['Submitted', 'Assigned'].includes(request.status));
  const review = mine.filter((request) => request.status === 'In review');
  const done = mine.filter((request) => request.status === 'Resolved');
  const firstName = user.name?.trim().split(/\s+/)[0] || 'there';
  const pipeline = [
    { label: 'Waiting for action', count: pending.length, icon: Clock3, tone: 'coral' },
    { label: 'In review', count: review.length, icon: FileCheck2, tone: 'amber' },
    { label: 'Resolved', count: done.length, icon: CheckCheck, tone: 'sage' },
  ];
  const maxCount = Math.max(1, ...pipeline.map((item) => item.count));

  return (
    <div className="role-dashboard staff-dashboard">
      <section className="role-welcome staff-welcome">
        <div className="role-welcome-copy">
          <span className="role-kicker"><ShieldCheck size={14} /> STAFF DUTY DESK <i /> {dept?.name || 'DEPARTMENT OFFICE'}</span>
          <h1>Good to see you,<br /><em>{firstName}.</em></h1>
          <p>{user.title || 'Department Officer'} <span>·</span> Manage and move campus requests forward.</p>
          <Link className="role-welcome-action" to="/staff/requests"><Activity size={15} /> Open request queue <ArrowUpRight size={14} /></Link>
        </div>
        <div className="role-welcome-art" aria-hidden="true">
          <span className="role-art-orbit role-art-orbit-one" />
          <span className="role-art-orbit role-art-orbit-two" />
          <span className="role-art-sun" />
          <div className="role-art-note"><Sparkles size={15} /><span><strong>Your department</strong><small>{pending.length} requests need attention</small></span></div>
          <span className="role-art-caption">CAMPUS, IN MOTION</span>
        </div>
      </section>

      <section className="role-metrics three" aria-label="Department request summary">
        <Link className="role-metric" to="/staff/requests">
          <span className="role-metric-icon coral"><Clock3 size={18} /></span>
          <span className="role-metric-copy"><strong>{pending.length.toString().padStart(2, '0')}</strong><small>Waiting for action</small></span>
          <ArrowUpRight className="role-metric-arrow" size={16} />
        </Link>
        <Link className="role-metric" to="/staff/requests">
          <span className="role-metric-icon amber"><FileCheck2 size={18} /></span>
          <span className="role-metric-copy"><strong>{review.length.toString().padStart(2, '0')}</strong><small>In review</small></span>
          <ArrowUpRight className="role-metric-arrow" size={16} />
        </Link>
        <Link className="role-metric" to="/staff/requests">
          <span className="role-metric-icon sage"><CheckCheck size={18} /></span>
          <span className="role-metric-copy"><strong>{done.length.toString().padStart(2, '0')}</strong><small>Resolved</small></span>
          <ArrowUpRight className="role-metric-arrow" size={16} />
        </Link>
      </section>

      <div className="role-lower-grid">
        <section className="role-section">
          <div className="role-section-heading">
            <div><span className="role-section-kicker">NEXT UP</span><h2>Needs your attention <span>{pending.length}</span></h2></div>
            <Link className="role-text-link" to="/staff/requests">View queue <ArrowRight size={15} /></Link>
          </div>
          <Card flush className="list role-card">
            {requestsLoading ? <Empty text="Loading requests…" /> : requestsError ? <Empty text={requestsError} /> : pending.length === 0 ? <Empty text="Nothing waiting in your queue right now." /> : pending.slice(0, 6).map((request) => (
              <RequestRow key={request.id} r={request} showStudent onClick={() => setOpen(request)} />
            ))}
          </Card>
        </section>

        <section className="role-section">
          <div className="role-section-heading">
            <div><span className="role-section-kicker">DEPARTMENT SNAPSHOT</span><h2>Request progress</h2></div>
            <span className="role-total-pill">{mine.length} total</span>
          </div>
          <Card className="role-card role-pipeline-card">
            {pipeline.map(({ label, count, icon: Icon, tone }) => (
              <div className="role-pipeline-row" key={label}>
                <div className="role-pipeline-label"><span className={`role-pipeline-icon ${tone}`}><Icon size={15} /></span><span>{label}</span><strong>{count}</strong></div>
                <div className="role-pipeline-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={maxCount} aria-valuenow={count}>
                  <span className={`role-pipeline-fill ${tone}`} style={{ width: `${(count / maxCount) * 100}%` }} />
                </div>
              </div>
            ))}
            <Link className="role-pipeline-link" to="/staff/requests">Review all department requests <ArrowRight size={14} /></Link>
          </Card>
        </section>
      </div>

      {open && <RequestDetail request={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
