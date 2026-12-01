import { useState } from 'react';
import { Building2, Pencil, Plus, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card, Field, Modal, PageHead } from '../../components/ui';
import { SERVICE_TYPES } from '../../data/bmsce';

export default function Departments() {
  const { departments, requests, createDepartment, updateDepartment, say } = useApp();
  const services = Object.values(SERVICE_TYPES).flatMap((g) => g.items);

  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ code: '', name: '', head: '', description: '' });
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', head: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submitAdd = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      await createDepartment(form);
      say('Department added');
      setForm({ code: '', name: '', head: '', description: '' });
      setShowAdd(false);
    } catch (err) {
      setError(err.message || 'Unable to add department.');
    } finally {
      setSaving(false);
    }
  };

  const submitEdit = async (event) => {
    event.preventDefault();
    if (saving || !editing) return;
    setSaving(true);
    setError('');
    try {
      await updateDepartment(editing.code || editing.id, editForm);
      say('Department updated');
      setEditing(null);
    } catch (err) {
      setError(err.message || 'Unable to update department.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHead title="Departments" sub="Offices and the services routed to them.">
        <button className="btn primary" type="button" onClick={() => { setShowAdd((v) => !v); setError(''); }}>
          {showAdd ? <X size={15} /> : <Building2 size={15} />}
          {showAdd ? 'Close' : 'Add office'}
        </button>
      </PageHead>

      {error && <p className="small" role="alert" style={{ color: 'var(--bad, #b91c1c)', marginBottom: 12 }}>{error}</p>}

      {showAdd && (
        <Card style={{ marginBottom: 20 }}>
          <h3 style={{ marginBottom: 12 }}>New Campus Office</h3>
          <form className="stack" onSubmit={submitAdd}>
            <div className="grid c2">
              <Field label="Office code">
                <input className="input" required placeholder="e.g. sports" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} />
              </Field>
              <Field label="Office name">
                <input className="input" required placeholder="e.g. Sports & Athletics" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              </Field>
              <Field label="Office head">
                <input className="input" placeholder="e.g. Physical Education Director" value={form.head} onChange={(e) => setForm((f) => ({ ...f, head: e.target.value }))} />
              </Field>
              <Field label="Description">
                <input className="input" placeholder="Optional responsibilities" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
              </Field>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn primary" type="submit" disabled={saving}><Plus size={15} /> {saving ? 'Saving…' : 'Create department'}</button>
            </div>
          </form>
        </Card>
      )}

      <Card flush>
        <table>
          <thead><tr><th>Office</th><th className="hide-sm">Head</th><th>Services</th><th>Open</th><th /></tr></thead>
          <tbody>
            {departments.map((d) => {
              const code = d.code || d.id;
              const servicesCount = d.servicesCount ?? services.filter((s) => s.dept === code).length;
              const openCount = requests.filter((r) => r.dept === code && !['Resolved', 'Rejected'].includes(r.status)).length;
              return (
                <tr key={code}>
                  <td>
                    <div style={{ fontWeight: 500 }}>{d.name}</div>
                    {d.description && <div className="small faint">{d.description}</div>}
                  </td>
                  <td className="hide-sm muted">{d.head || '—'}</td>
                  <td className="mono">{servicesCount}</td>
                  <td className="mono">{openCount}</td>
                  <td>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => {
                        setEditing(d);
                        setEditForm({ name: d.name, head: d.head || '', description: d.description || '' });
                        setError('');
                      }}
                    >
                      <Pencil size={12} /> Edit
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {editing && (
        <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <form className="stack" onSubmit={submitEdit}>
            <Field label="Office name">
              <input className="input" required value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} />
            </Field>
            <Field label="Office head">
              <input className="input" value={editForm.head} onChange={(e) => setEditForm((f) => ({ ...f, head: e.target.value }))} />
            </Field>
            <Field label="Description">
              <textarea className="textarea" value={editForm.description} onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))} />
            </Field>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="btn primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
