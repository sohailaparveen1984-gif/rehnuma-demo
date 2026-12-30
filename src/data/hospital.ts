export type RouteId =
  | 'home'
  | 'about'
  | 'doctors'
  | 'departments'
  | 'appointment'
  | 'facilities'
  | 'rights'
  | 'registration'
  | 'contact'
  | 'admin';

export interface RouteMeta {
  id: RouteId;
  label: string;
  shortLabel: string;
}

export const ROUTES: RouteMeta[] = [
  { id: 'home', label: 'Home', shortLabel: 'Home' },
  { id: 'about', label: 'About Hospital', shortLabel: 'About' },
  { id: 'doctors', label: 'Doctors & Qualifications', shortLabel: 'Doctors' },
  { id: 'departments', label: 'Departments & Treatments', shortLabel: 'Departments' },
  { id: 'appointment', label: 'Book Appointment', shortLabel: 'Appointment' },
  { id: 'facilities', label: 'Charges & Facilities', shortLabel: 'Facilities' },
  { id: 'rights', label: 'Patient Rights & Policies', shortLabel: 'Patient Rights' },
  { id: 'registration', label: 'Registration & Accreditations', shortLabel: 'Registration' },
  { id: 'contact', label: 'Complaints & Contact', shortLabel: 'Contact' },
  { id: 'admin', label: 'Admin Dashboard', shortLabel: 'Admin' },
];

export const HOSPITAL_INFO = {
  name: 'Rehnuma Cosmos Hospital',
  shortName: 'Rehnuma Cosmos',
  alternateListing: 'Rahnuma Cosmos Hospital',
  alternateSource: 'Justdial',
  tagline: 'Better Care, Better Living',
  address:
    'Nahar Khan Sarai Road, opposite Galla Godam, Sheikhupur Road, Samrat Ashok Nagar, Budaun, Uttar Pradesh 243601',
  city: 'Budaun, Uttar Pradesh',
  postalCode: '243601',
  hours: 'Open 24 hours, every day',
  phones: [
    { display: '+91 94576 05483', href: 'tel:+919457605483' },
    { display: '+91 90689 79904', href: 'tel:+919068979904' },
  ],
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=Rehnuma+Cosmos+Hospital+Nahar+Khan+Sarai+Road+opposite+Galla+Godam+Sheikhupur+Road+Samrat+Ashok+Nagar+Budaun+Uttar+Pradesh+243601',
  ratings: {
    googleScore: 4.4,
    googleReviews: 26,
    justdialScore: 5.0,
    highlights: [
      'Short wait times noted across recent patient visits',
      'Clean, sterilised clinical facilities and wards',
      'Dependable obstetrics and gynaecology care',
    ],
  },
};

export const IMAGES = {
  hero: '/assets/aistudio/image_0b8bbb9d.png',
  campus: '/assets/aistudio/hospital-campus.png',
  owner: '/assets/aistudio/owner-portrait.png',
  logo: '/assets/aistudio/hospital-logo.png',
  corridor: '/src/assets/images/about_corridor_1798549958253.jpg',
  diagnostics: '/src/assets/images/dept_diagnostics_1798549956961.jpg',
  maternity: '/src/assets/images/dept_maternity_1798549958732.jpg',
  emergency: '/src/assets/images/dept_emergency_1798549959036.jpg',
};

export interface DoctorRecord {
  id: string;
  name: string;
  initials: string;
  role: string;
  qualifications: string;
  focus: string;
  category: 'leadership' | 'maternity' | 'medicine' | 'surgery' | 'team';
  confirmationPending?: boolean;
  tone: 'teal' | 'violet' | 'slate';
}

export const DOCTORS: DoctorRecord[] = [
  {
    id: 'zubair-khan',
    name: 'Dr. Zubair Khan',
    initials: 'ZK',
    role: 'Managing Director and Owner',
    qualifications: 'B.U.M.S., M.D.',
    focus: 'Hospital leadership, clinical governance, and overall patient care oversight.',
    category: 'leadership',
    tone: 'teal',
  },
  {
    id: 'salma-khan',
    name: 'Dr. Salma Khan',
    initials: 'SK',
    role: 'Obstetrician & Gynaecologist',
    qualifications: 'B.U.M.S., C.G.O.',
    focus: 'Antenatal check-ups, deliveries, and comprehensive women’s health consultations.',
    category: 'maternity',
    tone: 'violet',
  },
  {
    id: 'mohd-faisal-khan',
    name: 'Dr. Mohd Faisal Khan',
    initials: 'MF',
    role: 'General Physician',
    qualifications: 'M.B.B.S.',
    focus: 'Outpatient and inpatient adult medicine, acute fever management, and chronic care.',
    category: 'medicine',
    tone: 'teal',
  },
  {
    id: 'kriti-gupta',
    name: 'Dr. Kriti Gupta',
    initials: 'KG',
    role: 'Surgeon',
    qualifications: 'M.B.B.S., M.S.',
    focus: 'Surgical consultations, operative planning, and post-procedure inpatient recovery.',
    category: 'surgery',
    tone: 'violet',
  },
  {
    id: 'arvind-puri',
    name: 'Dr. Arvind Puri',
    initials: 'AP',
    role: 'General Physician',
    qualifications: 'M.B.B.S. (Kanpur)',
    focus: 'Primary medical assessment, diagnostic work-ups, and ongoing physician follow-up.',
    category: 'medicine',
    tone: 'slate',
  },
  {
    id: 'arbaz-khan',
    name: 'Dr. Arbaz Khan',
    initials: 'AK',
    role: 'Hospital Medical Team',
    qualifications: 'Title & qualification pending confirmation',
    focus: 'Listed as part of the Rehnuma Cosmos Hospital team. Official designation and degree details should be confirmed by the hospital prior to final publication.',
    category: 'team',
    confirmationPending: true,
    tone: 'slate',
  },
  {
    id: 'faryal-ansari',
    name: 'Dr. Faryal Ansari',
    initials: 'FA',
    role: 'Hospital Medical Team',
    qualifications: 'Title & qualification pending confirmation',
    focus: 'Listed as part of the Rehnuma Cosmos Hospital team. Official designation and degree details should be confirmed by the hospital prior to final publication.',
    category: 'team',
    confirmationPending: true,
    tone: 'slate',
  },
];

export interface DepartmentRecord {
  id: string;
  number: string;
  name: string;
  group: 'urgent' | 'specialty' | 'support';
  summary: string;
  scope: string[];
  image?: string;
}

export const DEPARTMENTS: DepartmentRecord[] = [
  {
    id: 'emergency-critical-care',
    number: '01',
    name: 'Emergency & Critical Care',
    group: 'urgent',
    summary:
      'Round-the-clock triage, stabilization, ECG monitoring, nebulizer and oxygen support, and IV care available every day of the year.',
    scope: ['24x7 emergency desk', 'Oxygen & nebulizer support', 'ECG assessment', 'IV fluid stabilization'],
    image: IMAGES.emergency,
  },
  {
    id: 'maternity-gynaecology',
    number: '02',
    name: 'Maternity & Gynaecology',
    group: 'specialty',
    summary:
      'Dedicated women’s healthcare led by Dr. Salma Khan covering antenatal check-ups, safe deliveries, and routine gynaecological care.',
    scope: ['Antenatal check-ups', 'Deliveries', 'Women’s health consultations', 'Postnatal support'],
    image: IMAGES.maternity,
  },
  {
    id: 'general-medicine',
    number: '03',
    name: 'General Medicine',
    group: 'specialty',
    summary:
      'Comprehensive evaluation and ongoing medical management for acute complaints, everyday illnesses, and inpatient observation.',
    scope: ['Adult OPD consultations', 'Inpatient ward care', 'Chronic condition review', 'Preventive guidance'],
  },
  {
    id: 'surgery',
    number: '04',
    name: 'Surgery',
    group: 'specialty',
    summary:
      'Surgical evaluation, operative care, and supervised recovery support coordinated under Dr. Kriti Gupta.',
    scope: ['Surgical assessment', 'Pre-operative evaluation', 'Procedure coordination', 'Post-operative monitoring'],
  },
  {
    id: 'diabetes-thyroid',
    number: '05',
    name: 'Diabetes & Thyroid Care',
    group: 'specialty',
    summary:
      'Structured monitoring and long-term treatment planning for metabolic, blood sugar, and thyroid conditions.',
    scope: ['Glycaemic monitoring', 'Thyroid panel follow-up', 'Medication adjustment', 'Ongoing physician review'],
  },
  {
    id: 'pathology-diagnostics',
    number: '06',
    name: 'Pathology & Diagnostics',
    group: 'support',
    summary:
      'On-site sample collection and diagnostic testing supporting rapid clinical decisions without unnecessary travel outside the campus.',
    scope: ['In-house pathology lab', 'Routine blood panels', 'Infection screening', 'ECG testing'],
    image: IMAGES.diagnostics,
  },
  {
    id: 'pharmacy',
    number: '07',
    name: 'Pharmacy',
    group: 'support',
    summary:
      'In-house dispensary keeping prescribed inpatient and outpatient medicines readily accessible directly inside the hospital.',
    scope: ['In-house medication access', 'Emergency prescriptions', 'Discharge supplies', 'Pharmacist handover'],
  },
  {
    id: 'respiratory-infectious',
    number: '08',
    name: 'Respiratory & Infectious Disease',
    group: 'urgent',
    summary:
      'Targeted evaluation, testing, and supportive inpatient or outpatient care for seasonal infections and respiratory distress.',
    scope: ['Fever evaluation', 'Dengue & malaria management', 'Typhoid care', 'Nebulizer & oxygen therapy'],
  },
];

export interface FacilityRecord {
  id: string;
  number: string;
  title: string;
  detail: string;
  category: 'Clinical' | 'Diagnostic' | 'Access & Payment';
}

export const FACILITIES: FacilityRecord[] = [
  {
    id: 'emergency-24x7',
    number: '01',
    title: '24x7 Emergency Services',
    detail: 'Continuous emergency reception and urgent stabilization open every hour, every day.',
    category: 'Clinical',
  },
  {
    id: 'general-wards',
    number: '02',
    title: 'General Wards & IV Beds',
    detail: 'Clean inpatient general wards and monitored beds equipped for intravenous fluid and medication support.',
    category: 'Clinical',
  },
  {
    id: 'pathology-lab',
    number: '03',
    title: 'In-House Pathology Lab',
    detail: 'On-site diagnostic laboratory supporting timely blood, infection, and metabolic investigations.',
    category: 'Diagnostic',
  },
  {
    id: 'pharmacy',
    number: '04',
    title: 'In-House Pharmacy',
    detail: 'Convenient on-campus pharmacy supplying prescribed medicines for emergency, ward, and OPD patients.',
    category: 'Clinical',
  },
  {
    id: 'ecg',
    number: '05',
    title: 'ECG Monitoring',
    detail: 'Electrocardiography available inside the hospital for timely cardiac rhythm screening and assessment.',
    category: 'Diagnostic',
  },
  {
    id: 'respiratory-support',
    number: '06',
    title: 'Nebulizer & Oxygen Support',
    detail: 'Dedicated respiratory therapy readiness including nebulization and medical oxygen delivery.',
    category: 'Clinical',
  },
  {
    id: 'accessibility',
    number: '07',
    title: 'Wheelchair-Accessible Entrance & Parking',
    detail: 'Step-free arrival access and parking designed for older adults, expectant mothers, and mobility-assisted visitors.',
    category: 'Access & Payment',
  },
  {
    id: 'payments',
    number: '08',
    title: 'Credit Card & NFC Payments',
    detail: 'Modern cashless billing desk accepting credit cards and tap-to-pay NFC transactions.',
    category: 'Access & Payment',
  },
];

export interface PatientRight {
  number: string;
  title: string;
  description: string;
}

export const PATIENT_RIGHTS: PatientRight[] = [
  {
    number: '01',
    title: 'Respectful and dignified care',
    description:
      'Every patient is treated with courtesy, compassion, and respect regardless of background, age, or clinical urgency.',
  },
  {
    number: '02',
    title: 'Clear information on diagnosis and treatment',
    description:
      'Patients and authorized family members may request straightforward explanations of diagnosis, proposed procedures, medications, and expected follow-up.',
  },
  {
    number: '03',
    title: 'Privacy and confidentiality',
    description:
      'Medical records, personal details, and consultation discussions are handled discreetly and shared only with authorized care team members or as required by law.',
  },
  {
    number: '04',
    title: 'Informed consent',
    description:
      'Prior to non-emergency procedures or admissions, clinicians explain potential benefits, risks, and reasonable alternatives before requesting consent.',
  },
  {
    number: '05',
    title: 'Right to seek a second opinion',
    description:
      'Patients remain free to consult another qualified specialist and request copies of available test reports to support independent review.',
  },
  {
    number: '06',
    title: 'Transparent complaints process',
    description:
      'Concerns about care, billing clarity, communication, or facility upkeep may be raised directly with hospital reception or submitted through our Contact page for formal review.',
  },
];

export interface RegistrationSlot {
  id: string;
  title: string;
  statusLabel: string;
  fieldLabel: string;
  placeholderNote: string;
}

export const REGISTRATION_SLOTS: RegistrationSlot[] = [
  {
    id: 'facility-reg',
    title: 'Registered Healthcare Facility',
    statusLabel: 'Placeholder — hospital to supply official registration number',
    fieldLabel: 'Clinical Establishment / CMO Registration No.',
    placeholderNote:
      'Insert the hospital’s verified district or state registration number, issuing authority, and validity period before final publication.',
  },
  {
    id: 'practitioners',
    title: 'Licensed Practitioners',
    statusLabel: 'Placeholder — hospital to supply individual council numbers',
    fieldLabel: 'State Medical / AYUSH Council Registrations',
    placeholderNote:
      'Add verified registration IDs for each consulting physician, surgeon, obstetrician, and team member (including confirmation of titles for Dr. Arbaz Khan and Dr. Faryal Ansari).',
  },
  {
    id: 'accreditation',
    title: 'Quality Accreditation Slot',
    statusLabel: 'Placeholder — optional accreditation certificate details',
    fieldLabel: 'Accreditation / Certification Record',
    placeholderNote:
      'Reserved for NABH entry-level, full accreditation, or other officially awarded healthcare certifications once issued and verified.',
  },
];

export type RegistrationSource = 'website' | 'whatsapp' | 'walk_in';

export interface AppointmentRecord {
  id: string;
  name: string;
  phone: string;
  department: string;
  preferredDate: string;
  notes: string;
  status: 'Scheduled' | 'Confirmed' | 'Rejected' | 'Completed' | 'Cancelled';
  source?: RegistrationSource;
  decisionNote?: string;
  updatedAt?: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface ContactMessageRecord {
  id: string;
  name: string;
  phone: string;
  subject: 'General Enquiry' | 'Billing Estimate' | 'Patient Feedback' | 'Complaint';
  message: string;
  status: 'Open' | 'Reviewed';
  source?: RegistrationSource;
  createdAt: string;
  isDemo?: boolean;
}

export interface EnrolledAdminRecord {
  id: string;
  name: string;
  roleLabel: string;
  phone: string;
  email: string;
  accessLevel: 'owner' | 'staff';
  status: 'active' | 'revoked';
  enrolledAt: string;
}

export interface AuditLogRecord {
  id: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

export interface HospitalDeskSettings {
  whatsappNumber: string;
  deskLabel: string;
  passwordLockEnabled: boolean;
  storageBackend: 'supabase' | 'local';
}

export const SEED_APPOINTMENTS: AppointmentRecord[] = [
  {
    id: 'RCH-DEMO-101',
    name: 'Sample Patient — Antenatal Visit',
    phone: '+91 94576 XXXXX',
    department: 'Maternity & Gynaecology',
    preferredDate: new Date().toISOString().slice(0, 10),
    notes: 'Demo entry for routine consultation scheduling preview.',
    status: 'Confirmed',
    createdAt: 'Today, 09:15',
    isDemo: true,
  },
  {
    id: 'RCH-DEMO-102',
    name: 'Sample Patient — Fever Evaluation',
    phone: '+91 90689 XXXXX',
    department: 'Respiratory & Infectious Disease',
    preferredDate: new Date().toISOString().slice(0, 10),
    notes: 'Demo entry illustrating blood panel and physician review request.',
    status: 'Scheduled',
    createdAt: 'Today, 10:40',
    isDemo: true,
  },
  {
    id: 'RCH-DEMO-103',
    name: 'Sample Patient — Thyroid Follow-up',
    phone: '+91 94576 XXXXX',
    department: 'Diabetes & Thyroid Care',
    preferredDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    notes: 'Demo entry showing upcoming consultation queue.',
    status: 'Scheduled',
    createdAt: 'Yesterday, 17:20',
    isDemo: true,
  },
];

export const SEED_MESSAGES: ContactMessageRecord[] = [
  {
    id: 'MSG-DEMO-201',
    name: 'Sample Enquiry — Diagnostics',
    phone: '+91 94576 XXXXX',
    subject: 'Billing Estimate',
    message: 'Demo message requesting approximate consultation and ECG estimate before visiting.',
    status: 'Open',
    createdAt: 'Today, 08:50',
    isDemo: true,
  },
  {
    id: 'MSG-DEMO-202',
    name: 'Sample Feedback — Cleanliness',
    phone: '+91 90689 XXXXX',
    subject: 'Patient Feedback',
    message: 'Demo feedback note highlighting short waiting time during morning OPD.',
    status: 'Reviewed',
    createdAt: 'Yesterday, 14:05',
    isDemo: true,
  },
];
