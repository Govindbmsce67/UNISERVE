import { Link } from 'react-router-dom';
import {
  Activity, ArrowRight, ArrowUpRight, BadgeCheck, CircleAlert,
  ClipboardList, Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card } from '../../components/ui';
import { DEPARTMENTS, SERVICE_TYPES, fmtDate } from '../../data/bmsce';

export const isOverdue = (request) => {
  if (['Resolved', 'Rejected'].includes(request.status)) return false;
  const days = SERVICE_TYPES[request.type]?.items?.find((item) => item.id === request.item)?.days ?? 3;
  return (Date.now() - new Date(request.createdAt)) / 864e5 > days;
};

export default function AdminDashboard() {
  const { requests, requestsLoading, requestsError, users, user } = useApp();
  const open = requests.filter((request) => !['Resolved', 'Rejected'].includes(request.status));
  const overdue = requests.filter(isOverdue);
  const resolved = requests.filter((request) => request.status === 'Resolved');
  const resolutionRate = requests.length ? Math.round((resolved.length / requests.length) * 100) : 100;
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'Admin';
  const pipeline = ['Submitted', 'Assigned', 'In review', 'Resolved', 'Rejected'].map((status) => ({
    status,
    count: requests.filter((request) => request.status === status).length,
    tone: ({ Submitted: 'coral', Assigned: 'pine', 'In review': 'amber', Resolved: 'sage', Rejected: 'rose' })[status],
  }));
  const maxCount = Math.max(1, ...pipeline.map((item) => item.count));

  return (
    <div className="role-dashboard admin-dashboard">
      <section className="role-welcome admin-welcome">
        <div className="role-welcome-copy">
          <span className="role-kicker"><Activity size={14} /> CAMPUS OVERVIEW <i /> ADMINISTRATION</span>
          <h1>Welcome back,<br /><em>{firstName}.</em></h1>
          <p>A clear view of campus requests, service health, and community accounts.</p>
          <Link className="role-welcome-action" to="/admin/requests"><ClipboardList size={15} /> Open campus requests <ArrowUpRight size={14} /></Link>
        </div>
        <div className="role-welcome-art" aria-hidden="true">
          <span className="role-art-orbit role-art-orbit-one" />
          <span className="role-art-orbit role-art-orbit-two" />
          <span className="role-art-sun" />
          <div className="role-art-note"><BadgeCheck size={15} /><span><strong>Campus services</strong><small>{resolutionRate}% resolved</small></span></div>
          <span className="role-art-caption">ONE CAMPUS, CONNECTED</span>
        </div>
      </section>

      <section className="role-metrics four" aria-label="Campus service summary">
        <Link className="role-metric" to="/admin/requests">
          <span className="role-metric-icon pine"><ClipboardList size={18} /></span>
          <span className="role-metric-copy"><strong>{requests.length.toString().padStart(2, '0')}</strong><small>Total requests</small></span>
          <ArrowUpRight className="role-metric-arrow" size={16} />
        </Link>
        <Link className="role-metric" to="/admin/requests">
          <span className="role-metric-icon coral"><Activity size={18} /></span>
          <span className="role-metric-copy"><strong>{open.length.toString().padStart(2, '0')}</strong><small>Open in queue</small></span>
          <ArrowUpRight className="role-metric-arrow" size={16} />
        </Link>
        <Link className="role-metric" to="/admin/requests">
          <span className="role-metric-icon amber"><CircleAlert size={18} /></span>
          <span className="role-metric-copy"><strong>{overdue.length.toString().padStart(2, '0')}</strong><small>Overdue SLA</small></span>
          <ArrowUpRight className="role-metric-arrow" size={16} />
        </Link>
        <Link className="role-metric" to="/admin/users">
          <span className="role-metric-icon sage"><Users size={18} /></span>
          <span className="role-metric-copy"><strong>{users.length.toString().padStart(2, '0')}</strong><small>Accounts</small></span>
          <ArrowUpRight className="role-metric-arrow" size={16} />
        </Link>
      </section>

      <div className="role-lower-grid admin-lower-grid">
        <section className="role-section">
          <div className="role-section-heading">
            <div><span className="role-section-kicker">SERVICE HEALTH</span><h2>Overdue requests <span>{overdue.length}</span></h2></div>
            <Link className="role-text-link" to="/admin/requests">View all <ArrowRight size={15} /></Link>
          </div>
          <Card flush className="list role-card">
            {requestsLoading ? (
              <div className="role-empty" role="status">Loading current request data…</div>
            ) : requestsError ? (
              <div className="role-empty" role="alert">{requestsError}</div>
            ) : overdue.length === 0 ? (
              <div className="role-empty"><BadgeCheck size={23} /><strong>All clear for now</strong><span>Open requests are within their expected service timelines.</span></div>
            ) : overdue.slice(0, 6).map((request) => (
              <div className="item" key={request.id}>
                <div className="grow">
                  <div className="title">{request.title}</div>
                  <div className="small faint">{request.id} · {DEPARTMENTS.find((department) => department.id === request.dept)?.name || 'Campus service'} · raised {fmtDate(request.createdAt)}</div>
                </div>
                <span className="badge bad">Overdue</span>
              </div>
            ))}
          </Card>
        </section>

        <section className="role-section">
          <div className="role-section-heading">
            <div><span className="role-section-kicker">CAMPUS SNAPSHOT</span><h2>Request pipeline</h2></div>
            <span className="role-total-pill">{requests.length} total</span>
          </div>
          <Card className="role-card role-pipeline-card">
            {pipeline.map(({ status, count, tone }) => (
              <div className="role-pipeline-row" key={status}>
                <div className="role-pipeline-label"><span className={`role-pipeline-dot ${tone}`} /><span>{status}</span><strong>{count}</strong></div>
                <div className="role-pipeline-track" role="progressbar" aria-label={`${status} requests`} aria-valuemin={0} aria-valuemax={maxCount} aria-valuenow={count}>
                  <span className={`role-pipeline-fill ${tone}`} style={{ width: `${(count / maxCount) * 100}%` }} />
                </div>
              </div>
            ))}
            <Link className="role-pipeline-link" to="/admin/reports">Open service reports <ArrowRight size={14} /></Link>
          </Card>
        </section>
      </div>
    </div>
  );
}
