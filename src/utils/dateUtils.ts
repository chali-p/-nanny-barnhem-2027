import {
  DEFAULT_POLICY_BANNER,
  EN_DAYS,
  EN_MONTHS,
  EN_SHORT_DAYS,
  LEAVE_TYPES,
  SHIFTS,
  STAFF_LIST,
  THAI_DAYS,
  THAI_MONTHS,
  THAI_SHORT_DAYS,
  getLeaveTypeText,
  getShiftLabel,
} from '../constants';
import type {
  AppDataState,
  AppLanguage,
  EditableLeaveCategory,
  PolicyBannerContent,
  ShiftDefinition,
  StaffEvaluation,
  StaffId,
  StaffMember,
} from '../types';

export function getActiveStaffList(data?: AppDataState): StaffMember[] {
  if (data?.staffMembers && data.staffMembers.length > 0) {
    return data.staffMembers;
  }
  return STAFF_LIST;
}

export function getEffectivePolicyBanner(data?: AppDataState): PolicyBannerContent {
  const pb = data?.policyBanner;
  return {
    th: pb?.th !== undefined ? pb.th : DEFAULT_POLICY_BANNER.th,
    en: pb?.en !== undefined ? pb.en : DEFAULT_POLICY_BANNER.en,
  };
}

export function getStaffDisplayName(
  staff: StaffMember,
  lang: AppLanguage = 'th'
): string {
  if (lang === 'en') {
    return staff.engName?.trim() || staff.name;
  }
  return staff.name;
}

export function getStaffShortDisplayName(
  staff: StaffMember,
  lang: AppLanguage = 'th'
): string {
  if (lang === 'en') {
    const clean = (staff.engName || '').replace(/^P['’]\s*/i, '').trim();
    return clean || staff.shortName;
  }
  return staff.shortName;
}

export function getDayNameByLang(
  dayIdx: number,
  lang: AppLanguage = 'th'
): string {
  if (lang === 'en') {
    return EN_DAYS[dayIdx] || '';
  }
  return THAI_DAYS[dayIdx] ? `วัน${THAI_DAYS[dayIdx]}` : '';
}

export function getShortDayNames(lang: AppLanguage = 'th'): string[] {
  return lang === 'en' ? EN_SHORT_DAYS : THAI_SHORT_DAYS;
}

export function getMonthNames(lang: AppLanguage = 'th'): string[] {
  return lang === 'en' ? EN_MONTHS : THAI_MONTHS;
}

export function formatYearDisplay(year: number, lang: AppLanguage = 'th'): number {
  return lang === 'en' ? year : year + 543;
}

export function formatTimeUnit(timeStr: string, lang: AppLanguage = 'th'): string {
  return lang === 'en' ? timeStr : `${timeStr} น.`;
}

export function getRealTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getRealCurrentTimeStr(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

export function getDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

export function formatThaiDate(
  dateStr: string,
  lang: AppLanguage = 'th'
): string {
  if (!dateStr || !dateStr.includes('-')) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  if (lang === 'en') {
    const dayName = EN_DAYS[dateObj.getDay()];
    const monthName = EN_MONTHS[m - 1];
    return `${dayName}, ${d} ${monthName} ${y}`;
  }
  const dayName = THAI_DAYS[dateObj.getDay()];
  const monthName = THAI_MONTHS[m - 1];
  return `วัน${dayName}ที่ ${d} ${monthName} ${y + 543}`;
}

export function formatThaiDateRange(
  startStr: string,
  endStr: string,
  lang: AppLanguage = 'th'
): string {
  if (!startStr) return '';
  if (!endStr || endStr <= startStr) {
    return formatThaiDate(startStr, lang);
  }
  const [sy, sm, sd] = startStr.split('-').map(Number);
  const [ey, em, ed] = endStr.split('-').map(Number);
  if (lang === 'en') {
    if (sy === ey && sm === em) {
      return `${sd} - ${ed} ${EN_MONTHS[sm - 1]} ${sy}`;
    }
    return `${sd} ${EN_MONTHS[sm - 1]} ${sy} - ${ed} ${EN_MONTHS[em - 1]} ${ey}`;
  }
  if (sy === ey && sm === em) {
    return `${sd} - ${ed} ${THAI_MONTHS[sm - 1]} ${sy + 543}`;
  }
  return `${sd} ${THAI_MONTHS[sm - 1]} ${sy + 543} - ${ed} ${THAI_MONTHS[em - 1]} ${ey + 543}`;
}

export function addOneMonthStr(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const targetMonthZero = m;
  const targetYear = y + Math.floor(targetMonthZero / 12);
  const normalizedMonthZero = targetMonthZero % 12;
  const maxDaysInTargetMonth = new Date(
    targetYear,
    normalizedMonthZero + 1,
    0
  ).getDate();
  const clampedDay = Math.min(d, maxDaysInTargetMonth);
  return `${targetYear}-${String(normalizedMonthZero + 1).padStart(2, '0')}-${String(
    clampedDay
  ).padStart(2, '0')}`;
}

export function enumerateDateRange(startStr: string, endStr: string): string[] {
  if (!startStr) return [];
  const end = endStr && endStr >= startStr ? endStr : startStr;
  const [sy, sm, sd] = startStr.split('-').map(Number);
  const [ey, em, ed] = end.split('-').map(Number);
  const cur = new Date(sy, sm - 1, sd);
  const last = new Date(ey, em - 1, ed);
  const dates: string[] = [];
  let guard = 0;
  while (cur <= last && guard < 366) {
    const yy = cur.getFullYear();
    const mm = String(cur.getMonth() + 1).padStart(2, '0');
    const dd = String(cur.getDate()).padStart(2, '0');
    dates.push(`${yy}-${mm}-${dd}`);
    cur.setDate(cur.getDate() + 1);
    guard += 1;
  }
  return dates;
}

export function extractDateStrFromTimestamp(ts?: string): string {
  if (!ts) return '';
  if (ts.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(ts)) {
    const parsed = new Date(ts);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, '0');
      const d = String(parsed.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  return ts.slice(0, 10);
}

export function getDaysBetween(fromDateStr: string, toDateStr: string): number {
  if (!fromDateStr || !toDateStr) return 0;
  const [fy, fm, fd] = fromDateStr.split('-').map(Number);
  const [ty, tm, td] = toDateStr.split('-').map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return 0;
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.max(0, Math.round((toUtc - fromUtc) / 86400000));
}

export function isStaffAbsentOnDate(
  staffId: StaffId,
  dateStr: string,
  data?: AppDataState
): boolean {
  if (!data) return false;
  const hasLeaveLog = data.adminLogs.some(
    (l) =>
      l.work_date === dateStr &&
      l.staff_id === staffId &&
      l.leave_type !== 'SWAP'
  );
  if (hasLeaveLog) return true;
  return (data.leaveRequests || []).some(
    (r) =>
      r.staff_id === staffId &&
      r.status === 'APPROVED' &&
      r.leave_type !== 'SWAP' &&
      r.start_date <= dateStr &&
      dateStr <= r.end_date
  );
}

export function getStaffEffectiveShift(
  staff: StaffMember,
  dateStr: string,
  data?: AppDataState
): {
  shift: ShiftDefinition;
  replacedForStaff: StaffMember | null;
  originalShift: ShiftDefinition;
} {
  const dayIdx = getDayOfWeek(dateStr);
  const code = staff.schedule[dayIdx] || 'OFF';
  const originalShift = SHIFTS[code] || SHIFTS.OFF;

  if (!data) {
    return { shift: originalShift, replacedForStaff: null, originalShift };
  }

  const activeList = getActiveStaffList(data);
  const findStaff = (id: StaffId) =>
    activeList.find((s) => s.id === id) || null;

  if (staff.id === 'kik') {
    if (dayIdx === 1 && isStaffAbsentOnDate('kuk', dateStr, data)) {
      return {
        shift: SHIFTS.A,
        replacedForStaff: findStaff('kuk'),
        originalShift,
      };
    }
    if (dayIdx === 2 && isStaffAbsentOnDate('ek', dateStr, data)) {
      return {
        shift: SHIFTS.A,
        replacedForStaff: findStaff('ek'),
        originalShift,
      };
    }
    if (dayIdx === 3 && isStaffAbsentOnDate('kade', dateStr, data)) {
      return {
        shift: SHIFTS.A,
        replacedForStaff: findStaff('kade'),
        originalShift,
      };
    }
    if (dayIdx === 6 && isStaffAbsentOnDate('ek', dateStr, data)) {
      return {
        shift: SHIFTS.B,
        replacedForStaff: findStaff('ek'),
        originalShift,
      };
    }
    if (dayIdx === 0 && isStaffAbsentOnDate('kade', dateStr, data)) {
      return {
        shift: SHIFTS.B,
        replacedForStaff: findStaff('kade'),
        originalShift,
      };
    }
  }

  if (staff.id === 'kuk') {
    if (dayIdx === 4 && isStaffAbsentOnDate('kik', dateStr, data)) {
      return {
        shift: SHIFTS.A,
        replacedForStaff: findStaff('kik'),
        originalShift,
      };
    }
  }

  return { shift: originalShift, replacedForStaff: null, originalShift };
}

export function getStaffShiftForDate(
  staff: StaffMember,
  dateStr: string,
  data?: AppDataState
): ShiftDefinition {
  return getStaffEffectiveShift(staff, dateStr, data).shift;
}

export function evaluateStaffStatus(
  staff: StaffMember,
  dateStr: string,
  currentTimeStr: string,
  effectiveTodayStr: string,
  data: AppDataState
): StaffEvaluation {
  const key = `${dateStr}_${staff.id}`;
  const { shift, replacedForStaff, originalShift } = getStaffEffectiveShift(
    staff,
    dateStr,
    data
  );
  const checkInRecord = data.checkIns[key];
  const adminLog = data.adminLogs.find(
    (l) => l.work_date === dateStr && l.staff_id === staff.id
  );

  if (adminLog) {
    return {
      state: 'ADMIN_LOGGED',
      shift,
      adminLog,
      leaveTypeObj: LEAVE_TYPES[adminLog.leave_type] || LEAVE_TYPES.ANNUAL,
      replacedForStaff,
      originalShift,
    };
  }

  if (checkInRecord) {
    return {
      state:
        checkInRecord.status === 'LATE'
          ? 'CHECKED_IN_LATE'
          : 'CHECKED_IN_ON_TIME',
      shift,
      checkInRecord,
      replacedForStaff,
      originalShift,
    };
  }

  if (shift.code === 'OFF') {
    return { state: 'WEEKLY_OFF', shift, replacedForStaff, originalShift };
  }

  if (dateStr < effectiveTodayStr) {
    return { state: 'MISSING_ALERT', shift, replacedForStaff, originalShift };
  }

  if (dateStr === effectiveTodayStr && shift.start) {
    const nowMins = timeToMinutes(currentTimeStr);
    const startMins = timeToMinutes(shift.start);
    if (nowMins > startMins + 15) {
      return { state: 'MISSING_ALERT', shift, replacedForStaff, originalShift };
    }
  }

  return { state: 'WAITING_CHECKIN', shift, replacedForStaff, originalShift };
}

export function isShiftLate(
  shiftStart: string | null,
  timeStr: string
): boolean {
  if (!shiftStart) return false;
  return timeToMinutes(timeStr) > timeToMinutes(shiftStart) + 15;
}

export function getStaffPin(data: AppDataState, staffId: StaffId): string {
  const activeList = getActiveStaffList(data);
  const staff = activeList.find((s) => s.id === staffId);
  return data.staffPins?.[staffId] || staff?.defaultPin || '1111';
}

export function getStaffLeaveLogCount(
  data: AppDataState,
  staffId: StaffId,
  category: EditableLeaveCategory,
  targetYear?: number
): number {
  return data.adminLogs.filter(
    (l) =>
      l.staff_id === staffId &&
      l.leave_type === category &&
      (targetYear === undefined || l.work_date.startsWith(`${targetYear}-`))
  ).length;
}

export function getStaffLeaveStatCount(
  data: AppDataState,
  staffId: StaffId,
  category: EditableLeaveCategory,
  targetYear?: number
): number {
  const baseCount = getStaffLeaveLogCount(data, staffId, category, targetYear);
  const applyAdjustments = targetYear === undefined || targetYear === 2027;
  const adjustment = applyAdjustments
    ? data.leaveAdjustments?.[staffId]?.[category] ?? 0
    : 0;
  return Math.max(0, baseCount + adjustment);
}

const EDITABLE_LEAVE_CATEGORIES: EditableLeaveCategory[] = [
  'PERSONAL',
  'SICK_CERT',
  'SICK_NO_CERT',
  'ABSENT',
];

export function getStaffQuotaSummary(
  data: AppDataState,
  staff: StaffMember,
  targetYear?: number
): { baseQuota: number; usedDays: number; remainingQuota: number } {
  const baseQuota = data.quotas[staff.id] ?? staff.defaultQuota;
  const staffLogs = data.adminLogs.filter(
    (l) =>
      l.staff_id === staff.id &&
      (targetYear === undefined || l.work_date.startsWith(`${targetYear}-`))
  );
  const annualUsed = staffLogs.filter(
    (l) => l.leave_type === 'ANNUAL' && l.shift_code !== 'OFF'
  ).length;

  const applyAdjustments = targetYear === undefined || targetYear === 2027;
  const extraUsed = EDITABLE_LEAVE_CATEGORIES.reduce((sum, cat) => {
    const workingLogs = staffLogs.filter(
      (l) => l.leave_type === cat && l.shift_code !== 'OFF'
    ).length;
    const adjustment = applyAdjustments
      ? data.leaveAdjustments?.[staff.id]?.[cat] ?? 0
      : 0;
    return sum + Math.max(0, workingLogs + adjustment);
  }, 0);

  const usedDays = annualUsed + extraUsed;
  return {
    baseQuota,
    usedDays,
    remainingQuota: baseQuota - usedDays,
  };
}

export function exportAttendanceToCSV(
  data: AppDataState,
  isTestMode: boolean,
  effectiveDateStr: string,
  targetYear = 2027,
  lang: AppLanguage = 'th'
): void {
  const activeList = getActiveStaffList(data);
  const headers =
    lang === 'en'
      ? [
          'Date',
          'Staff Name (TH)',
          'English Name',
          'Regular Shift',
          'Leave Type',
          'Deduct Quota (25/yr)',
          'Admin Note',
        ]
      : [
          'วันที่',
          'ชื่อพี่เลี้ยง',
          'ชื่อภาษาอังกฤษ',
          'กะงานปกติ',
          'ประเภทการหยุด',
          'หักโควตา 25 วัน/ปี',
          'หมายเหตุแอดมิน',
        ];

  const sortedLogs = [...data.adminLogs].sort((a, b) =>
    a.work_date.localeCompare(b.work_date)
  );

  const rows = sortedLogs.map((log) => {
    const staff = activeList.find((s) => s.id === log.staff_id);
    const lType = LEAVE_TYPES[log.leave_type] || LEAVE_TYPES.ANNUAL;
    const lTypeText = getLeaveTypeText(log.leave_type, lang);
    const isDeducted = lType.deductQuota && log.shift_code !== 'OFF';
    return [
      log.work_date,
      staff ? staff.name : log.staff_id,
      staff ? staff.engName : '',
      getShiftLabel(log.shift_code, lang),
      lTypeText.shortLabel,
      isDeducted ? '1' : '0',
      `"${(log.note || '').replace(/"/g, '""')}"`,
    ].join(',');
  });

  rows.push('');
  if (lang === 'en') {
    rows.push(`Annual Leave Quota Summary ${targetYear} (25 days/year),,,,,`);
    rows.push(
      'Staff Name,Weekly Off,Base Quota,Used Days,Remaining Days,Other Leave Stats'
    );
  } else {
    rows.push(`สรุปโควตาวันหยุดคงเหลือ ปี ${targetYear} (25 วัน/ปี),,,,,`);
    rows.push(
      'ชื่อพี่เลี้ยง,วันหยุดประจำสัปดาห์,โควตาตั้งต้น,ใช้ไปแล้ว,คงเหลือ (วัน),สถิติการลาอื่นๆ'
    );
  }

  activeList.forEach((staff) => {
    const { baseQuota: baseQ, usedDays: used, remainingQuota: rem } =
      getStaffQuotaSummary(data, staff, targetYear);
    const pCount = getStaffLeaveStatCount(data, staff.id, 'PERSONAL', targetYear);
    const scCount = getStaffLeaveStatCount(data, staff.id, 'SICK_CERT', targetYear);
    const sncCount = getStaffLeaveStatCount(data, staff.id, 'SICK_NO_CERT', targetYear);
    const abCount = getStaffLeaveStatCount(data, staff.id, 'ABSENT', targetYear);
    const offLabel = getDayNameByLang(staff.offDayIndex, lang);

    if (lang === 'en') {
      rows.push(
        `${getStaffDisplayName(staff, 'en')},${offLabel},${baseQ},${used},${rem},"Personal ${pCount} | Sick(Cert) ${scCount} | Sick(No Cert) ${sncCount} | Absent ${abCount}"`
      );
    } else {
      rows.push(
        `${staff.name},${offLabel},${baseQ},${used},${rem},"ลากิจ ${pCount} | ป่วย(มีใบฯ) ${scCount} | ป่วย(ไม่มีใบฯ) ${sncCount} | ขาด ${abCount}"`
      );
    }
  });

  const events = [...(data.scheduleEvents || [])].sort((a, b) =>
    a.start_date.localeCompare(b.start_date)
  );
  if (events.length > 0) {
    rows.push('');
    if (lang === 'en') {
      rows.push('Upcoming Schedule Events & Holidays,,,,,');
      rows.push('Start Date,End Date,Title,Category,Note,');
    } else {
      rows.push('กำหนดการและวันหยุดล่วงหน้า (เช่น ปิดเทอม / เปิดเทอม),,,,,');
      rows.push('วันที่เริ่มต้น,วันที่สิ้นสุด,หัวข้อกำหนดการ,ประเภท,หมายเหตุ,');
    }
    events.forEach((ev) => {
      rows.push(
        [
          ev.start_date,
          ev.end_date,
          `"${(ev.title || '').replace(/"/g, '""')}"`,
          ev.category,
          `"${(ev.note || '').replace(/"/g, '""')}"`,
          '',
        ].join(',')
      );
    });
  }

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const prefix = isTestMode ? 'TEST_' : '';
  const filename =
    lang === 'en'
      ? `${prefix}Nanny_Attendance_Leave_Report_2027_${effectiveDateStr}.csv`
      : `${prefix}รายงานลงเวลาและวันลาพี่เลี้ยง_2027_${effectiveDateStr}.csv`;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
