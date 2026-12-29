export const SPECIALTIES = [
  {
    key: 'pharmacy',
    label: 'Pharmacy',
    shortLabel: 'Pharmacy',
    icon: 'bi-capsule',
    placeholder: 'e.g. City Care Pharmacy',
    homePath: '/pharmacy',
    modules: ['pharmacy', 'prescriptions'],
    roleSlug: 'pharmacist',
  },
  {
    key: 'dental',
    label: 'Dental Clinic',
    shortLabel: 'Dental Clinic',
    icon: 'bi-droplet-half',
    placeholder: 'e.g. Bright Smile Dental Clinic',
    homePath: '/dental-clinic',
    modules: ['dental', 'clinical_core', 'prescriptions'],
    roleSlug: 'dentist',
  },
  {
    key: 'eye',
    label: 'Eye / Optometry Clinic',
    shortLabel: 'Eye Clinic',
    icon: 'bi-eye',
    placeholder: 'e.g. ClearVision Eye Clinic',
    homePath: '/eye-clinic',
    modules: ['eye', 'clinical_core', 'prescriptions'],
    roleSlug: 'optometrist',
  },
  {
    key: 'ent',
    label: 'ENT Clinic',
    shortLabel: 'ENT Clinic',
    icon: 'bi-ear',
    placeholder: 'e.g. Harmony ENT Clinic',
    homePath: '/ent-clinic',
    modules: ['ent', 'clinical_core', 'prescriptions'],
    roleSlug: 'ent-specialist',
  },
  {
    key: 'laboratory',
    label: 'Medical Laboratory',
    shortLabel: 'Laboratory',
    icon: 'bi-droplet',
    placeholder: 'e.g. Apex Medical Diagnostic Lab',
    homePath: '/laboratory',
    modules: ['laboratory'],
    roleSlug: 'lab-technician',
  },
  {
    key: 'radiology',
    label: 'Radiology & Imaging',
    shortLabel: 'Radiology',
    icon: 'bi-radioactive',
    placeholder: 'e.g. Precision Imaging Center',
    homePath: '/radiology',
    modules: ['radiology'],
    roleSlug: 'radiologist',
  },
  {
    key: 'cardiology',
    label: 'Cardiology Clinic',
    shortLabel: 'Cardiology',
    icon: 'bi-heart-pulse',
    placeholder: 'e.g. HeartCare Cardiology Center',
    homePath: '/cardiology',
    modules: ['cardiology', 'clinical_core', 'prescriptions'],
    roleSlug: 'cardiologist',
  },
  {
    key: 'physiotherapy',
    label: 'Physiotherapy Clinic',
    shortLabel: 'Physiotherapy',
    icon: 'bi-activity',
    placeholder: 'e.g. ActiveLife Physio Clinic',
    homePath: '/physiotherapy',
    modules: ['physiotherapy', 'clinical_core', 'prescriptions'],
    roleSlug: 'physiotherapist',
  },
  {
    key: 'psychiatry',
    label: 'Psychiatry Clinic',
    shortLabel: 'Psychiatry',
    icon: 'bi-emoji-smile',
    placeholder: 'e.g. MindWell Clinic',
    homePath: '/psychiatry',
    modules: ['psychiatry', 'clinical_core', 'prescriptions'],
    roleSlug: 'psychiatrist',
  },
  {
    key: 'radiotherapy',
    label: 'Radiotherapy & Oncology',
    shortLabel: 'Radiotherapy',
    icon: 'bi-bandaid',
    placeholder: 'e.g. Hope Oncology Center',
    homePath: '/radiotherapy',
    modules: ['radiotherapy', 'clinical_core', 'prescriptions'],
    roleSlug: 'oncologist',
  },
  {
    key: 'all',
    label: 'Full Hospital / Multi-Specialty (Admin)',
    shortLabel: 'Multi-Specialty',
    icon: 'bi-hospital',
    placeholder: 'e.g. St. Mary Multi-Specialty Hospital',
    homePath: '/dashboard',
    modules: ['*'],
    roleSlug: 'admin',
  },
];

export const ROLE_MAP = {
  admin: 'all',
  pharmacist: 'pharmacy',
  dentist: 'dental',
  optometrist: 'eye',
  'ent-specialist': 'ent',
  'lab-technician': 'laboratory',
  radiologist: 'radiology',
  physiotherapist: 'physiotherapy',
  psychiatrist: 'psychiatry',
  cardiologist: 'cardiology',
  oncologist: 'radiotherapy',
};

export const PATH_MODULE_MAP = [
  { prefix: '/dashboard', module: 'general_dashboard' },
  { prefix: '/eye-clinic', module: 'eye' },
  { prefix: '/ent-clinic', module: 'ent' },
  { prefix: '/dental-clinic', module: 'dental' },
  { prefix: '/cardiology', module: 'cardiology' },
  { prefix: '/psychiatry', module: 'psychiatry' },
  { prefix: '/physiotherapy', module: 'physiotherapy' },
  { prefix: '/radiotherapy', module: 'radiotherapy' },
  { prefix: '/laboratory', module: 'laboratory' },
  { prefix: '/radiology', module: 'radiology' },
  { prefix: '/pharmacy', module: 'pharmacy' },
  { prefix: '/stock-management', module: 'pharmacy' },
  { prefix: '/prescriptions', module: 'prescriptions' },
  { prefix: '/visits', module: 'clinical_core' },
  { prefix: '/triage', module: 'clinical_core' },
  { prefix: '/consultations', module: 'clinical_core' },
  { prefix: '/appointments', module: 'clinical_core' },
  { prefix: '/queues', module: 'clinical_core' },
  { prefix: '/admissions', module: 'clinical_core' },
  { prefix: '/billing', module: 'billing' },
  { prefix: '/hmo-nhia', module: 'billing' },
  { prefix: '/service-prices', module: 'service_prices' },
  { prefix: '/reports', module: 'reports' },
  { prefix: '/audit-logs', module: 'audit' },
  { prefix: '/users', module: 'users' },
  { prefix: '/settings', module: 'settings' },
  { prefix: '/subscription', module: 'subscription' },
];

export const STAFF_ROLE_RULES = {
  doctor: {
    homePath: null,
    allowed: ['general_dashboard', 'clinical_core', 'prescriptions', 'eye', 'ent', 'dental', 'cardiology', 'physiotherapy', 'psychiatry', 'radiotherapy', 'laboratory', 'radiology', 'pharmacy', 'reports'],
    denied: ['users', 'settings', 'subscription'],
  },
  nurse: {
    homePath: '/queues',
    allowed: ['clinical_core', 'prescriptions'],
    denied: ['general_dashboard', 'users', 'settings', 'subscription', 'billing', 'service_prices', 'reports', 'audit', 'pharmacy', 'laboratory', 'radiology', 'eye', 'ent', 'dental', 'cardiology', 'physiotherapy', 'psychiatry', 'radiotherapy'],
  },
  accountant: {
    homePath: '/billing',
    allowed: ['billing', 'service_prices', 'reports', 'audit'],
    denied: ['general_dashboard', 'users', 'settings', 'subscription', 'clinical_core', 'prescriptions', 'pharmacy', 'laboratory', 'radiology', 'eye', 'ent', 'dental', 'cardiology', 'physiotherapy', 'psychiatry', 'radiotherapy'],
  },
  receptionist: {
    homePath: '/patients',
    allowed: ['clinical_core', 'billing'],
    denied: ['general_dashboard', 'users', 'settings', 'subscription', 'service_prices', 'reports', 'audit', 'prescriptions', 'pharmacy', 'laboratory', 'radiology', 'eye', 'ent', 'dental', 'cardiology', 'physiotherapy', 'psychiatry', 'radiotherapy'],
  },
  'desk-officer': {
    homePath: '/patients',
    allowed: ['clinical_core', 'billing'],
    denied: ['general_dashboard', 'users', 'settings', 'subscription', 'service_prices', 'reports', 'audit', 'prescriptions', 'pharmacy', 'laboratory', 'radiology', 'eye', 'ent', 'dental', 'cardiology', 'physiotherapy', 'psychiatry', 'radiotherapy'],
  },
  cashier: {
    homePath: '/billing',
    allowed: ['billing', 'pharmacy'],
    denied: ['general_dashboard', 'users', 'settings', 'subscription', 'service_prices', 'reports', 'audit', 'clinical_core', 'prescriptions', 'laboratory', 'radiology', 'eye', 'ent', 'dental', 'cardiology', 'physiotherapy', 'psychiatry', 'radiotherapy'],
  },
};

const OPERATIONAL_MODULES = ['users', 'settings', 'subscription', 'billing', 'service_prices', 'reports', 'audit'];

export const INDIVIDUAL_SPECIALTIES = SPECIALTIES.filter((s) => s.key !== 'all');

export function normalizeSpecialties(input, fallback = 'all') {
  const validKeys = SPECIALTIES.map((s) => s.key);
  const individualKeys = INDIVIDUAL_SPECIALTIES.map((s) => s.key);

  let raw = [];
  if (Array.isArray(input)) {
    raw = input;
  } else if (typeof input === 'string' && input.trim() !== '') {
    raw = input.split(',').map((s) => s.trim());
  }

  const valid = [...new Set(raw.filter((k) => validKeys.includes(k)))];
  if (valid.length === 0) return [validKeys.includes(fallback) ? fallback : 'all'];
  if (valid.includes('all')) return ['all'];
  if (individualKeys.length > 0 && individualKeys.every((k) => valid.includes(k))) {
    return ['all'];
  }
  return valid;
}

export function getSpecialtyMeta(key) {
  return SPECIALTIES.find((s) => s.key === key) || null;
}

export function formatSpecialtiesLabel(specs) {
  const arr = normalizeSpecialties(specs);
  if (arr.includes('all')) return 'Multi-Specialty';
  return arr.map((k) => getSpecialtyMeta(k)?.shortLabel || k).join(' + ');
}

export function getEffectiveSpecialties(user) {
  if (!user) return ['all'];
  if (user.is_super_admin) return ['super_admin'];
  if (Array.isArray(user.effective_specialties) && user.effective_specialties.length > 0) {
    return user.effective_specialties;
  }

  const tenantSpecs = normalizeSpecialties(
    user.tenant?.specialties,
    user.tenant?.specialty || 'all'
  );
  const roleSlug = user.role?.slug || (typeof user.role === 'string' ? user.role : null);
  const roleSpec = roleSlug ? ROLE_MAP[roleSlug] : null;

  if (!(tenantSpecs.length === 1 && tenantSpecs[0] === 'all')) {
    if (roleSpec && roleSpec !== 'all' && tenantSpecs.includes(roleSpec)) {
      return [roleSpec];
    }
    if (user.specialty && user.specialty !== 'all' && tenantSpecs.includes(user.specialty) && roleSlug !== 'admin') {
      return [user.specialty];
    }
    return tenantSpecs;
  }

  if (user.specialty && user.specialty !== 'all') return [user.specialty];
  return [ROLE_MAP[roleSlug] || 'all'];
}

export function getEffectiveSpecialty(user) {
  return getEffectiveSpecialties(user)[0] || 'all';
}

export function getHomePath(user) {
  if (!user) return '/login';
  if (user.is_super_admin) return '/super-admin';
  if (user.home_path) return user.home_path;

  const spec = getEffectiveSpecialty(user);
  return getSpecialtyMeta(spec)?.homePath || '/dashboard';
}

export function canAccessPath(user, path) {
  if (!user) return false;

  if (path === '/super-admin' || path.startsWith('/super-admin/')) {
    return Boolean(user.is_super_admin);
  }

  if (user.is_super_admin) return true;

  const match = PATH_MODULE_MAP.find(
    (entry) => path === entry.prefix || path.startsWith(entry.prefix + '/')
  );

  if (!match) return true;

  const roleSlug = user.role?.slug || (typeof user.role === 'string' ? user.role : null);
  if (roleSlug && roleSlug !== 'admin') {
    const rule = STAFF_ROLE_RULES[roleSlug];
    if (rule) {
      if (rule.denied.includes(match.module)) return false;
      if (!rule.allowed.includes(match.module)) return false;
    } else if (['users', 'settings', 'subscription'].includes(match.module)) {
      return false;
    }
  }

  if (OPERATIONAL_MODULES.includes(match.module)) {
    return true;
  }

  const specs = getEffectiveSpecialties(user);
  if (specs.includes('all')) return true;

  return specs.some((spec) => {
    const meta = getSpecialtyMeta(spec);
    return Boolean(meta && (meta.modules.includes('*') || meta.modules.includes(match.module)));
  });
}
