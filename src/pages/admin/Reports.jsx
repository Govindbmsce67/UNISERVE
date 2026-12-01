import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { Card, PageHead, Stat } from '../../components/ui';
import { DEPARTMENTS, SERVICE_TYPES, STATUSES } from '../../data/bmsce';

const Bars = ({ rows }) => {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="stack" style={{ gap: 12 }}>
      {rows.length === 0 ? (
        <p className="small muted">No data recorded yet.</p>
      ) : (
        rows.map((r) => (
          <div className="bar-row" key={r.label}>
            <span className="muted">{r.label}</span>
            <div className="bar"><span style={{ width: `${(r.n / max) * 100}%` }} /></div>
            <span className="mono small" style={{ textAlign: 'right' }}>{r.n}</span>
          </div>
        ))
      )}
    </div>
  );
};

export default function Reports() {
  const { requests, users, posts, appointments } = useApp();
  const [report, setReport] = useState(null);

  useEffect(() => {
    if (!localStorage.getItem('us_token')) return undefined;
    let active = true;
    api.getAdminReports()
      .then((data) => { if (active) setReport(data); })
      .catch(() => { /* fall back to local calculations */ });
    return () => { active = false; };
  }, [requests.length]);

  const byStatus = report?.byStatus || STATUSES.map((s) => ({ label: s, n: requests.filter((r) => r.status === s).length }));
  const byType = report?.byType || Object.entries(SERVICE_TYPES).map(([k, v]) => ({ label: v.label, n: requests.filter((r) => r.type === k).length }));
  const byDept = report?.byDept || DEPARTMENTS.map((d) => ({ label: d.name, n: requests.filter((r) => r.dept === d.id).length })).filter((x) => x.n > 0);

  const summary = report?.summary || {
    totalRequests: requests.length,
    openCount: requests.filter((r) => !['Resolved', 'Rejected'].includes(r.status)).length,
    resolutionRate: requests.length
      ? Math.round((requests.filter((r) => r.status === 'Resolved').length / requests.length) * 100)
      : 100,
    overdueCount: 0,
    avgResolutionHours: 0,
    totalUsers: users.length,
    postsCount: posts.length,
    appointmentsCount: appointments.length,
  };

  return (
    <>
      <PageHead title="Reports" sub={report ? 'Aggregated live from MongoDB analytics.' : 'Live from current requests.'} />
      <div className="grid c4" style={{ marginBottom: 16 }}>
        <Stat num={summary.totalRequests} label="Total requests" />
        <Stat num={`${summary.resolutionRate}%`} label="Resolution rate" />
        <Stat num={summary.overdueCount} label="Overdue SLA" />
        <Stat num={summary.avgResolutionHours ? `${summary.avgResolutionHours}h` : '—'} label="Avg resolution time" />
      </div>
      <div className="grid c2">
        <Card><h3 style={{ marginBottom: 16 }}>By status</h3><Bars rows={byStatus} /></Card>
        <Card><h3 style={{ marginBottom: 16 }}>By type</h3><Bars rows={byType} /></Card>
      </div>
      <Card style={{ marginTop: 16 }}><h3 style={{ marginBottom: 16 }}>By office</h3><Bars rows={byDept} /></Card>
      <div className="grid c3" style={{ marginTop: 16 }}>
        <Stat num={summary.totalUsers} label="Registered accounts" />
        <Stat num={summary.postsCount} label="UniHelp discussions" />
        <Stat num={summary.appointmentsCount} label="Office appointments" />
      </div>
    </>
  );
}
