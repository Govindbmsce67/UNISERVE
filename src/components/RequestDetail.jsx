import { useEffect, useState } from 'react';
import { Modal, StatusBadge, Timeline, Field } from './ui';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { DEPARTMENTS, SERVICE_TYPES, STATUSES, fmtDate } from '../data/bmsce';

// Shared request detail. Students see a read-only timeline; staff/admin can act.
export default function RequestDetail({ request, onClose }) {
  const { user, updateRequest, requests, say } = useApp();
  const r = requests.find((x) => x.id === request.id) || request;
  const canAct = user.role !== 'student';
  const canAssign = user.role === 'admin';
  const [status, setStatus] = useState(r.status);
  const [assignee, setAssignee] = useState(r.assigneeId || '');
  const [staffOptions, setStaffOptions] = useState([]);
  const [staffLoading, setStaffLoading] = useState(() => canAssign && Boolean(localStorage.getItem('us_token')));
  const [staffError, setStaffError] = useState('');
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [attachmentError, setAttachmentError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const dept = DEPARTMENTS.find((d) => d.id === r.dept);
  const eligibleStaff = staffOptions.filter((staff) => staff.dept === r.dept && staff.isActive !== false);

  useEffect(() => {
    if (!canAssign || !localStorage.getItem('us_token')) return undefined;
    let active = true;
    api.getStaff()
      .then((staff) => { if (active) setStaffOptions(staff); })
      .catch((err) => { if (active) setStaffError(err.message || 'Unable to load staff accounts.'); })
      .finally(() => { if (active) setStaffLoading(false); });
    return () => { active = false; };
  }, [canAssign]);

  const downloadAttachment = async (attachment) => {
    if (downloading) return;
    setDownloading(true);
    setAttachmentError('');
    try {
      const blob = await api.downloadRequestAttachment(r.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = attachment.originalName;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setAttachmentError(err.message || 'Unable to download attachment.');
    } finally {
      setDownloading(false);
    }
  };
  const save = async () => {
    const assigneeChanged = canAssign && assignee !== (r.assigneeId || '');
    if (saving || (status === r.status && !comment.trim() && !assigneeChanged)) return;
    setSaving(true);
    setError('');
    try {
      const updated = await updateRequest(r.id, {
        status: status !== r.status ? status : undefined,
        comment: comment.trim(),
        assignee: assigneeChanged ? assignee || null : undefined,
      });
      setAssignee(updated?.assigneeId || '');
      setComment('');
      say('Request updated');
    } catch (err) {
      setError(err.message || 'Failed to update request.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={r.id} onClose={onClose}>
      <div className="stack">
        <div>
          <div className="row between">
            <h3>{r.title}</h3>
            <StatusBadge status={r.status} />
          </div>
          <div className="small muted" style={{ marginTop: 4 }}>
            {SERVICE_TYPES[r.type].label} · {dept?.name} · {fmtDate(r.createdAt)}
          </div>
          {canAct && <div className="small muted">{r.studentName} · {r.usn}</div>}
        </div>

        {r.details && <p className="muted">{r.details}</p>}
        {r.location && <p className="small muted">Location: {r.location}</p>}

        {r.attachments?.length > 0 && (
          <div className="stack" style={{ gap: 8 }}>
            <h3>Uploaded document</h3>
            {r.attachments.map((attachment) => (
              <div className="row wrap between" key={attachment.storageName}>
                <span className="small muted">{attachment.originalName} | {(attachment.size / (1024 * 1024)).toFixed(2)} MB | Stored</span>
                <button className="btn sm" type="button" onClick={() => downloadAttachment(attachment)} disabled={downloading}>
                  {downloading ? 'Downloading...' : 'Download'}
                </button>
              </div>
            ))}
            {attachmentError && <p className="small" role="alert" style={{ color: 'var(--bad, #b91c1c)' }}>{attachmentError}</p>}
          </div>
        )}

        <div>
          <h3 style={{ marginBottom: 12 }}>Progress</h3>
          <Timeline steps={r.timeline} />
        </div>

        {r.comments.length > 0 && (
          <div>
            <h3 style={{ marginBottom: 8 }}>Comments</h3>
            <div className="stack" style={{ gap: 10 }}>
              {r.comments.map((c, i) => (
                <div key={i} className="small">
                  <strong>{c.by}</strong> <span className="faint">· {fmtDate(c.at)}</span>
                  <div className="muted">{c.text}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {canAct && (
          <div className="stack" style={{ borderTop: '1px solid var(--border)', paddingTop: 16 }}>
            <Field label="Status">
              <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
            {canAssign && localStorage.getItem('us_token') && (
              <Field label="Assign to staff">
                <select className="select" value={assignee} onChange={(e) => setAssignee(e.target.value)} disabled={staffLoading || saving}>
                  <option value="">Unassigned</option>
                  {eligibleStaff.map((staff) => <option key={staff._id} value={staff._id}>{staff.name}</option>)}
                </select>
                {staffLoading && <span className="small faint">Loading staff...</span>}
                {staffError && <span className="small" role="alert" style={{ color: 'var(--bad, #b91c1c)' }}>{staffError}</span>}
                {!staffLoading && !staffError && eligibleStaff.length === 0 && <span className="small faint">No active staff account is available in this office.</span>}
              </Field>
            )}
            <Field label="Comment (visible to student)">
              <textarea className="textarea" value={comment} onChange={(e) => setComment(e.target.value)} />
            </Field>
            {error && <p className="small" style={{ color: 'var(--bad, #b91c1c)' }}>{error}</p>}
            <button className="btn primary" onClick={save} disabled={saving || (status === r.status && !comment.trim() && !(canAssign && assignee !== (r.assigneeId || '')))}>
              {saving ? 'Saving...' : 'Save update'}
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
