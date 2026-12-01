import { useState } from 'react';
import { Pencil, Save, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card, Field, PageHead } from '../../components/ui';
import { BRANCHES, CAMPUS } from '../../data/bmsce';

export default function Profile() {
  const { user, updateStudentProfile, resetDemo } = useApp();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState({ cluster: user.cluster || '', section: user.section || '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const branch = BRANCHES.find((b) => b.code === user.branch);
  const rows = [
    ['Name', user.name],
    ['USN', user.usn],
    ['Email', user.email],
    ['Branch', branch ? `${branch.name} (${branch.code})` : '—'],
    ['Semester', user.sem || '—'],
    ['Cluster', user.cluster || '—'],
    ['Section', user.section || '—'],
    ['Institution', `${CAMPUS.name}, ${CAMPUS.place}`],
  ];

  const beginEditing = () => {
    setDraft({ cluster: user.cluster || '', section: user.section || '' });
    setError('');
    setMessage('');
    setEditing(true);
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    const result = await updateStudentProfile(draft);
    setSaving(false);
    if (!result.ok) {
      setError(result.error || 'Unable to save your profile. Please try again.');
      return;
    }
    setEditing(false);
    setMessage('Cluster and section updated.');
  };

  return (
    <>
      <PageHead title="Profile" sub="Your student and campus details.">
        {!editing && <button className="btn primary" type="button" onClick={beginEditing}><Pencil size={15} /> Edit profile</button>}
      </PageHead>
      {message && <p className="success small" role="status">{message}</p>}
      <Card flush>
        <table>
          <tbody>
            {rows.map(([key, value]) => (
              <tr key={key}><td className="muted" style={{ width: 160 }}>{key}</td><td>{value}</td></tr>
            ))}
          </tbody>
        </table>
      </Card>

      {editing && (
        <Card className="section profile-edit-card">
          <div className="row between" style={{ marginBottom: 16 }}>
            <div><h2 style={{ margin: 0 }}>Edit profile</h2><p className="small muted" style={{ margin: '5px 0 0' }}>Update your cluster and section.</p></div>
          </div>
          <form onSubmit={saveProfile}>
            <div className="grid two">
              <Field label="Cluster">
                <input className="input" maxLength={50} value={draft.cluster} onChange={(event) => setDraft((current) => ({ ...current, cluster: event.target.value }))} placeholder="Enter your cluster" />
              </Field>
              <Field label="Section">
                <input className="input" maxLength={50} value={draft.section} onChange={(event) => setDraft((current) => ({ ...current, section: event.target.value }))} placeholder="Enter your section" />
              </Field>
            </div>
            {error && <p className="err" role="alert">{error}</p>}
            <div className="row" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
              <button className="btn" type="button" disabled={saving} onClick={() => { setEditing(false); setError(''); }}><X size={15} /> Cancel</button>
              <button className="btn primary" type="submit" disabled={saving}><Save size={15} /> {saving ? 'Saving…' : 'Save changes'}</button>
            </div>
          </form>
        </Card>
      )}

      <div className="section">
        <h3>Demo data</h3>
        <p className="small muted" style={{ margin: '4px 0 12px' }}>Reset the local sample data for testing.</p>
        <button className="btn" type="button" onClick={resetDemo}>Reset demo data</button>
      </div>
    </>
  );
}
