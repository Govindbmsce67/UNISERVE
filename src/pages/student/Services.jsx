import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileText, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card, PageHead, Field } from '../../components/ui';
import { SERVICE_TYPES, DEPARTMENTS, LOCATIONS } from '../../data/bmsce';

const REQUEST_GUIDANCE = {
  bonafide: { documents: ['USN or college ID details', 'Purpose proof if relevant, such as a scholarship or bank request'], details: 'State the purpose and any submission deadline.' },
  study: { documents: ['USN or college ID details', 'Purpose or receiving institution details'], details: 'Specify whether you need a study or conduct certificate and its recipient if applicable.' },
  marks: { documents: ['USN or college ID details', 'Examination, semester, and academic year'], details: 'Mention which marks card copy you need.' },
  transcript: { documents: ['USN or college ID details', 'Semester range and destination or recipient'], details: 'List the semesters needed and any submission deadline.' },
  feereceipt: { documents: ['USN or college ID details', 'Fee type, academic year, and transaction reference if available'], details: 'Include the payment date or reference if you have it.' },
  docverify: { documents: ['A clear copy of the document for verification', 'Keep the original available if the office requests it'], details: 'Name the document, issuing authority, and what needs verification.' },
  idcard: { documents: ['USN or college ID details', 'Recent photo if the office requests one'], details: 'Explain whether the card was lost, damaged, or needs a correction.' },
  nodues: { documents: ['USN or library card details', 'Return or dues-clearance proof, if available'], details: 'Include any relevant book return or dues information.' },
  hostelchange: { documents: ['USN or hostel ID details', 'Current room and preferred room or block'], details: 'Explain the reason for the requested room change.' },
  busfee: { documents: ['USN or college ID details', 'Route and pass period details'], details: 'Include any existing pass details or fee reference.' },
  placecert: { documents: ['USN or college ID details', 'Offer or placement-drive information, if applicable'], details: 'Name the certificate and include the company or drive deadline.' },
  academic: { documents: [], details: 'Include the course or exam, semester, relevant dates, and office involved.' },
  hostelc: { documents: [], details: 'Include the hostel block and room, when the issue occurred, and any earlier report number.' },
  fees: { documents: [], details: 'Include the fee type, academic year, transaction reference, and payment date if known.' },
  general: { documents: [], details: 'Include the relevant office, date, and any earlier request number if available.' },
  classroom: { documents: [], details: 'Include the block, room or lab, and the affected equipment.' },
  hostelm: { documents: [], details: 'Include the hostel block and room, and describe the maintenance issue.' },
  washroom: { documents: [], details: 'Include the building, floor, and nearest room or landmark.' },
  wifi: { documents: [], details: 'Include the location, network or device affected, and approximate time of the issue.' },
};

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
      setErrors({ form: err.message || 'Failed to submit request.' });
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
          <div className="service-request-box">
            <Field label="What do you need?" error={errors.item}>
              <select className={`select ${errors.item ? 'invalid' : ''}`} value={item} onChange={(e) => { setItem(e.target.value); setFile(null); setErrors((current) => ({ ...current, file: '' })); }} aria-describedby={selected ? 'service-request-guidance' : undefined}>
                <option value="">Select…</option>
                {group.items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
            </Field>

            {selected ? (
              <div id="service-request-guidance" className="service-request-guidance" aria-live="polite">
                <div className="service-guidance-title"><span><FileText size={16} /></span><div><small>DOCUMENT CHECKLIST</small><strong>{selected.name}</strong></div></div>
                <div className="service-guidance-grid">
                  <div className="service-guidance-item">
                    <span className="service-guidance-label">Documents to have ready</span>
                    <ul className="service-guidance-list">
                      {type === 'document' && <li><strong>Required upload:</strong> the document you want verified.</li>}
                      {type === 'service' && <li>No mandatory file. A supporting file is optional.</li>}
                      {!['document', 'service'].includes(type) && <li>No supporting document is required.</li>}
                      {(REQUEST_GUIDANCE[selected.id]?.documents || []).map((document) => <li key={document}>{document}</li>)}
                    </ul>
                  </div>
                  <div className="service-guidance-item">
                    <span className="service-guidance-label">Include in details</span>
                    <p>{REQUEST_GUIDANCE[selected.id]?.details || 'Describe what you need and add any relevant date, reference number, or location.'}</p>
                  </div>
                </div>
                <div className="service-guidance-footer">Typical checklist only. Requirements can vary by office; confirm if you are unsure.</div>
                <p className="small muted service-route-note">Goes to <strong>{dept?.name}</strong> · usual turnaround {selected.days} working days</p>
              </div>
            ) : (
              <p className="service-picker-hint">Choose a request to see its document and detail checklist.</p>
            )}
          </div>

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
              {!localStorage.getItem('us_token') && <span className="small" role="status">Offline mode cannot store files. Sign in through the backend to upload.</span>}
            </Field>
          )}

          {errors.form && <p className="err" role="alert">{errors.form}</p>}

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
