import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  CalendarRange,
  Check,
  CheckCircle2,
  Clock,
  ClockAlert,
  Copy,
  Download,
  Edit2,
  Edit3,
  FileSpreadsheet,
  FileText,
  History,
  KeyRound,
  Moon,
  Pencil,
  PieChart,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  DAY_ORDER,
  DEFAULT_POLICY_BANNER,
  EN_SHORT_DAYS,
  LEAVE_TYPES,
  SCHEDULE_EVENT_CATEGORIES,
  THAI_SHORT_DAYS,
  getLeaveTypeText,
  getShiftLabel,
} from '../constants';
import type {
  AppDataState,
  EditableLeaveCategory,
  LeaveRequest,
  PolicyBannerContent,
  ScheduleEvent,
  StaffId,
  StaffMember,
} from '../types';
import {
  enumerateDateRange,
  evaluateStaffStatus,
  extractDateStrFromTimestamp,
  formatDurationMinutes,
  formatThaiDate,
  formatThaiDateRange,
  formatTimeUnit,
  formatYearDisplay,
  getActiveStaffList,
  getCheckoutAvailability,
  getDailyEarlyLeaveCode,
  getDayNameByLang,
  getDaysBetween,
  getEffectivePolicyBanner,
  getLeaveNoticeDaysForDate,
  getStaffDisplayName,
  getStaffLeaveStatCount,
  getStaffPin,
  getStaffPositionLabel,
  getStaffQuotaSummary,
  getStaffShiftForDate,
  getStaffShortDisplayName,
} from '../utils/dateUtils';
import { exportCalendarToExcel } from '../utils/exportCalendar';
import { useLanguage } from '../utils/i18n';

interface AdminViewProps {
  adminDate: string;
  effectiveTodayDate: string;
  effectiveTime: string;
  isTestModeUnlocked: boolean;
  data: AppDataState;
  onOpenAdminEditModal: (staffId: StaffId, dateStr: string) => void;
  onPromptEditQuota: (staffId: StaffId) => void;
  onPromptEditStaffPin: (staffId: StaffId) => void;
  onPromptEditLeaveStat: (
    staffId: StaffId,
    category: EditableLeaveCategory
  ) => void;
  onOpenAddScheduleEvent: () => void;
  onOpenEditScheduleEvent: (event: ScheduleEvent) => void;
  onDeleteScheduleEvent: (id: string) => void;
  onApproveLeaveRequest: (request: LeaveRequest) => void;
  onRejectLeaveRequest: (request: LeaveRequest) => void;
  onDeleteLeaveRequest: (id: string) => void;
  onSavePolicyBanner: (banner: PolicyBannerContent) => void;
  onOpenAddStaffModal: () => void;
  onOpenEditStaffModal: (staff: StaffMember) => void;
  onPromptDeleteStaff: (staff: StaffMember) => void;
  onRegenerateDailyCode: (dateStr: string) => void;
  onExportCSV: () => void;
  onOpenHistoryResetModal?: () => void;
}

export function AdminView({
  adminDate,
  effectiveTodayDate,
  effectiveTime,
  isTestModeUnlocked,
  data,
  onOpenAdminEditModal,
  onPromptEditQuota,
  onPromptEditStaffPin,
  onPromptEditLeaveStat,
  onOpenAddScheduleEvent,
  onOpenEditScheduleEvent,
  onDeleteScheduleEvent,
  onApproveLeaveRequest,
  onRejectLeaveRequest,
  onDeleteLeaveRequest,
  onSavePolicyBanner,
  onOpenAddStaffModal,
  onOpenEditStaffModal,
  onPromptDeleteStaff,
  onRegenerateDailyCode,
  onExportCSV,
  onOpenHistoryResetModal,
}: AdminViewProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const activeStaff = getActiveStaffList(data);
  const currentPolicy = getEffectivePolicyBanner(data);
  const dailyEarlyCode = getDailyEarlyLeaveCode(adminDate, data);

  const [copiedDailyCode, setCopiedDailyCode] = useState(false);
  const [policyThDraft, setPolicyThDraft] = useState(currentPolicy.th);
  const [policyEnDraft, setPolicyEnDraft] = useState(currentPolicy.en);

  useEffect(() => {
    setPolicyThDraft(currentPolicy.th);
    setPolicyEnDraft(currentPolicy.en);
  }, [currentPolicy.th, currentPolicy.en]);

  const [filterStaffId, setFilterStaffId] = useState<'ALL' | StaffId>('ALL');
  const [quotaYear, setQuotaYear] = useState<number>(() =>
    Math.max(2027, Number(adminDate.slice(0, 4)) || 2027)
  );
  const availableQuotaYears = Array.from(
    new Set([
      2026,
      2027,
      2028,
      ...data.adminLogs
        .map((l) => Number(l.work_date.slice(0, 4)))
        .filter((y) => !Number.isNaN(y)),
    ])
  ).sort((a, b) => a - b);

  const filteredLogs = [...data.adminLogs]
    .filter((l) => (filterStaffId === 'ALL' ? true : l.staff_id === filterStaffId))
    .sort((a, b) => b.work_date.localeCompare(a.work_date));

  const sortedEvents = [...(data.scheduleEvents || [])].sort((a, b) =>
    a.start_date.localeCompare(b.start_date)
  );
  const eventsOnAdminDate = sortedEvents.filter(
    (ev) => ev.start_date <= adminDate && adminDate <= ev.end_date
  );

  const sortedRequests = [...(data.leaveRequests || [])].sort((a, b) => {
    if (a.status === 'PENDING' && b.status !== 'PENDING') return -1;
    if (a.status !== 'PENDING' && b.status === 'PENDING') return 1;
    return b.created_at.localeCompare(a.created_at);
  });
  const pendingRequestsCount = sortedRequests.filter(
    (r) => r.status === 'PENDING'
  ).length;

  const shortDayLabels = isEn ? EN_SHORT_DAYS : THAI_SHORT_DAYS;

  return (
    <div className="space-y-8">
      {/* Editable Home Policy Banner Card */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-[0_1px_3px_rgba(23,21,18,0.04)] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-heading font-bold text-lg sm:text-xl text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-rose-600 shrink-0" />
              <span>
                {isEn
                  ? 'Home Policy & Rules Banner (Editable)'
                  : 'แก้ไขข้อความรายละเอียด & กติกาหน้าแรก (อิสระ)'}
              </span>
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {isEn
                ? 'Edit the notice shown at the top of the home page in both Thai and English.'
                : 'แก้ไขข้อความในแถบด้านบนหน้าแรกได้อิสระทั้งภาษาไทยและภาษาอังกฤษ'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPolicyThDraft(DEFAULT_POLICY_BANNER.th);
                setPolicyEnDraft(DEFAULT_POLICY_BANNER.en);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-heading font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Reset Default' : 'รีเซ็ตค่าเริ่มต้น'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onSavePolicyBanner({
                  th: policyThDraft.trim() || DEFAULT_POLICY_BANNER.th,
                  en: policyEnDraft.trim() || DEFAULT_POLICY_BANNER.en,
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-heading font-bold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Save Banner' : 'บันทึกข้อความ'}</span>
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {isEn ? 'Thai Text (TH)' : 'ข้อความภาษาไทย (TH)'}
            </label>
            <textarea
              rows={4}
              value={policyThDraft}
              onChange={(e) => setPolicyThDraft(e.target.value)}
              className="w-full bg-slate-50 focus:bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {isEn ? 'English Text (EN)' : 'ข้อความภาษาอังกฤษ (EN)'}
            </label>
            <textarea
              rows={4}
              value={policyEnDraft}
              onChange={(e) => setPolicyEnDraft(e.target.value)}
              className="w-full bg-slate-50 focus:bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
        </div>
      </section>

      {/* Staff Roster & Shift Schedule Management Section */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-[0_1px_3px_rgba(23,21,18,0.04)] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-heading font-bold text-lg sm:text-xl text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-rose-600 shrink-0" />
              <span>
                {isEn
                  ? `Staff Roster & Shift Schedules (${activeStaff.length})`
                  : `จัดการรายชื่อพนักงาน & ตารางกะงาน (${activeStaff.length} คน)`}
              </span>
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {isEn
                ? 'Add, edit, or remove staff members, English display names, PINs, weekly shifts, and night watch days.'
                : 'เพิ่ม แก้ไข หรือลบรายชื่อพนักงาน ชื่อภาษาอังกฤษ รหัส PIN ตารางกะงาน และวันอยู่เวรไนท์วอช'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddStaffModal}
            className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white font-heading font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>{isEn ? 'Add Staff' : 'เพิ่มพนักงาน'}</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeStaff.map((staff) => {
            const staffPin = getStaffPin(data, staff.id);
            const quotaDays = data.quotas[staff.id] ?? staff.defaultQuota;
            const sBadge = getStaffShortDisplayName(staff, lang);
            return (
              <div
                key={staff.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-xl ${staff.avatarBgClass} text-white font-heading font-bold text-sm flex items-center justify-center shrink-0`}
                    >
                      {sBadge}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="font-heading font-bold text-base text-slate-900 truncate">
                          {staff.name}{' '}
                          <span className="text-xs font-normal text-slate-500">
                            ({staff.engName})
                          </span>
                        </h3>
                        <span aria-hidden="true" className="text-slate-300 text-xs">
                          ·
                        </span>
                        <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                          {getStaffPositionLabel(staff, lang)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 font-mono-num mt-0.5">
                        PIN: <span className="font-bold text-slate-900">{staffPin}</span>{' '}
                        · {isEn ? 'Quota:' : 'โควตา:'}{' '}
                        <span className="font-bold text-emerald-700">
                          {quotaDays} {isEn ? 'days' : 'วัน'}
                        </span>{' '}
                        · {isEn ? 'Off:' : 'หยุด:'}{' '}
                        <span className="font-semibold text-rose-700">
                          {getDayNameByLang(staff.offDayIndex, lang)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenEditStaffModal(staff)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-700 hover:text-rose-700 font-heading font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
                    >
                      <Edit2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Edit' : 'แก้ไข'}</span>
                    </button>
                    {activeStaff.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onPromptDeleteStaff(staff)}
                        aria-label={isEn ? 'Remove staff' : 'ลบพนักงาน'}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Compact 7-day shift & night watch strip */}
                <div className="grid grid-cols-7 gap-1 pt-2 border-t border-slate-200/80 text-center">
                  {DAY_ORDER.map((dIdx) => {
                    const code = staff.schedule[dIdx] || 'OFF';
                    const isNw = staff.nightWatchDays.includes(dIdx);
                    return (
                      <div
                        key={dIdx}
                        className={`rounded-lg px-1 py-1 border text-[11px] ${
                          code === 'OFF'
                            ? 'bg-rose-50/70 border-rose-200 text-rose-700'
                            : 'bg-white border-slate-200 text-slate-800'
                        }`}
                      >
                        <div className="text-[10px] text-slate-500">
                          {shortDayLabels[dIdx]}
                        </div>
                        <div className="font-heading font-bold flex items-center justify-center gap-0.5">
                          <span>{code === 'OFF' ? 'Off' : code}</span>
                          {isNw && (
                            <Moon className="w-2.5 h-2.5 text-indigo-600 shrink-0" />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Advance Leave Requests Approval Panel */}
      <section
        className={`bg-white rounded-2xl border shadow-[0_1px_3px_rgba(23,21,18,0.04)] p-5 sm:p-6 ${
          pendingRequestsCount > 0 ? 'border-amber-300' : 'border-slate-200'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <CalendarPlus className="w-5 h-5 text-amber-600 shrink-0" />
              <h2 className="font-heading font-bold text-lg sm:text-xl text-slate-900">
                {isEn ? 'Advance Leave Requests' : 'คำขอแจ้งลาล่วงหน้า'}
              </h2>
              {pendingRequestsCount > 0 && (
                <span className="font-mono-num text-xs font-bold text-amber-700">
                  {isEn
                    ? `· ${pendingRequestsCount} Pending`
                    : `· รออนุมัติ ${pendingRequestsCount} รายการ`}
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500 mt-1">
              {isEn
                ? 'Approving automatically logs leave dates on the calendar and deducts working days from quota (weekly Off days excluded).'
                : 'เมื่อกดอนุมัติ ระบบจะบันทึกวันลาลงปฏิทินและหักโควตาวันทำงาน (ไม่นับวันหยุดประจำสัปดาห์ Off) ให้อัตโนมัติ'}
            </p>
          </div>
        </div>

        {sortedRequests.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            {isEn
              ? 'No advance leave requests submitted yet.'
              : 'ยังไม่มีคำขอแจ้งลาล่วงหน้าจากพนักงาน'}
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {sortedRequests.map((req) => {
              const staff = activeStaff.find((s) => s.id === req.staff_id);
              const lType = LEAVE_TYPES[req.leave_type] || LEAVE_TYPES.ANNUAL;
              const lTypeText = getLeaveTypeText(req.leave_type, lang);
              const dates = enumerateDateRange(req.start_date, req.end_date);
              const workingDays = staff
                ? dates.filter(
                    (d) => getStaffShiftForDate(staff, d, data).code !== 'OFF'
                  ).length
                : dates.length;
              const offDays = dates.length - workingDays;
              const submittedDate = extractDateStrFromTimestamp(req.created_at);
              const noticeDays = submittedDate
                ? getDaysBetween(submittedDate, req.start_date)
                : 0;

              const reqYear = Number(req.start_date.slice(0, 4)) || 2027;
              const { baseQuota, usedDays, remainingQuota } = staff
                ? getStaffQuotaSummary(data, staff, reqYear)
                : { baseQuota: 30, usedDays: 0, remainingQuota: 30 };

              return (
                <div
                  key={req.id}
                  className={`py-4 first:pt-2 last:pb-2 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                    req.status === 'APPROVED'
                      ? 'bg-emerald-50/50 border border-emerald-200 rounded-xl px-4 my-2'
                      : ''
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {staff && (
                      <span
                        className={`w-10 h-10 rounded-xl ${staff.avatarBgClass} text-white font-heading font-bold flex items-center justify-center shrink-0`}
                      >
                        {getStaffShortDisplayName(staff, lang)}
                      </span>
                    )}
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-heading font-bold text-base text-slate-900">
                          {staff ? getStaffDisplayName(staff, lang) : req.staff_id}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className={`text-xs font-bold ${lType.textClass}`}>
                          {lTypeText.shortLabel}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span
                          className={`font-mono-num text-xs font-bold ${
                            req.status === 'APPROVED'
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {isEn
                            ? `${noticeDays}d notice`
                            : `แจ้งล่วงหน้า ${noticeDays} วัน`}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        {req.status === 'PENDING' && (
                          <span className="text-xs font-heading font-bold text-amber-700">
                            {isEn ? 'Pending' : 'รออนุมัติ'}
                          </span>
                        )}
                        {req.status === 'APPROVED' && (
                          <span className="text-xs font-heading font-bold text-emerald-700">
                            {isEn ? 'Approved' : 'อนุมัติแล้ว'}
                          </span>
                        )}
                        {req.status === 'REJECTED' && (
                          <span className="text-xs font-heading font-bold text-red-600">
                            {isEn ? 'Rejected' : 'ไม่อนุมัติ'}
                          </span>
                        )}
                      </div>

                      <p className="text-xs sm:text-sm text-slate-700 font-medium">
                        {submittedDate
                          ? isEn
                            ? `Submitted ${formatThaiDate(submittedDate, 'en')} → `
                            : `แจ้งเมื่อ ${formatThaiDate(submittedDate, 'th')} → `
                          : ''}
                        {isEn ? 'Dates:' : 'ช่วงที่ขอลา:'}{' '}
                        {formatThaiDateRange(req.start_date, req.end_date, lang)}{' '}
                        <span className="text-slate-500 font-normal">
                          {isEn
                            ? `(${dates.length} total · ${workingDays} workdays${
                                offDays > 0 ? ` · ${offDays} Off` : ''
                              })`
                            : `(รวม ${dates.length} วัน · วันทำงาน ${workingDays} วัน${
                                offDays > 0 ? ` · วันหยุด Off ${offDays} วัน` : ''
                              })`}
                        </span>
                      </p>

                      <p className="text-xs text-slate-500">
                        {req.note
                          ? `${isEn ? 'Reason' : 'เหตุผล'}: ${req.note} · `
                          : ''}
                        {isEn ? `${reqYear} Quota:` : `โควตาปี ${reqYear}:`}{' '}
                        <span className="font-mono-num font-bold text-emerald-700">
                          {isEn
                            ? `${remainingQuota}/${baseQuota} left`
                            : `เหลือ ${remainingQuota}/${baseQuota} วัน`}
                        </span>
                        {usedDays > 0 && (
                          <span className="font-mono-num font-semibold text-rose-600 ml-1.5">
                            {isEn ? `(${usedDays} used)` : `(ใช้ไปแล้ว ${usedDays} วัน)`}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end lg:self-center">
                    {req.status === 'PENDING' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onRejectLeaveRequest(req)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-red-50 border border-red-200 text-red-600 font-heading font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap"
                        >
                          <X className="w-4 h-4 shrink-0" />
                          <span>{isEn ? 'Reject' : 'ไม่อนุมัติ'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onApproveLeaveRequest(req)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-heading font-bold text-xs sm:text-sm transition-colors whitespace-nowrap"
                        >
                          <Check className="w-4 h-4 shrink-0" />
                          <span>{isEn ? 'Approve' : 'อนุมัติ'}</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onDeleteLeaveRequest(req.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 text-xs font-semibold transition-colors"
                        title={isEn ? 'Delete request' : 'ลบรายการคำขอนี้'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Delete' : 'ลบ'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 1: Daily Status & Attendance Management */}
      <section className="bg-white rounded-2xl border border-rose-200 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <UserCheck className="w-5 h-5 text-rose-600 shrink-0" />
              <h2 className="font-heading font-bold text-lg sm:text-xl text-slate-900">
                {isEn
                  ? `1. Daily Attendance & Edit (${formatThaiDate(adminDate, 'en')})`
                  : `1. จัดการสถานะ & แก้ไขเวลาเข้างาน (${formatThaiDate(adminDate, 'th')})`}
              </h2>
              {isTestModeUnlocked && (
                <span className="text-xs font-heading font-bold text-violet-700">
                  {isEn ? '· Test Database' : '· ฐานข้อมูลทดสอบ'}
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500 mt-1">
              {isEn
                ? 'Unlock check-ins, edit arrival times, or log leave notes for each staff member.'
                : 'แอดมินสามารถปลดล็อกปุ่มกด แก้ไขเวลาเข้างาน หรือสรุปหมายเหตุวันหยุด/วันลาให้พี่เลี้ยงแต่ละคนได้'}
            </p>
            {eventsOnAdminDate.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-amber-800">
                {eventsOnAdminDate.map((ev) => (
                  <span key={ev.id} className="inline-flex items-center gap-1.5">
                    <CalendarRange className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>
                      {isEn ? 'Event today' : 'กำหนดการวันนี้'}: {ev.title} (
                      {formatThaiDateRange(ev.start_date, ev.end_date, lang)})
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Daily Rotating Early Check-Out Password Card */}
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-100 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
              <KeyRound className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-heading font-bold text-slate-900">
                {isEn
                  ? `Daily Admin Unlock Password (${formatThaiDate(
                      adminDate,
                      'en'
                    )})`
                  : `รหัสผ่านรายวันสำหรับปลดล็อกฉุกเฉิน (${formatThaiDate(
                      adminDate,
                      'th'
                    )})`}
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {isEn
                  ? 'Changes automatically every day. Share this code to unlock (1) emergency early check-in (before the 15-min window) or (2) early check-out before 8 hours.'
                  : 'รหัสนี้เปลี่ยนใหม่ทุกวัน ใช้บอกพี่เลี้ยงเพื่อปลดล็อก (1) เข้างานก่อนเวลาฉุกเฉิน และ (2) ออกงานก่อนครบ 8 ชั่วโมง'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <span className="px-3.5 py-1.5 rounded-lg bg-white border border-amber-300 font-mono-num font-bold text-lg tracking-[0.22em] text-amber-950">
              {dailyEarlyCode}
            </span>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(dailyEarlyCode);
                  setCopiedDailyCode(true);
                  window.setTimeout(() => setCopiedDailyCode(false), 2000);
                } catch {
                  // Ignore clipboard permissions issues
                }
              }}
              className="inline-flex items-center gap-1.5 bg-white hover:bg-amber-100 text-amber-900 border border-amber-200 font-heading font-semibold text-xs px-3 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {copiedDailyCode ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {copiedDailyCode
                  ? isEn
                    ? 'Copied'
                    : 'คัดลอกแล้ว'
                  : isEn
                  ? 'Copy'
                  : 'คัดลอก'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onRegenerateDailyCode(adminDate)}
              className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-heading font-semibold text-xs px-3 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'New Code' : 'สุ่มรหัสใหม่'}</span>
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeStaff.map((staff) => {
            const evalRes = evaluateStaffStatus(
              staff,
              adminDate,
              effectiveTime,
              effectiveTodayDate,
              data
            );
            const { shift } = evalRes;

            let cardSurface = 'border-slate-200 bg-slate-50/40';
            if (evalRes.state === 'CHECKED_IN_ON_TIME') {
              cardSurface = 'border-emerald-200 bg-emerald-50/40';
            } else if (evalRes.state === 'CHECKED_IN_LATE') {
              cardSurface = 'border-amber-200 bg-amber-50/40';
            } else if (evalRes.state === 'ADMIN_LOGGED') {
              cardSurface = 'border-blue-200 bg-blue-50/30';
            } else if (
              evalRes.state === 'MISSING_ALERT' ||
              evalRes.state === 'WAITING_CHECKIN'
            ) {
              cardSurface = 'border-red-200 bg-red-50/30';
            }

            return (
              <div
                key={staff.id}
                className={`rounded-xl border ${cardSurface} p-4 flex flex-col justify-between gap-3`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-lg ${staff.avatarBgClass} text-white font-heading font-bold flex items-center justify-center shrink-0`}
                    >
                      {getStaffShortDisplayName(staff, lang)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-heading font-bold text-base text-slate-900">
                          {isEn ? (
                            <span>{staff.engName || staff.name}</span>
                          ) : (
                            <>
                              {staff.name}{' '}
                              <span className="text-xs font-normal text-slate-500">
                                ({staff.engName})
                              </span>
                            </>
                          )}
                        </h3>
                        <span className="text-[11px] font-heading font-semibold text-slate-600">
                          · {getStaffPositionLabel(staff, lang)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {isEn ? 'Today:' : 'ตารางวันนี้:'}{' '}
                        <span className="font-semibold text-slate-700">
                          {getShiftLabel(shift.code, lang)}
                        </span>
                      </p>
                      {evalRes.replacedForStaff && (
                        <p className="text-[11px] font-heading font-semibold text-sky-700 mt-0.5">
                          {isEn
                            ? `Covering morning shift for ${getStaffDisplayName(
                                evalRes.replacedForStaff,
                                'en'
                              )}${
                                evalRes.originalShift
                                  ? ` (auto-shifted from ${evalRes.originalShift.shortTime})`
                                  : ' (auto)'
                              }`
                            : `เข้ากะเช้าแทน${evalRes.replacedForStaff.name}${
                                evalRes.originalShift
                                  ? ` (เปลี่ยนจาก ${evalRes.originalShift.shortTime} อัตโนมัติ)`
                                  : ' (อัตโนมัติ)'
                              }`}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenAdminEditModal(staff.id, adminDate)}
                    className="inline-flex items-center gap-1.5 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-heading font-semibold text-xs px-3 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Edit3 className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Edit / Log Leave' : 'แก้ไข / สรุปวันหยุด'}</span>
                  </button>
                </div>

                <div className="pt-2.5 border-t border-slate-200/70">
                  {(evalRes.state === 'CHECKED_IN_ON_TIME' ||
                    evalRes.state === 'CHECKED_IN_LATE') &&
                    evalRes.checkInRecord &&
                    (() => {
                      const isLate = evalRes.state === 'CHECKED_IN_LATE';
                      const rec = evalRes.checkInRecord;
                      const avail = getCheckoutAvailability(
                        rec.checkin_time,
                        effectiveTime
                      );
                      return (
                        <div className="space-y-1">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                              isLate ? 'text-amber-800' : 'text-emerald-800'
                            }`}
                          >
                            {isLate ? (
                              <ClockAlert className="w-4 h-4 text-amber-600 shrink-0" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            )}
                            {isLate
                              ? isEn
                                ? 'Checked in late ('
                                : 'เข้างานสาย ('
                              : isEn
                              ? 'Checked in on time ('
                              : 'มาทำงานปกติ ('}
                            <span className="font-mono-num">
                              {formatTimeUnit(rec.checkin_time, lang)}
                            </span>
                            )
                            {rec.early_checkin_approved && (
                              <span className="text-[11px] font-semibold text-sky-700">
                                {isEn
                                  ? '· Emergency Early In'
                                  : '· เข้าก่อนเวลาฉุกเฉิน'}
                              </span>
                            )}
                          </span>
                          {rec.checkout_time ? (
                            <div>
                              <p className="text-xs font-semibold text-slate-700 pl-5">
                                {isEn ? 'Checked out:' : 'ออกงาน:'}{' '}
                                <span className="font-mono-num font-bold">
                                  {formatTimeUnit(rec.checkout_time, lang)}
                                </span>
                                {rec.checkout_type === 'EARLY_APPROVED'
                                  ? isEn
                                    ? ' (Early Approved)'
                                    : ' (ออกก่อนเวลา - อนุมัติแล้ว)'
                                  : ''}
                              </p>
                              {rec.checkout_note && (
                                <p className="text-xs text-amber-800 font-medium pl-5 mt-0.5">
                                  {isEn ? 'Note:' : 'หมายเหตุ:'}{' '}
                                  {rec.checkout_note}
                                </p>
                              )}
                            </div>
                          ) : (
                            <p className="text-xs font-medium text-slate-600 pl-5 flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                              {avail.canRegularCheckout
                                ? isEn
                                  ? `8h reached (since ${avail.targetTime}) · Ready to check out`
                                  : `ครบ 8 ชม. แล้ว (ตั้งแต่ ${avail.targetTime} น.) · รอพนักงานกดออกงาน`
                                : isEn
                                ? `8h check-out at ${avail.targetTime} (${formatDurationMinutes(
                                    avail.remainingMinutes,
                                    'en'
                                  )} left)`
                                : `ครบ 8 ชม. เวลา ${avail.targetTime} น. (เหลือ ${formatDurationMinutes(
                                    avail.remainingMinutes,
                                    'th'
                                  )})`}
                            </p>
                          )}
                        </div>
                      );
                    })()}

                  {evalRes.state === 'ADMIN_LOGGED' && evalRes.leaveTypeObj && (
                    <div>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-bold ${evalRes.leaveTypeObj.textClass}`}
                      >
                        {
                          getLeaveTypeText(
                            evalRes.adminLog?.leave_type || 'ANNUAL',
                            lang
                          ).shortLabel
                        }
                      </span>
                      {evalRes.adminLog?.note && (
                        <p className="text-xs text-slate-600 mt-1">
                          {isEn ? 'Note:' : 'หมายเหตุ:'} {evalRes.adminLog.note}
                        </p>
                      )}
                    </div>
                  )}

                  {evalRes.state === 'WEEKLY_OFF' && (
                    <span className="text-xs font-semibold text-rose-700">
                      {isEn
                        ? `Weekly Off (${getDayNameByLang(
                            staff.offDayIndex,
                            'en'
                          )})`
                        : `วันหยุดประจำสัปดาห์ (${getDayNameByLang(
                            staff.offDayIndex,
                            'th'
                          )})`}
                    </span>
                  )}

                  {(evalRes.state === 'MISSING_ALERT' ||
                    evalRes.state === 'WAITING_CHECKIN') && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700">
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                      {evalRes.state === 'MISSING_ALERT'
                        ? isEn
                          ? 'Not checked in yet (Past shift start)'
                          : 'ยังไม่กดเข้างาน (เลยเวลาเริ่มกะ)'
                        : isEn
                        ? 'Waiting for staff check-in'
                        : 'รอพี่เลี้ยงกดเข้างาน'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2: Per-Year Annual Leave Quota Summary & PIN Management */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-heading font-bold text-lg sm:text-xl text-slate-900 flex items-center gap-2">
              <PieChart className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>
                {isEn
                  ? `2. Annual Quota Summary (${quotaYear}) & Leave Stats`
                  : `2. สรุปโควตาวันหยุดปี ${quotaYear} & สถิติการลาทุกคน`}
              </span>
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {isEn
                ? '30-day annual quota covers annual, personal, sick & unexcused leave (excluding weekly Off and shift swaps).'
                : 'โควตา 30 วัน/ปี รวมวันหยุดทุกประเภท (ใช้วันหยุด/ลากิจ/ลาป่วย/ขาดงาน หักในโควตา 30 วันต่อปีทั้งหมด ยกเว้นวันหยุดประจำสัปดาห์ Off และแลกกะ)'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="admin-quota-year"
              className="text-xs font-heading font-semibold text-slate-600"
            >
              {isEn ? 'Year:' : 'เลือกปี:'}
            </label>
            <select
              id="admin-quota-year"
              value={quotaYear}
              onChange={(e) => setQuotaYear(Number(e.target.value))}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-heading font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
            >
              {availableQuotaYears.map((yr) => (
                <option key={yr} value={yr}>
                  {isEn
                    ? `${yr}`
                    : `ปี ${yr} (พ.ศ. ${formatYearDisplay(yr, 'th')})`}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-700 border-y border-slate-200 font-heading text-xs">
                <th className="py-3.5 px-3 font-semibold">
                  {isEn ? 'Staff' : 'ชื่อพี่เลี้ยง'}
                </th>
                <th className="py-3.5 px-3 text-center font-semibold">
                  {isEn ? 'Personal PIN' : 'รหัส PIN ส่วนตัว'}
                </th>
                <th className="py-3.5 px-3 font-semibold">
                  {isEn ? 'Weekly Off' : 'วันหยุดประจำสัปดาห์'}
                </th>
                <th className="py-3.5 px-3 text-right font-semibold">
                  {isEn ? `Quota (${quotaYear})` : `โควตาปี ${quotaYear}`}
                </th>
                <th className="py-3.5 px-3 text-right font-semibold text-rose-700">
                  {isEn ? 'Used' : 'ใช้ไปแล้ว'}
                </th>
                <th className="py-3.5 px-3 text-right font-bold bg-emerald-50/70 text-emerald-900">
                  {isEn ? 'Remaining (Days)' : 'คงเหลือ (วัน)'}
                </th>
                <th className="py-3.5 px-3 text-right font-semibold">
                  {isEn ? 'Personal' : 'ลากิจ'}
                </th>
                <th className="py-3.5 px-3 text-right font-semibold">
                  {isEn ? 'Sick (Cert)' : 'ลาป่วย (มีใบฯ)'}
                </th>
                <th className="py-3.5 px-3 text-right font-semibold">
                  {isEn ? 'Sick (No Cert)' : 'ลาป่วย (ไม่มีใบฯ)'}
                </th>
                <th className="py-3.5 px-3 text-right font-semibold text-red-700">
                  {isEn ? 'Absent' : 'ขาดงาน'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeStaff.map((staff) => {
                const {
                  baseQuota,
                  usedDays: usedAnnual,
                  remainingQuota: remaining,
                } = getStaffQuotaSummary(data, staff, quotaYear);
                const staffPin = getStaffPin(data, staff.id);
                const personalCount = getStaffLeaveStatCount(
                  data,
                  staff.id,
                  'PERSONAL',
                  quotaYear
                );
                const sickCertCount = getStaffLeaveStatCount(
                  data,
                  staff.id,
                  'SICK_CERT',
                  quotaYear
                );
                const sickNoCertCount = getStaffLeaveStatCount(
                  data,
                  staff.id,
                  'SICK_NO_CERT',
                  quotaYear
                );
                const absentCount = getStaffLeaveStatCount(
                  data,
                  staff.id,
                  'ABSENT',
                  quotaYear
                );

                return (
                  <tr
                    key={staff.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                      <div>
                        {isEn ? (
                          <span>{staff.engName || staff.name}</span>
                        ) : (
                          <>
                            {staff.name}{' '}
                            <span className="text-xs font-normal text-slate-500">
                              ({staff.engName})
                            </span>
                          </>
                        )}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500">
                        {getStaffPositionLabel(staff, lang)}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onPromptEditStaffPin(staff.id)}
                        className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 px-2.5 py-1 rounded-lg transition-colors"
                        title={isEn ? 'Edit personal PIN' : 'แก้ไขรหัส PIN ส่วนตัว'}
                      >
                        <span className="font-mono-num font-bold text-slate-800 text-xs">
                          {staffPin}
                        </span>
                        <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                      </button>
                    </td>
                    <td className="py-3.5 px-3 text-slate-600 font-medium whitespace-nowrap">
                      {getDayNameByLang(staff.offDayIndex, lang)}
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onPromptEditQuota(staff.id)}
                        className="inline-flex items-center gap-1.5 hover:text-rose-700 font-mono-num font-bold text-slate-800 transition-colors"
                        title={isEn ? 'Edit base quota' : 'ปรับโควตาตั้งต้น'}
                      >
                        <span>
                          {baseQuota} {isEn ? 'd' : 'วัน'}
                        </span>
                        <Pencil className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-num font-bold text-rose-600 whitespace-nowrap">
                      {usedAnnual} {isEn ? 'd' : 'วัน'}
                    </td>
                    <td className="py-3.5 px-3 text-right bg-emerald-50/50 whitespace-nowrap">
                      <span
                        className={`font-mono-num font-bold text-base ${
                          remaining <= 5 ? 'text-red-600' : 'text-emerald-800'
                        }`}
                      >
                        {remaining}
                      </span>
                      <span className="text-xs text-emerald-800 ml-1">
                        {isEn ? 'd' : 'วัน'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={quotaYear !== 2027}
                        onClick={() =>
                          onPromptEditLeaveStat(staff.id, 'PERSONAL')
                        }
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg enabled:hover:bg-violet-50 font-mono-num font-semibold text-violet-700 transition-colors disabled:cursor-default"
                      >
                        <span>{personalCount}</span>
                        {quotaYear === 2027 && (
                          <Pencil className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </button>
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={quotaYear !== 2027}
                        onClick={() =>
                          onPromptEditLeaveStat(staff.id, 'SICK_CERT')
                        }
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg enabled:hover:bg-emerald-50 font-mono-num font-semibold text-emerald-700 transition-colors disabled:cursor-default"
                      >
                        <span>{sickCertCount}</span>
                        {quotaYear === 2027 && (
                          <Pencil className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </button>
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={quotaYear !== 2027}
                        onClick={() =>
                          onPromptEditLeaveStat(staff.id, 'SICK_NO_CERT')
                        }
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg enabled:hover:bg-amber-50 font-mono-num font-semibold text-amber-700 transition-colors disabled:cursor-default"
                      >
                        <span>{sickNoCertCount}</span>
                        {quotaYear === 2027 && (
                          <Pencil className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </button>
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={quotaYear !== 2027}
                        onClick={() => onPromptEditLeaveStat(staff.id, 'ABSENT')}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg enabled:hover:bg-red-50 font-mono-num font-semibold text-red-600 transition-colors disabled:cursor-default"
                      >
                        <span>{absentCount}</span>
                        {quotaYear === 2027 && (
                          <Pencil className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 3: Leave & Note History + Export Excel (CSV) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-heading font-bold text-lg sm:text-xl text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-amber-600 shrink-0" />
              <span>
                {isEn
                  ? '3. Leave History & Daily Notes'
                  : '3. ประวัติบันทึกการหยุดและหมายเหตุรายวันทั้งหมด'}
              </span>
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {isEn
                ? 'Filter by staff member or export full report as CSV.'
                : 'กรองดูตามรายชื่อพี่เลี้ยงหรือดาวน์โหลดเป็นไฟล์ Excel (CSV) พร้อมสรุปโควตา 2027'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <select
              value={filterStaffId}
              onChange={(e) => setFilterStaffId(e.target.value as 'ALL' | StaffId)}
              aria-label={isEn ? 'Filter by staff' : 'กรองตามรายชื่อพี่เลี้ยง'}
              className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500"
            >
              <option value="ALL">
                {isEn ? 'All Staff' : 'แสดงทุกคน'}
              </option>
              {activeStaff.map((s) => (
                <option key={s.id} value={s.id}>
                  {isEn ? s.engName || s.name : `${s.name} (${s.engName})`}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                const [yStr, mStr] = (adminDate || effectiveTodayDate).split('-');
                exportCalendarToExcel({
                  year: Number(yStr) || 2027,
                  month: (Number(mStr) || 1) - 1,
                  effectiveDate: effectiveTodayDate,
                  data,
                  lang,
                  filterScope: 'ALL',
                  filterStaffId,
                });
              }}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-heading font-semibold text-xs sm:text-sm px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Export Excel' : 'ส่งออก Excel'}</span>
            </button>

            <button
              type="button"
              onClick={onExportCSV}
              className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-heading font-semibold text-xs sm:text-sm px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Export CSV</span>
            </button>

            {onOpenHistoryResetModal && (
              <button
                type="button"
                onClick={onOpenHistoryResetModal}
                className="inline-flex items-center gap-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 font-heading font-semibold text-xs sm:text-sm px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap"
              >
                <History className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{isEn ? 'Clear / Restore' : 'ล้างค่า / คืนค่าประวัติ'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-y border-slate-200 font-heading text-xs">
                <th className="py-3 px-3 font-semibold">
                  {isEn ? 'Date' : 'วันที่'}
                </th>
                <th className="py-3 px-3 font-semibold">
                  {isEn ? 'Staff' : 'ชื่อพี่เลี้ยง'}
                </th>
                <th className="py-3 px-3 font-semibold">
                  {isEn ? 'Regular Shift' : 'กะงานปกติ'}
                </th>
                <th className="py-3 px-3 font-semibold">
                  {isEn ? 'Leave Type / Status' : 'ประเภทการหยุด / สถานะ'}
                </th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">
                  {isEn ? 'Advance Notice' : 'แจ้งล่วงหน้า'}
                </th>
                <th className="py-3 px-3 text-center font-semibold">
                  {isEn ? 'Quota Deduction' : 'หักโควตา 30 วัน'}
                </th>
                <th className="py-3 px-3 font-semibold">
                  {isEn ? 'Admin Note' : 'หมายเหตุแอดมิน'}
                </th>
                <th className="py-3 px-3 text-right font-semibold">
                  {isEn ? 'Action' : 'จัดการ'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    {isEn
                      ? 'No leave history or notes recorded yet.'
                      : 'ยังไม่มีประวัติบันทึกวันหยุดหรือหมายเหตุ'}
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const staff = activeStaff.find((s) => s.id === log.staff_id);
                  const lType =
                    LEAVE_TYPES[log.leave_type] || LEAVE_TYPES.ANNUAL;
                  const lTypeText = getLeaveTypeText(log.leave_type, lang);
                  const isDeducted =
                    lType.deductQuota && log.shift_code !== 'OFF';
                  const noticeInfo = getLeaveNoticeDaysForDate(
                    data,
                    log.staff_id,
                    log.work_date,
                    effectiveTodayDate
                  );

                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 px-3 font-medium text-slate-700 whitespace-nowrap">
                        {formatThaiDate(log.work_date, lang)}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-900 whitespace-nowrap">
                        {staff ? getStaffDisplayName(staff, lang) : log.staff_id}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {getShiftLabel(log.shift_code, lang)}
                      </td>
                      <td
                        className={`py-3 px-3 text-xs font-bold whitespace-nowrap ${lType.textClass}`}
                      >
                        {lTypeText.shortLabel}
                      </td>
                      <td className="py-3 px-3 text-xs whitespace-nowrap">
                        {noticeInfo ? (
                          <span className="font-heading font-bold text-emerald-700">
                            {isEn
                              ? `${noticeInfo.noticeDays} days notice`
                              : `แจ้งล่วงหน้า ${noticeInfo.noticeDays} วัน`}
                          </span>
                        ) : (
                          <span className="text-slate-400">
                            {isEn ? 'Direct log' : 'แอดมินบันทึก'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap font-mono-num text-xs">
                        {isDeducted ? (
                          <span className="text-rose-600 font-bold">
                            {isEn ? '-1 day' : '-1 วัน'}
                          </span>
                        ) : (
                          <span className="text-slate-400">
                            {lType.deductQuota && log.shift_code === 'OFF'
                              ? isEn
                                ? 'No (Weekly Off)'
                                : 'ไม่หัก (วันหยุด Off)'
                              : isEn
                              ? 'No'
                              : 'ไม่หัก'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-600 text-sm">
                        {log.note || '-'}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenAdminEditModal(log.staff_id, log.work_date)
                          }
                          className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition-colors"
                          title={isEn ? 'Edit entry' : 'แก้ไขรายการนี้'}
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 4: Future Schedule & Holiday Period Annotations */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-heading font-bold text-lg sm:text-xl text-slate-900 flex items-center gap-2">
              <CalendarRange className="w-5 h-5 text-amber-600 shrink-0" />
              <span>
                {isEn
                  ? '4. Upcoming Schedule Events & Holidays'
                  : '4. กำหนดการ & หมายเหตุวันหยุดล่วงหน้า (ปิดเทอม / เปิดเทอม)'}
              </span>
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {isEn
                ? 'Highlight school breaks, term starts, or special family trips on the main calendar.'
                : 'กำกับช่วงวันที่สำคัญในอนาคต เช่น วันปิดเทอม วันเปิดเทอม หรือทริปเดินทาง เพื่อให้พี่เลี้ยงเห็นล่วงหน้าในหน้าแรก'}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenAddScheduleEvent}
            className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white font-heading font-semibold text-xs sm:text-sm px-4 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{isEn ? 'Add Event' : 'เพิ่มกำหนดการล่วงหน้า'}</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-y border-slate-200 font-heading text-xs">
                <th className="py-3 px-3 font-semibold">
                  {isEn ? 'Dates' : 'ช่วงวันที่'}
                </th>
                <th className="py-3 px-3 font-semibold">
                  {isEn ? 'Category' : 'ประเภท'}
                </th>
                <th className="py-3 px-3 font-semibold">
                  {isEn ? 'Title' : 'หัวข้อกำหนดการ'}
                </th>
                <th className="py-3 px-3 font-semibold">
                  {isEn ? 'Status' : 'สถานะ'}
                </th>
                <th className="py-3 px-3 font-semibold">
                  {isEn ? 'Note' : 'หมายเหตุ'}
                </th>
                <th className="py-3 px-3 text-right font-semibold">
                  {isEn ? 'Action' : 'จัดการ'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    {isEn
                      ? 'No upcoming events added yet.'
                      : 'ยังไม่มีกำหนดการล่วงหน้า · กด "เพิ่มกำหนดการล่วงหน้า" เพื่อกำกับวันปิดเทอม/เปิดเทอม'}
                  </td>
                </tr>
              ) : (
                sortedEvents.map((ev) => {
                  const cat =
                    SCHEDULE_EVENT_CATEGORIES[ev.category] ||
                    SCHEDULE_EVENT_CATEGORIES.SPECIAL_NOTE;
                  const isActive =
                    ev.start_date <= effectiveTodayDate &&
                    effectiveTodayDate <= ev.end_date;
                  const isPast = ev.end_date < effectiveTodayDate;

                  return (
                    <tr
                      key={ev.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 px-3 font-medium text-slate-800 whitespace-nowrap">
                        {formatThaiDateRange(ev.start_date, ev.end_date, lang)}
                      </td>
                      <td
                        className={`py-3 px-3 text-xs font-bold whitespace-nowrap ${cat.textClass}`}
                      >
                        {isEn ? cat.labelEn : cat.label}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-900">
                        {ev.title}
                      </td>
                      <td className="py-3 px-3 text-xs whitespace-nowrap">
                        {isActive ? (
                          <span className="font-semibold text-emerald-700">
                            {isEn ? 'Active' : 'กำลังดำเนินการ'}
                          </span>
                        ) : isPast ? (
                          <span className="text-slate-400">
                            {isEn ? 'Past' : 'ผ่านมาแล้ว'}
                          </span>
                        ) : (
                          <span className="font-semibold text-amber-700">
                            {isEn ? 'Upcoming' : 'กำลังจะมาถึง'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-600 text-sm">
                        {ev.note || '-'}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenEditScheduleEvent(ev)}
                            className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition-colors"
                            title={isEn ? 'Edit event' : 'แก้ไขกำหนดการ'}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteScheduleEvent(ev.id)}
                            className="text-slate-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                            title={isEn ? 'Delete event' : 'ลบกำหนดการ'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
