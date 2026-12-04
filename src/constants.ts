import type {
  AppLanguage,
  LeaveTypeDefinition,
  LeaveTypeId,
  PolicyBannerContent,
  ScheduleEventCategory,
  ShiftCode,
  ShiftDefinition,
  StaffId,
  StaffMember,
} from './types';

export const SHIFTS: Record<ShiftCode, ShiftDefinition> = {
  A: {
    code: 'A',
    label: 'กะ A (05:30 - 13:30)',
    shortTime: '05:30 - 13:30',
    start: '05:30',
    end: '13:30',
    badgeTextClass: 'text-sky-800',
    badgeBgClass: 'bg-sky-50 border-sky-200',
  },
  B: {
    code: 'B',
    label: 'กะ B (07:00 - 15:00)',
    shortTime: '07:00 - 15:00',
    start: '07:00',
    end: '15:00',
    badgeTextClass: 'text-orange-800',
    badgeBgClass: 'bg-orange-50 border-orange-200',
  },
  C: {
    code: 'C',
    label: 'กะ C (09:00 - 17:00)',
    shortTime: '09:00 - 17:00',
    start: '09:00',
    end: '17:00',
    badgeTextClass: 'text-amber-800',
    badgeBgClass: 'bg-amber-50 border-amber-200',
  },
  D: {
    code: 'D',
    label: 'กะ D (15:00 - 23:00)',
    shortTime: '15:00 - 23:00',
    start: '15:00',
    end: '23:00',
    badgeTextClass: 'text-rose-800',
    badgeBgClass: 'bg-rose-50 border-rose-200',
  },
  OFF: {
    code: 'OFF',
    label: 'วันหยุดประจำสัปดาห์ (Off)',
    shortTime: 'Off',
    start: null,
    end: null,
    badgeTextClass: 'text-slate-600',
    badgeBgClass: 'bg-slate-100 border-slate-200',
  },
};

export const SHIFT_LABELS_EN: Record<ShiftCode, string> = {
  A: 'Shift A (05:30 - 13:30)',
  B: 'Shift B (07:00 - 15:00)',
  C: 'Shift C (09:00 - 17:00)',
  D: 'Shift D (15:00 - 23:00)',
  OFF: 'Weekly Off',
};

export function getShiftLabel(code: ShiftCode, lang: AppLanguage = 'th'): string {
  if (lang === 'en') {
    return SHIFT_LABELS_EN[code] || code;
  }
  return SHIFTS[code]?.label || code;
}

export const STAFF_AVATAR_COLORS = [
  { value: 'bg-blue-600', labelTh: 'น้ำเงิน', labelEn: 'Blue' },
  { value: 'bg-violet-600', labelTh: 'ม่วง', labelEn: 'Violet' },
  { value: 'bg-rose-600', labelTh: 'ชมพูเข้ม', labelEn: 'Rose' },
  { value: 'bg-teal-600', labelTh: 'เขียวมรกต', labelEn: 'Teal' },
  { value: 'bg-emerald-600', labelTh: 'เขียว', labelEn: 'Emerald' },
  { value: 'bg-amber-600', labelTh: 'ส้มทอง', labelEn: 'Amber' },
  { value: 'bg-indigo-600', labelTh: 'คราม', labelEn: 'Indigo' },
  { value: 'bg-slate-700', labelTh: 'เทาเข้ม', labelEn: 'Slate' },
];

export const STAFF_POSITION_PRESETS: Array<{ th: string; en: string }> = [
  { th: 'พี่เลี้ยงเด็ก', en: 'Nanny' },
  { th: 'หัวหน้าพี่เลี้ยง', en: 'Head Nanny' },
  { th: 'ผู้ช่วยพี่เลี้ยง', en: 'Assistant Nanny' },
  { th: 'พี่เลี้ยงกะดึก', en: 'Night Nanny' },
  { th: 'แม่บ้าน', en: 'Housekeeper' },
  { th: 'คนขับรถ', en: 'Driver' },
];

export const DEFAULT_POLICY_BANNER: PolicyBannerContent = {
  th: [
    'ระเบียบการลาและโควต้าวันหยุด · โควต้าวันหยุด 30 วันต่อปี (ไม่รวมวันหยุดปกติ) · วันนักขัตฤกษ์ พนักงานเข้างานปกตินับเป็นวันธรรมดา',
    'ลากิจและลาป่วยรวมอยู่ในโควต้า 30 วัน · แจ้งลาฉุกเฉินล่วงหน้าอย่างน้อย 8 ชั่วโมง · ใน 1 เดือน ไม่สามารถลางานยาวเกิน 14 วันติดต่อกัน',
    'แจ้งลาหยุดยาวต่อเนื่องล่วงหน้าอย่างน้อย 15 วัน (ผู้ที่แจ้งลาก่อนจะได้รับสิทธิ์วันลาก่อน)',
    '🔴 สำหรับผู้ใดไม่ใช้วันหยุดในปีทำงาน ไม่สามารถทบไปปีถัดไปได้ ถือว่าผู้นั้นยินยอมสละสิทธิ์วันลาโดยชอบธรรม',
  ].join('\n'),
  en: [
    'Leave Policy & Quota · Annual quota: 30 days/year (excluding weekly off days) · Public holidays worked count as regular workdays',
    'Personal & sick leave are included in the 30-day quota · Emergency leave: at least 8 hrs notice · Max 14 consecutive leave days per month',
    'Extended consecutive leave: at least 15 days advance notice (first-come, first-served priority)',
    '🔴 Unused leave days cannot be carried over to the next working year; unused days are lawfully forfeited.',
  ].join('\n'),
};

const LEGACY_POLICY_TH_DEFAULTS = new Set<string>([
  'โควต้าวันหยุด 25 วันต่อปี (ไม่รวมวันหยุดปกติ) · วันนักขัตฤกษ์พนักงานเข้างานปกตินับเป็นวันธรรมดา\nลากิจลาป่วยรวมอยู่ในโควต้า 25 วัน · แจ้งลาฉุกเฉินก่อน 8 ชั่วโมง · แจ้งลาหยุดยาวต่อเนื่อง ก่อน 15 วัน',
  'โควต้าวันหยุด 30 วันต่อปี (ไม่รวมวันหยุดปกติ) · วันนักขัตฤกษ์พนักงานเข้างานปกตินับเป็นวันธรรมดา\nลากิจลาป่วยรวมอยู่ในโควต้า 30 วัน · แจ้งลาฉุกเฉินก่อน 8 ชั่วโมง · แจ้งลาหยุดยาวต่อเนื่อง ก่อน 15 วัน',
]);

const LEGACY_POLICY_EN_DEFAULTS = new Set<string>([
  'Annual Leave Quota: 25 days/year (excluding weekly off days) · Public holidays worked count as regular workdays\nPersonal & sick leave are included in the 25-day quota · Emergency leave: 8 hrs notice · Extended consecutive leave: 15 days notice',
  'Annual Leave Quota: 30 days/year (excluding weekly off days) · Public holidays worked count as regular workdays\nPersonal & sick leave are included in the 30-day quota · Emergency leave: 8 hrs notice · Extended consecutive leave: 15 days notice',
]);

export function upgradeLegacyPolicyBanner(
  banner?: Partial<PolicyBannerContent> | null
): PolicyBannerContent {
  const rawTh = typeof banner?.th === 'string' ? banner.th.trim() : '';
  const rawEn = typeof banner?.en === 'string' ? banner.en.trim() : '';
  return {
    th:
      !rawTh || LEGACY_POLICY_TH_DEFAULTS.has(rawTh)
        ? DEFAULT_POLICY_BANNER.th
        : banner!.th!,
    en:
      !rawEn || LEGACY_POLICY_EN_DEFAULTS.has(rawEn)
        ? DEFAULT_POLICY_BANNER.en
        : banner!.en!,
  };
}

export const STAFF_LIST: StaffMember[] = [
  {
    id: 'ek',
    name: 'พี่เอก',
    shortName: 'เอก',
    engName: "P'Ek",
    position: 'พี่เลี้ยงเด็ก',
    positionEn: 'Nanny',
    offDayName: 'วันอาทิตย์',
    offDayIndex: 0,
    defaultQuota: 30,
    defaultPin: '1111',
    avatarBgClass: 'bg-blue-600',
    schedule: { 1: 'D', 2: 'A', 3: 'D', 4: 'D', 5: 'D', 6: 'B', 0: 'OFF' },
    nightWatchDays: [1, 5],
  },
  {
    id: 'kade',
    name: 'พี่เกด',
    shortName: 'เกด',
    engName: "P'Kade",
    position: 'พี่เลี้ยงเด็ก',
    positionEn: 'Nanny',
    offDayName: 'วันพฤหัสบดี',
    offDayIndex: 4,
    defaultQuota: 30,
    defaultPin: '2222',
    avatarBgClass: 'bg-violet-600',
    schedule: { 1: 'D', 2: 'D', 3: 'A', 4: 'OFF', 5: 'D', 6: 'D', 0: 'B' },
    nightWatchDays: [2, 6],
  },
  {
    id: 'kik',
    name: 'พี่กิ๊ก',
    shortName: 'กิ๊ก',
    engName: "P'Kik",
    position: 'พี่เลี้ยงเด็ก',
    positionEn: 'Nanny',
    offDayName: 'วันศุกร์',
    offDayIndex: 5,
    defaultQuota: 30,
    defaultPin: '3333',
    avatarBgClass: 'bg-rose-600',
    schedule: { 1: 'D', 2: 'D', 3: 'D', 4: 'A', 5: 'OFF', 6: 'C', 0: 'C' },
    nightWatchDays: [3],
  },
  {
    id: 'kuk',
    name: 'พี่กุ๊ก',
    shortName: 'กุ๊ก',
    engName: "P'Kuk",
    position: 'พี่เลี้ยงเด็ก',
    positionEn: 'Nanny',
    offDayName: 'วันเสาร์',
    offDayIndex: 6,
    defaultQuota: 30,
    defaultPin: '4444',
    avatarBgClass: 'bg-teal-600',
    schedule: { 1: 'A', 2: 'D', 3: 'D', 4: 'D', 5: 'A', 6: 'OFF', 0: 'D' },
    nightWatchDays: [4, 0],
  },
];

export const LEAVE_TYPES: Record<LeaveTypeId, LeaveTypeDefinition> = {
  ANNUAL: {
    id: 'ANNUAL',
    label: 'ใช้วันหยุด (หักโควตา 30 วัน)',
    shortLabel: 'ใช้วันหยุด 30 วัน',
    deductQuota: true,
    textClass: 'text-blue-800',
    surfaceClass: 'bg-blue-50 border-blue-200',
  },
  PERSONAL: {
    id: 'PERSONAL',
    label: 'ลากิจ / วันหยุดส่วนตัว (หักโควตา 30 วัน)',
    shortLabel: 'ลากิจ (ส่วนตัว)',
    deductQuota: true,
    textClass: 'text-violet-800',
    surfaceClass: 'bg-violet-50 border-violet-200',
  },
  SICK_CERT: {
    id: 'SICK_CERT',
    label: 'ลาป่วย มีใบรับรองแพทย์ (หักโควตา 30 วัน)',
    shortLabel: 'ลาป่วย (มีใบรับรองแพทย์)',
    deductQuota: true,
    textClass: 'text-emerald-800',
    surfaceClass: 'bg-emerald-50 border-emerald-200',
  },
  SICK_NO_CERT: {
    id: 'SICK_NO_CERT',
    label: 'ลาป่วย ไม่มีใบรับรองแพทย์ (หักโควตา 30 วัน)',
    shortLabel: 'ลาป่วย (ไม่มีใบรับรองแพทย์)',
    deductQuota: true,
    textClass: 'text-amber-800',
    surfaceClass: 'bg-amber-50 border-amber-200',
  },
  ABSENT: {
    id: 'ABSENT',
    label: 'ขาดงาน / ไม่แจ้งล่วงหน้า (หักโควตา 30 วัน)',
    shortLabel: 'ขาดงาน',
    deductQuota: true,
    textClass: 'text-red-800',
    surfaceClass: 'bg-red-50 border-red-200',
  },
  SWAP: {
    id: 'SWAP',
    label: 'แลกกะกับเพื่อน (ไม่หักวัน)',
    shortLabel: 'แลกกะกับเพื่อน',
    deductQuota: false,
    textClass: 'text-slate-700',
    surfaceClass: 'bg-slate-100 border-slate-300',
  },
};

export const LEAVE_TYPES_EN: Record<
  LeaveTypeId,
  { label: string; shortLabel: string }
> = {
  ANNUAL: {
    label: 'Annual Leave (Deduct from 30-day quota)',
    shortLabel: 'Annual Leave',
  },
  PERSONAL: {
    label: 'Personal Leave (Deduct from 30-day quota)',
    shortLabel: 'Personal Leave',
  },
  SICK_CERT: {
    label: 'Sick Leave w/ Medical Cert (Deduct quota)',
    shortLabel: 'Sick (Med Cert)',
  },
  SICK_NO_CERT: {
    label: 'Sick Leave w/o Medical Cert (Deduct quota)',
    shortLabel: 'Sick (No Cert)',
  },
  ABSENT: {
    label: 'Absent / Unexcused (Deduct quota)',
    shortLabel: 'Absent',
  },
  SWAP: {
    label: 'Shift Swap (No deduction)',
    shortLabel: 'Shift Swap',
  },
};

export function getLeaveTypeText(
  id: LeaveTypeId,
  lang: AppLanguage = 'th'
): { label: string; shortLabel: string } {
  if (lang === 'en') {
    return LEAVE_TYPES_EN[id] || LEAVE_TYPES_EN.ANNUAL;
  }
  const def = LEAVE_TYPES[id] || LEAVE_TYPES.ANNUAL;
  return { label: def.label, shortLabel: def.shortLabel };
}

export const THAI_DAYS = [
  'อาทิตย์',
  'จันทร์',
  'อังคาร',
  'พุธ',
  'พฤหัสบดี',
  'ศุกร์',
  'เสาร์',
];

export const EN_DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const THAI_SHORT_DAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
export const EN_SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

export const EN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const TEST_DAY_2027_DATES: Record<number, string> = {
  1: '2027-01-04', // จันทร์
  2: '2027-01-05', // อังคาร
  3: '2027-01-06', // พุธ
  4: '2027-01-07', // พฤหัสบดี
  5: '2027-01-08', // ศุกร์
  6: '2027-01-09', // เสาร์
  0: '2027-01-10', // อาทิตย์
};

export const NIGHT_WATCH_BY_DAY: Record<number, StaffId> = {
  1: 'ek',
  2: 'kade',
  3: 'kik',
  4: 'kuk',
  5: 'ek',
  6: 'kade',
  0: 'kuk',
};

export const SCHEDULE_EVENT_CATEGORIES: Record<
  ScheduleEventCategory,
  {
    id: ScheduleEventCategory;
    label: string;
    labelEn: string;
    textClass: string;
    surfaceClass: string;
  }
> = {
  SCHOOL_BREAK: {
    id: 'SCHOOL_BREAK',
    label: 'ช่วงปิดเทอม',
    labelEn: 'School Break',
    textClass: 'text-amber-800',
    surfaceClass: 'bg-amber-50 border-amber-200',
  },
  SCHOOL_OPEN: {
    id: 'SCHOOL_OPEN',
    label: 'วันเปิดเทอม',
    labelEn: 'School Term Starts',
    textClass: 'text-sky-800',
    surfaceClass: 'bg-sky-50 border-sky-200',
  },
  FAMILY_TRIP: {
    id: 'FAMILY_TRIP',
    label: 'ทริป / เดินทาง / หยุดพิเศษ',
    labelEn: 'Trip / Special Holiday',
    textClass: 'text-rose-800',
    surfaceClass: 'bg-rose-50 border-rose-200',
  },
  SPECIAL_NOTE: {
    id: 'SPECIAL_NOTE',
    label: 'หมายเหตุกำหนดการทั่วไป',
    labelEn: 'General Schedule Note',
    textClass: 'text-slate-700',
    surfaceClass: 'bg-slate-100 border-slate-200',
  },
};

export const SUPABASE_SQL_SCRIPT = `-- 1. ตารางโควตาวันหยุดและรหัส PIN ส่วนตัวพี่เลี้ยง (2027)
CREATE TABLE IF NOT EXISTS staff_quotas (
  staff_id TEXT PRIMARY KEY,
  quota_days INTEGER NOT NULL DEFAULT 30,
  staff_pin TEXT NOT NULL DEFAULT '1111',
  leave_adjustments JSONB NOT NULL DEFAULT '{}'::jsonb
);

ALTER TABLE staff_quotas
  ADD COLUMN IF NOT EXISTS leave_adjustments JSONB NOT NULL DEFAULT '{}'::jsonb;

INSERT INTO staff_quotas (staff_id, quota_days, staff_pin) VALUES
  ('ek', 30, '1111'),
  ('kade', 30, '2222'),
  ('kik', 30, '3333'),
  ('kuk', 30, '4444')
ON CONFLICT (staff_id) DO NOTHING;

-- 2. ตารางบันทึกการกดเข้า-ออกงานรายวัน
CREATE TABLE IF NOT EXISTS attendance_logs (
  id TEXT PRIMARY KEY,
  work_date TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  shift_code TEXT NOT NULL,
  checkin_time TEXT NOT NULL,
  status TEXT NOT NULL,
  early_checkin_approved BOOLEAN DEFAULT false,
  checkout_time TEXT,
  checkout_type TEXT,
  checkout_note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE attendance_logs
  ADD COLUMN IF NOT EXISTS early_checkin_approved BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS checkout_time TEXT,
  ADD COLUMN IF NOT EXISTS checkout_type TEXT,
  ADD COLUMN IF NOT EXISTS checkout_note TEXT;

-- 3. ตารางบันทึกสรุปวันหยุด/หมายเหตุโดยแอดมิน
CREATE TABLE IF NOT EXISTS leave_records (
  id TEXT PRIMARY KEY,
  work_date TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  shift_code TEXT NOT NULL,
  leave_type TEXT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. ตารางกำหนดการและวันหยุดล่วงหน้า (เช่น ปิดเทอม / เปิดเทอม)
CREATE TABLE IF NOT EXISTS schedule_events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'SCHOOL_BREAK',
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. ตารางคำขอแจ้งลาล่วงหน้าจากพนักงาน
CREATE TABLE IF NOT EXISTS leave_requests (
  id TEXT PRIMARY KEY,
  staff_id TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  leave_type TEXT NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING',
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  admin_note TEXT
);

-- 6. ตารางตั้งค่าระบบ (รายชื่อพนักงาน & ข้อความกติกาหน้าแรก)
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- เปิดใช้งาน RLS และอนุญาตการเข้าถึงผ่าน API
ALTER TABLE staff_quotas ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedule_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public access staff_quotas" ON staff_quotas FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public access attendance_logs" ON attendance_logs FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public access leave_records" ON leave_records FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public access schedule_events" ON schedule_events FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public access leave_requests" ON leave_requests FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public access app_settings" ON app_settings FOR ALL USING (true) WITH CHECK (true);`;
