import { useState } from 'react';
import { Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card, PageHead, StatusBadge, Empty } from '../../components/ui';
import RequestDetail from '../../components/RequestDetail';
import { STATUSES, DEPARTMENTS, SERVICE_TYPES, fmtDate } from '../../data/bmsce';

// Used by staff (their department, optionally one type) and admin (everything).
export default function Requests({ only, all, title = 'Requests' }) {
  const { user, requests, requestsLoading, requestsError, updateRequest, say } = useApp();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('All');
  const [open, setOpen] = useState(null);
  const [reassigning, setReassigning] = useState('');
  const [reassignError, setReassignError] = useState('');

  const list = requests
    .filter((r) => (all ? true : r.dept === user.dept))
    .filter((r) => (only ? r.type === only : true))
    .filter((r) => (status === 'All' ? true : r.status === status))
    .filter((r) => (r.title + r.id + r.studentName + r.usn).toLowerCase().includes(q.toLowerCase()));

  const reassign = async (r, dept) => {
    if (reassigning) return;
    setReassigning(r.id);
    setReassignError('');
    try {
      const office = DEPARTMENTS.find((d) => d.id === dept)?.name || 'another office';
      await updateRequest(r.id, { dept, comment: `Reassigned to ${office}.` });
      say('Request reassigned');
    } catch (err) {
      setReassignError(err.message || 'Unable to reassign request.');
    } finally {
      setReassigning('');
    }
  };

  return (
    <>
      <PageHead title={title} sub={`${list.length} ${list.length === 1 ? 'request' : 'requests'}`} />
      {requestsError && <p className="small" role="alert" style={{ color: 'var(--bad, #b91c1c)', marginBottom: 12 }}>{requestsError}</p>}
      {reassignError && <p className="small" role="alert" style={{ color: 'var(--bad, #b91c1c)', marginBottom: 12 }}>{reassignError}</p>}
      <div className="row wrap" style={{ marginBottom: 12 }}>
        <div className="search">
          <Search size={15} />
          <input className="input" placeholder="Search by ID, name or USN" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <div className="chips" style={{ marginBottom: 20 }}>
        {['All', ...STATUSES].map((s) => <button key={s} className={`chip ${status === s ? 'on' : ''}`} onClick={() => setStatus(s)}>{s}</button>)}
      </div>

      <Card flush>
        {requestsLoading ? <Empty text="Loading requests..." /> : list.length === 0 ? <Empty text="No requests match." /> : (
          <table>
            <thead>
              <tr>
                <th>Request</th><th className="hide-sm">Student</th><th className="hide-sm">Type</th>
                {all && <th>Office</th>}<th>Status</th><th />
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td><div style={{ fontWeight: 500 }}>{r.title}</div><div className="small faint mono">{r.id} · {fmtDate(r.createdAt)}</div></td>
                  <td className="hide-sm"><div>{r.studentName}</div><div className="small faint">{r.usn}</div></td>
                  <td className="hide-sm muted">{SERVICE_TYPES[r.type].label}</td>
                  {all && (
                    <td>
                      <select className="select" style={{ padding: '4px 8px', fontSize: '0.8rem' }} value={r.dept} onChange={(e) => reassign(r, e.target.value)} disabled={reassigning === r.id}>
                        {DEPARTMENTS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                      </select>
                    </td>
                  )}
                  <td><StatusBadge status={r.status} /></td>
                  <td><button className="btn sm" onClick={() => setOpen(r)}>Open</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {open && <RequestDetail request={open} onClose={() => setOpen(null)} />}
    </>
  );
}
