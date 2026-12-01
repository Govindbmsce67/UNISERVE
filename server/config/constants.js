const DEFAULT_DEPARTMENTS = [
  { code: 'exam', name: 'Examination Section', head: 'Controller of Examinations', description: 'Marks cards, transcripts, revaluation, and exam schedules.' },
  { code: 'accounts', name: 'Accounts Section', head: 'Accounts Officer', description: 'Fee receipts, scholarships, and financial clearances.' },
  { code: 'library', name: 'Central Library', head: 'Librarian', description: 'Library cards, book circulation, and no-dues clearance.' },
  { code: 'hostel', name: 'Hostel Office', head: 'Chief Warden', description: 'Hostel allotment, room changes, and residential complaints.' },
  { code: 'placement', name: 'Placement & Training', head: 'Placement Officer', description: 'Placement verification letters and training documentation.' },
  { code: 'estate', name: 'Estate & Maintenance', head: 'Estate Officer', description: 'Campus facilities, classrooms, water, and Wi-Fi maintenance.' },
  { code: 'academics', name: 'Dean – Academics', head: 'Dean Academics', description: 'Bonafide, study/conduct certificates, and academic affairs.' },
  { code: 'students', name: 'Dean – Student Affairs', head: 'Dean Student Affairs', description: 'ID cards, bus passes, and general student grievances.' },
  { code: 'hod-cse', name: 'CSE Department Office', head: 'HOD, CSE', description: 'Computer Science & Engineering departmental matters.' },
];

const ALLOWED_DEPARTMENTS = DEFAULT_DEPARTMENTS.map((d) => d.code);

const SERVICE_ITEMS = {
  document: {
    bonafide: { title: 'Bonafide certificate', dept: 'academics', days: 2 },
    study: { title: 'Study / conduct certificate', dept: 'academics', days: 3 },
    marks: { title: 'Marks card copy', dept: 'exam', days: 5 },
    transcript: { title: 'Transcript', dept: 'exam', days: 7 },
    feereceipt: { title: 'Fee receipt (duplicate)', dept: 'accounts', days: 2 },
    docverify: { title: 'Original document verification', dept: 'academics', days: 3 },
  },
  service: {
    idcard: { title: 'ID card reissue', dept: 'students', days: 4 },
    nodues: { title: 'Library no-dues', dept: 'library', days: 2 },
    hostelchange: { title: 'Hostel room change', dept: 'hostel', days: 5 },
    busfee: { title: 'Bus pass / transport', dept: 'students', days: 3 },
    placecert: { title: 'Placement documents', dept: 'placement', days: 3 },
  },
  complaint: {
    academic: { title: 'Academic complaint', dept: 'academics', days: 5 },
    hostelc: { title: 'Hostel complaint', dept: 'hostel', days: 3 },
    fees: { title: 'Fee / accounts query', dept: 'accounts', days: 3 },
    general: { title: 'General grievance', dept: 'students', days: 5 },
  },
  maintenance: {
    classroom: { title: 'Classroom / lab fault', dept: 'estate', days: 3 },
    hostelm: { title: 'Hostel maintenance', dept: 'estate', days: 3 },
    washroom: { title: 'Washroom / water', dept: 'estate', days: 2 },
    wifi: { title: 'Wi-Fi / network', dept: 'estate', days: 2 },
  },
};

const ALLOWED_LOCATIONS = [
  'Main Block', 'CSE Block', 'ISE Block', 'Library', 'Auditorium',
  'Canteen', 'Boys Hostel', 'Girls Hostel', 'Sports Ground', 'Other',
];

const ALLOWED_STATUSES = ['Submitted', 'Assigned', 'In review', 'Resolved', 'Rejected'];

const HELP_CATEGORIES = [
  'Documents',
  'Academics',
  'Maintenance',
  'Administration',
  'Technical',
  'Campus',
  'General',
];

module.exports = {
  DEFAULT_DEPARTMENTS,
  ALLOWED_DEPARTMENTS,
  SERVICE_ITEMS,
  ALLOWED_LOCATIONS,
  ALLOWED_STATUSES,
  HELP_CATEGORIES,
};
