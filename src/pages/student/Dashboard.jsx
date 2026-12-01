import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, ArrowRight, ArrowUpRight, Bell, CheckCheck, FileCheck2,
  IdCard, MessageSquareWarning, Plus, Sparkles, Wrench,
} from 'lucide-react';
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

const REQUEST_STEPS = ['Submitted', 'Assigned', 'In review', 'Resolved'];

function RequestProgress({ request }) {
  const currentIndex = REQUEST_STEPS.findIndex((step) => step.toLowerCase() === request.status?.toLowerCase());
  const activeIndex = Math.max(0, currentIndex);
  const value = currentIndex < 0 ? 0 : Math.round(((currentIndex + 1) / REQUEST_STEPS.length) * 100);
  const fill = currentIndex <= 0 ? 0 : (currentIndex / (REQUEST_STEPS.length - 1)) * 100;

  return (
    <div className="student-request-progress" aria-label={`Request progress: ${request.status}`}>
      <div className="student-progress-summary"><span>Request progress</span><strong>{request.status}</strong></div>
      <div className="student-progress-track" role="progressbar" aria-label={`${request.title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-valuetext={`${request.status}, step ${activeIndex + 1} of ${REQUEST_STEPS.length}`}>
        <span className="student-progress-fill" style={{ width: `${fill}%` }} />
        {REQUEST_STEPS.map((step, index) => (
          <span key={step} className={`student-progress-node${index < activeIndex ? ' complete' : ''}${index === activeIndex ? ' current' : ''}`} title={step} />
        ))}
      </div>
      <div className="student-progress-labels" aria-hidden="true">
        {REQUEST_STEPS.map((step, index) => <span key={step} className={index === activeIndex ? 'current' : ''}>{step}</span>)}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user, requests, availability, notifications } = useApp();
  const [open, setOpen] = useState(null);
  const mine = requests.filter((r) => r.studentId === user.id);
  const active = mine.filter((r) => !['Resolved', 'Rejected'].includes(r.status));
  const resolved = mine.filter((r) => r.status === 'Resolved').length;
  const unread = notifications.filter((n) => !n.read).length;
  const branch = BRANCHES.find((b) => b.code === user.branch);
  const [nameLead, ...nameRest] = user.name.trim().split(/\s+/);
  const first = /^[A-Z]\.?$/i.test(nameLead) && nameRest.length ? nameRest.join(' ') : nameLead;
  const offices = availability.slice(0, 4);

  return (
    <div className="student-dashboard">
      <section className="student-welcome">
        <div className="student-welcome-copy">
          <span className="student-kicker"><Sparkles size={13} /> BMSCE · STUDENT PORTAL</span>
          <h1>Welcome back, <em>{first}.</em></h1>
          <p>{branch?.name || 'Engineering'} <span>·</span> Semester {user.sem} <span>·</span> {user.usn}</p>
          <Link className="student-welcome-action" to="/student/services"><Plus size={16} /> Start a request <ArrowUpRight size={15} /></Link>
        </div>
        <div className="student-welcome-art" aria-hidden="true">
          <span className="student-art-orbit student-art-orbit-one" />
          <span className="student-art-orbit student-art-orbit-two" />
          <span className="student-art-sun" />
          <div className="student-active-float"><Sparkles size={16} /><span><strong>All in one place</strong><small>Services, requests and support</small></span></div>
          <span className="student-art-caption">CAMPUS, CONNECTED</span>
        </div>
      </section>

      <section className="student-metrics" aria-label="Request summary">
        <Link className="student-metric" to="/student/requests">
          <span className="student-metric-icon pine"><Activity size={18} /></span>
          <span className="student-metric-copy"><strong>{active.length.toString().padStart(2, '0')}</strong><small>In progress</small></span>
          <ArrowUpRight className="student-metric-arrow" size={16} />
        </Link>
        <Link className="student-metric" to="/student/requests">
          <span className="student-metric-icon sage"><CheckCheck size={18} /></span>
          <span className="student-metric-copy"><strong>{resolved.toString().padStart(2, '0')}</strong><small>Resolved</small></span>
          <ArrowUpRight className="student-metric-arrow" size={16} />
        </Link>
        <Link className="student-metric" to="/student/notifications">
          <span className="student-metric-icon coral"><Bell size={18} /></span>
          <span className="student-metric-copy"><strong>{unread.toString().padStart(2, '0')}</strong><small>Unread updates</small></span>
          <ArrowUpRight className="student-metric-arrow" size={16} />
        </Link>
      </section>

      <section className="student-section student-shortcuts">
        <div className="student-section-heading">
          <div><span className="student-section-kicker">GET STARTED</span><h2>Campus shortcuts</h2></div>
          <Link className="student-text-link" to="/student/services">Explore all services <ArrowRight size={15} /></Link>
        </div>
        <div className="student-shortcut-grid">
          {QUICK.map(({ to, icon: Icon, title, sub }, index) => (
            <Link key={title} to={to} className={`student-shortcut student-shortcut-${index + 1}`}>
              <span className="student-shortcut-icon"><Icon size={19} strokeWidth={1.8} /></span>
              <span className="student-shortcut-title">{title}</span>
              <span className="student-shortcut-sub">{sub}</span>
              <ArrowUpRight className="student-shortcut-arrow" size={16} />
            </Link>
          ))}
        </div>
      </section>

      <div className="student-lower-grid">
        <section className="student-section student-panel-section">
          <div className="student-section-heading">
            <div><span className="student-section-kicker">YOUR ACTIVITY</span><h2>In progress <span>{active.length}</span></h2></div>
            <Link className="student-text-link" to="/student/requests">View all <ArrowRight size={15} /></Link>
          </div>
          <Card flush className="list student-data-card">
            {active.length === 0 ? (
              <Empty text="No active requests right now." />
            ) : (
              active.slice(0, 4).map((r) => (
                <div className="student-request-item" key={r.id}>
                  <RequestRow r={r} onClick={() => setOpen(r)} />
                  <RequestProgress request={r} />
                </div>
              ))
            )}
          </Card>
        </section>

        <section className="student-section student-panel-section">
          <div className="student-section-heading">
            <div><span className="student-section-kicker">RIGHT NOW</span><h2>Office availability</h2></div>
            <Link className="student-text-link" to="/student/availability">See all <ArrowRight size={15} /></Link>
          </div>
          <Card flush className="list student-data-card student-office-card">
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
        </section>
      </div>

      {open && <RequestDetail request={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
