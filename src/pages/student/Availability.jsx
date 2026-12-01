import { useState } from 'react';
import { Bell, BellRing, CalendarClock, CalendarPlus, Check, Edit2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card, PageHead, Modal, Field, Empty } from '../../components/ui';
import { fmtDate, timeAgo } from '../../data/bmsce';

const OPTIONS = [
  { value: 'Available', label: 'Available', color: 'available' },
  { value: 'Tentative', label: 'Tentative', color: 'tentative' },
  { value: 'Unavailable', label: 'Unavailable', color: 'unavailable' },
];

const APT_TONE = {
  Pending: 'warn',
  Confirmed: 'info',
  Completed: 'ok',
  Cancelled: 'bad',
};

export default function Availability({ manage }) {
  const {
    availability,
    appointments,
    appointmentsLoading,
    setOffice,
    toggleWatchOffice,
    createAppointment,
    updateAppointment,
    say,
  } = useApp();
  const [filter, setFilter] = useState('All');
  const [watchBusy, setWatchBusy] = useState('');
  const [book, setBook] = useState(null);
  const [slot, setSlot] = useState('');
  const [reason, setReason] = useState('');
  const [booking, setBooking] = useState(false);
  const [bookError, setBookError] = useState('');
  const [editingNote, setEditingNote] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [nextWindowText, setNextWindowText] = useState('');
  const [aptNoteId, setAptNoteId] = useState('');
  const [aptNoteText, setAptNoteText] = useState('');
  const [aptBusy, setAptBusy] = useState('');

  const handleToggleWatch = async (id) => {
    if (watchBusy) return;
    setWatchBusy(id);
    try {
      const subscribed = await toggleWatchOffice(id);
      say(subscribed ? 'Subscribed to office updates' : 'Notification turned off');
    } catch (err) {
      say(err.message || 'Unable to update subscription');
    } finally {
      setWatchBusy('');
    }
  };

  const confirm = async () => {
    if (booking) return;
    if (!slot || reason.trim().length < 5) {
      setBookError('Choose a time slot and enter at least 5 characters for your reason.');
      return;
    }
    setBooking(true);
    setBookError('');
    try {
      const created = await createAppointment({ officeId: book.id, slot, reason: reason.trim() });
      say(`Appointment ${created.id} requested with ${book.name}`);
      setBook(null);
      setSlot('');
      setReason('');
    } catch (err) {
      setBookError(err.message || 'Unable to book appointment.');
    } finally {
      setBooking(false);
    }
  };

  const handleUpdateStatus = async (officeId, officeName, status) => {
    try {
      await setOffice(officeId, { status });
      say(`${officeName} is now ${status}`);
    } catch (err) {
      say(err.message || 'Unable to update availability');
    }
  };

  const handleSaveNote = async (officeId, officeName) => {
    try {
      await setOffice(officeId, { note: noteText, next: nextWindowText.trim() || null });
      say(`Details updated for ${officeName}`);
      setEditingNote(null);
    } catch (err) {
      say(err.message || 'Unable to update note');
    }
  };

  const handleAppointmentUpdate = async (aptId, status, staffNote) => {
    if (aptBusy) return;
    setAptBusy(aptId);
    try {
      await updateAppointment(aptId, { status, ...(staffNote !== undefined ? { staffNote } : {}) });
      say(`Appointment ${aptId} marked ${status.toLowerCase()}`);
      setAptNoteId('');
      setAptNoteText('');
    } catch (err) {
      say(err.message || 'Unable to update appointment');
    } finally {
      setAptBusy('');
    }
  };

  const filtered = availability.filter((o) => {
    if (filter === 'All') return true;
    return o.status.toLowerCase() === filter.toLowerCase();
  });

  const availableCount = availability.filter((o) => o.status === 'Available').length;
  const tentativeCount = availability.filter((o) => o.status === 'Tentative').length;
  const unavailableCount = availability.filter((o) => o.status === 'Unavailable').length;

  return (
    <>
      <PageHead
        title="Office Availability"
        sub={manage ? 'Update department status in real-time and manage student appointment requests.' : 'Live status of campus service offices before you walk across campus.'}
      />

      {/* Filter Tabs with Live Status Counters */}
      <div className="tabs" style={{ marginBottom: 18 }}>
        <button type="button" className={`tab ${filter === 'All' ? 'on' : ''}`} onClick={() => setFilter('All')}>
          All Offices ({availability.length})
        </button>
        <button type="button" className={`tab ${filter === 'Available' ? 'on' : ''}`} onClick={() => setFilter('Available')}>
          <span className="status-indicator available" style={{ marginRight: 6 }} />
          Available ({availableCount})
        </button>
        <button type="button" className={`tab ${filter === 'Tentative' ? 'on' : ''}`} onClick={() => setFilter('Tentative')}>
          <span className="status-indicator tentative" style={{ marginRight: 6 }} />
          Tentative ({tentativeCount})
        </button>
        <button type="button" className={`tab ${filter === 'Unavailable' ? 'on' : ''}`} onClick={() => setFilter('Unavailable')}>
          <span className="status-indicator unavailable" style={{ marginRight: 6 }} />
          Unavailable ({unavailableCount})
        </button>
      </div>

      <Card flush className="list">
        {filtered.map((o) => {
          const statusKey = o.status.toLowerCase();

          return (
            <div className={`office-row ${statusKey}`} key={o.id}>
              <div className="grow">
                <div className="row between wrap" style={{ gap: 8 }}>
                  <div>
                    <span style={{ fontWeight: 600, fontSize: '0.98rem' }}>{o.name}</span>
                    <span className="small faint" style={{ marginLeft: 8 }}>· {o.place}</span>
                  </div>

                  {/* High Visibility Glowing Status Badge */}
                  <div className={`status-pill ${statusKey}`}>
                    <span className={`status-indicator ${statusKey}`} />
                    <span>{o.status}</span>
                  </div>
                </div>

                <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span className="small muted">
                    {o.note ? `Note: ${o.note}` : (o.status === 'Available' ? 'Currently open for walk-in queries' : 'Check status or book a slot')}
                  </span>
                  <span className="small faint">· Updated {timeAgo(o.updatedAt)}</span>
                </div>

                {o.next && <div className="small faint" style={{ marginTop: 2 }}>Next available window: {o.next}</div>}

                {/* Staff Control Panel: Fast 1-Click Update */}
                {manage ? (
                  <div style={{ marginTop: 12 }}>
                    <div className="small faint" style={{ marginBottom: 6, fontWeight: 500 }}>
                      Quick Status Update (Click to switch):
                    </div>
                    <div className="staff-update-control">
                      {OPTIONS.map((opt) => {
                        const isCurrent = o.status.toLowerCase() === opt.value.toLowerCase();
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            className={`staff-btn btn-${opt.color} ${isCurrent ? 'active' : ''}`}
                            onClick={() => handleUpdateStatus(o.id, o.name, opt.value)}
                          >
                            <span className={`status-indicator ${opt.color}`} />
                            {opt.label}
                            {isCurrent && <Check size={13} style={{ marginLeft: 2 }} />}
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        className="staff-btn"
                        style={{ border: '1px dashed var(--border-strong)', color: 'var(--text-2)' }}
                        onClick={() => {
                          setEditingNote(o.id);
                          setNoteText(o.note || '');
                          setNextWindowText(o.next || '');
                        }}
                      >
                        <Edit2 size={12} /> {o.note ? 'Edit Note / Window' : 'Add Note / Window'}
                      </button>
                    </div>

                    {/* Inline Note & Next Window Editor for Staff */}
                    {editingNote === o.id && (
                      <div className="row wrap" style={{ marginTop: 8, gap: 8, maxWidth: 640 }}>
                        <input
                          className="input"
                          style={{ padding: '6px 10px', fontSize: '0.82rem', flex: 1, minWidth: 180 }}
                          placeholder="Note (e.g. Back in 30 mins)"
                          value={noteText}
                          onChange={(e) => setNoteText(e.target.value)}
                          autoFocus
                        />
                        <input
                          className="input"
                          style={{ padding: '6px 10px', fontSize: '0.82rem', flex: 1, minWidth: 160 }}
                          placeholder="Next window (e.g. Today, 3:30 PM)"
                          value={nextWindowText}
                          onChange={(e) => setNextWindowText(e.target.value)}
                        />
                        <button className="btn sm primary" type="button" onClick={() => handleSaveNote(o.id, o.name)}>Save</button>
                        <button className="btn sm ghost" type="button" onClick={() => setEditingNote(null)}>Cancel</button>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Student View Action Buttons */
                  <div className="row" style={{ marginTop: 12, gap: 8 }}>
                    <button
                      type="button"
                      className={`btn sm ${o.watching ? 'primary' : ''}`}
                      disabled={watchBusy === o.id}
                      onClick={() => handleToggleWatch(o.id)}
                    >
                      {o.watching ? <BellRing size={14} /> : <Bell size={14} />}
                      {o.watching ? 'Subscribed' : 'Notify on change'}
                    </button>
                    <button type="button" className="btn sm" onClick={() => { setBook(o); setBookError(''); }}>
                      <CalendarPlus size={14} /> Book Appointment
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </Card>

      {/* Appointments Section */}
      <div className="section" style={{ marginTop: 28 }}>
        <div className="row between" style={{ marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <CalendarClock size={18} />
              {manage ? 'Student Appointments' : 'My Appointments'}
            </h2>
            <p className="small muted" style={{ marginTop: 4 }}>
              {manage ? 'Confirm, complete, or cancel scheduled office visits.' : 'Track your scheduled campus office slots.'}
            </p>
          </div>
        </div>

        <Card flush className="list">
          {appointmentsLoading ? (
            <Empty text="Loading appointments..." />
          ) : appointments.length === 0 ? (
            <Empty text={manage ? 'No student appointments booked yet.' : 'You have no booked appointments yet.'} />
          ) : (
            appointments.map((apt) => (
              <div className="item" key={apt.id} style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                <div className="grow">
                  <div className="row wrap" style={{ gap: 8 }}>
                    <span className="mono small faint">{apt.id}</span>
                    <strong>{apt.officeName}</strong>
                    <span className={`badge ${APT_TONE[apt.status] || ''}`}>{apt.status}</span>
                  </div>
                  <div className="small muted" style={{ marginTop: 4 }}>
                    Slot: <strong>{apt.slot}</strong>
                    {manage && apt.studentName ? ` · ${apt.studentName}${apt.usn ? ` (${apt.usn})` : ''}` : ''}
                    {apt.createdAt ? ` · Requested ${fmtDate(apt.createdAt)}` : ''}
                  </div>
                  <div className="small" style={{ marginTop: 4 }}>{apt.reason}</div>
                  {apt.staffNote && <div className="small faint" style={{ marginTop: 4 }}>Office note: {apt.staffNote}</div>}

                  {manage && aptNoteId === apt.id && (
                    <div className="row wrap" style={{ marginTop: 8, gap: 8 }}>
                      <input
                        className="input"
                        style={{ maxWidth: 320, padding: '6px 10px', fontSize: '0.82rem' }}
                        placeholder="Optional note for student"
                        value={aptNoteText}
                        onChange={(e) => setAptNoteText(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn sm primary"
                        disabled={aptBusy === apt.id}
                        onClick={() => handleAppointmentUpdate(apt.id, 'Confirmed', aptNoteText)}
                      >
                        Confirm with note
                      </button>
                      <button type="button" className="btn sm ghost" onClick={() => setAptNoteId('')}>Cancel</button>
                    </div>
                  )}
                </div>

                {manage ? (
                  <div className="row wrap" style={{ gap: 6 }}>
                    {apt.status === 'Pending' && (
                      <button
                        type="button"
                        className="btn sm primary"
                        disabled={aptBusy === apt.id}
                        onClick={() => { setAptNoteId(apt.id); setAptNoteText(apt.staffNote || ''); }}
                      >
                        <Check size={13} /> Confirm
                      </button>
                    )}
                    {['Pending', 'Confirmed'].includes(apt.status) && (
                      <>
                        <button
                          type="button"
                          className="btn sm"
                          disabled={aptBusy === apt.id}
                          onClick={() => handleAppointmentUpdate(apt.id, 'Completed')}
                        >
                          Complete
                        </button>
                        <button
                          type="button"
                          className="btn sm ghost"
                          disabled={aptBusy === apt.id}
                          onClick={() => handleAppointmentUpdate(apt.id, 'Cancelled')}
                        >
                          <X size={13} /> Cancel
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  ['Pending', 'Confirmed'].includes(apt.status) && (
                    <button
                      type="button"
                      className="btn sm ghost"
                      disabled={aptBusy === apt.id}
                      onClick={() => handleAppointmentUpdate(apt.id, 'Cancelled')}
                    >
                      <X size={13} /> Cancel
                    </button>
                  )
                )}
              </div>
            ))
          )}
        </Card>
      </div>

      {/* Appointment Booking Modal */}
      {book && (
        <Modal title={`Book Appointment · ${book.name}`} onClose={() => setBook(null)}>
          <div className="stack">
            <Field label="Preferred time slot">
              <select className="select" value={slot} onChange={(e) => setSlot(e.target.value)}>
                <option value="">Select a time slot…</option>
                {['Today, 2:30 PM', 'Today, 3:30 PM', 'Today, 4:30 PM', 'Tomorrow, 10:30 AM', 'Tomorrow, 2:00 PM'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="Purpose of appointment">
              <textarea
                className="textarea"
                placeholder="State your query, document to sign, or issue..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
            {bookError && <p className="small" role="alert" style={{ color: 'var(--bad, #b91c1c)' }}>{bookError}</p>}
            <p className="small faint">
              You will receive a notification if the office updates their availability or confirms your slot.
            </p>
            <button className="btn primary" type="button" onClick={confirm} disabled={booking}>
              {booking ? 'Booking...' : 'Confirm Request'}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
