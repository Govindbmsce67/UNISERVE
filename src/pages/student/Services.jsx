import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card, PageHead, Field } from '../../components/ui';
import { SERVICE_TYPES, DEPARTMENTS, LOCATIONS } from '../../data/bmsce';

export default function Services() {
  const { createRequest, say } = useApp();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const type = SERVICE_TYPES[params.get('type')] ? params.get('type') : 'document';
  const group = SERVICE_TYPES[type];

  const [item, setItem] = useState('');
  const [details, setDetails] = useState('');
  const [location, setLocation] = useState(LOCATIONS[0]);
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const switchType = (t) => { setParams({ type: t }); setItem(''); setDetails(''); setLocation(LOCATIONS[0]); setFile(null); setErrors({}); };
  const handleFileChange = (event) => {
    const nextFile = event.target.files?.[0] || null;
    if (!nextFile) { setFile(null); return; }
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowedTypes.includes(nextFile.type)) {
      setFile(null);
      setErrors((current) => ({ ...current, file: 'Choose a PDF, JPG or PNG file.' }));
      return;
    }
    if (nextFile.size > 5 * 1024 * 1024) {
      setFile(null);
      setErrors((current) => ({ ...current, file: 'The file must be 5 MB or smaller.' }));
      return;
    }
    setFile(nextFile);
    setErrors((current) => ({ ...current, file: '' }));
  };
  const selected = group.items.find((i) => i.id === item);
  const dept = selected && DEPARTMENTS.find((d) => d.id === selected.dept);

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const er = {};
    if (!item) er.item = 'Choose a service.';
    if (details.trim().length < 10) er.details = 'Add a few details (at least 10 characters).';
    if (type === 'document' && !file) er.file = 'Attach the document to be verified.';
    if (Object.keys(er).length) return setErrors(er);
    setSubmitting(true);
    try {
      const r = await createRequest({ type, item, details: details.trim(), location: type === 'maintenance' ? location : undefined, file });
      say(`${r.id} submitted`);
      nav('/student/requests');
    } catch (err) {
      setErrors({ details: err.message || 'Failed to submit request.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHead title="Services" sub="Pick a service. We route it to the right BMSCE office." />

      <div className="tabs">
        {Object.entries(SERVICE_TYPES).map(([k, v]) => (
          <button key={k} className={`tab ${k === type ? 'on' : ''}`} onClick={() => switchType(k)}>{v.label}</button>
        ))}
      </div>

      <Card>
        <form className="stack" onSubmit={submit} noValidate>
          <Field label="What do you need?" error={errors.item}>
            <select className={`select ${errors.item ? 'invalid' : ''}`} value={item} onChange={(e) => { setItem(e.target.value); setFile(null); setErrors((current) => ({ ...current, file: '' })); }}>
              <option value="">Select…</option>
              {group.items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </Field>

          {selected && (
            <div className="small muted">
              <p>Goes to <strong>{dept?.name}</strong>. Usual turnaround: {selected.days} working days.</p>
              <p style={{ marginTop: 4 }}><strong>Documents:</strong> {type === 'document' ? 'Attach the document to be verified or processed.' : type === 'service' ? 'No document is required; a supporting file is optional.' : 'No document is required for this request type.'}</p>
            </div>
          )}

          {type === 'maintenance' && (
            <Field label="Location">
              <select className="select" value={location} onChange={(e) => setLocation(e.target.value)}>
                {LOCATIONS.map((l) => <option key={l}>{l}</option>)}
              </select>
            </Field>
          )}

          <Field label="Details" error={errors.details}>
            <textarea className={`textarea ${errors.details ? 'invalid' : ''}`} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Describe what you need or what went wrong." />
          </Field>

          {(type === 'document' || type === 'service') && (
            <Field label={type === 'document' ? 'Required document' : 'Supporting file (optional)'} error={errors.file}>
              <label className="btn" style={{ justifyContent: 'flex-start' }}>
                <Upload size={15} /> {file ? file.name : 'Choose file'}
                <input type="file" hidden accept=".pdf,.jpg,.jpeg,.png" onChange={handleFileChange} />
              </label>
              <span className="small faint">PDF, JPG or PNG, up to 5 MB. Files are stored on the UniServe server.</span>
              {!localStorage.getItem('us_token') && <span className="small" role="status">Offline demo mode cannot store files. Sign in through the backend to upload.</span>}
            </Field>
          )}

          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn primary" type="submit" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit request'}
            </button>
          </div>
        </form>
      </Card>
    </>
  );
}
