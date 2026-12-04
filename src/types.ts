export type AppLanguage = 'th' | 'en';

export type ShiftCode = 'A' | 'B' | 'C' | 'D' | 'OFF';

export type LeaveTypeId =
  | 'ANNUAL'
  | 'PERSONAL'
  | 'SICK_CERT'
  | 'SICK_NO_CERT'
  | 'ABSENT'
  | 'SWAP';

export type EditableLeaveCategory =
  | 'PERSONAL'
  | 'SICK_CERT'
  | 'SICK_NO_CERT'
  | 'ABSENT';

export type StaffId = string;

export interface ShiftDefinition {
  code: ShiftCode;
  label: string;
  shortTime: string;
  start: string | null;
  end: string | null;
  badgeTextClass: string;
  badgeBgClass: string;
}

export interface StaffMember {
  id: StaffId;
  name: string;
  shortName: string;
  engName: string;
  position?: string;
  positionEn?: string;
  offDayName: string;
  offDayIndex: number;
  defaultQuota: number;
  defaultPin: string;
  avatarBgClass: string;
  schedule: Record<number, ShiftCode>;
  nightWatchDays: number[];
}

export interface PolicyBannerContent {
  th: string;
  en: string;
}

export interface LeaveTypeDefinition {
  id: LeaveTypeId;
  label: string;
  shortLabel: string;
  deductQuota: boolean;
  textClass: string;
  surfaceClass: string;
}

export interface CheckInRecord {
  id: string;
  work_date: string;
  staff_id: StaffId;
  shift_code: ShiftCode;
  checkin_time: string;
  status: 'ON_TIME' | 'LATE';
  early_checkin_approved?: boolean;
  checkout_time?: string;
  checkout_type?: 'REGULAR' | 'EARLY_APPROVED';
  checkout_note?: string;
}

export interface LeaveRecord {
  id: string;
  work_date: string;
  staff_id: StaffId;
  shift_code: ShiftCode;
  leave_type: LeaveTypeId;
  note: string;
}

export type ScheduleEventCategory =
  | 'SCHOOL_BREAK'
  | 'SCHOOL_OPEN'
  | 'FAMILY_TRIP'
  | 'SPECIAL_NOTE';

export interface ScheduleEvent {
  id: string;
  title: string;
  start_date: string;
  end_date: string;
  category: ScheduleEventCategory;
  note: string;
}

export type LeaveRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface LeaveRequest {
  id: string;
  staff_id: StaffId;
  start_date: string;
  end_date: string;
  leave_type: LeaveTypeId;
  note: string;
  status: LeaveRequestStatus;
  created_at: string;
  reviewed_at?: string;
  admin_note?: string;
}

export interface AppDataState {
  quotas: Record<string, number>;
  staffPins: Record<string, string>;
  checkIns: Record<string, CheckInRecord>;
  adminLogs: LeaveRecord[];
  leaveAdjustments?: Partial<Record<string, Partial<Record<EditableLeaveCategory, number>>>>;
  scheduleEvents?: ScheduleEvent[];
  leaveRequests?: LeaveRequest[];
  staffMembers?: StaffMember[];
  policyBanner?: PolicyBannerContent;
  dailyEarlyCodes?: Record<string, string>;
}

export interface AppConfig {
  adminPin: string;
  supabaseUrl: string;
  supabaseKey: string;
}

export type EvaluationState =
  | 'ADMIN_LOGGED'
  | 'CHECKED_IN_ON_TIME'
  | 'CHECKED_IN_LATE'
  | 'WEEKLY_OFF'
  | 'MISSING_ALERT'
  | 'WAITING_CHECKIN';

export interface StaffEvaluation {
  state: EvaluationState;
  shift: ShiftDefinition;
  checkInRecord?: CheckInRecord;
  adminLog?: LeaveRecord;
  leaveTypeObj?: LeaveTypeDefinition;
  replacedForStaff?: StaffMember | null;
  originalShift?: ShiftDefinition;
}
