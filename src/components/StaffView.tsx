import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ClockAlert,
  Coffee,
  FileDown,
  FileSpreadsheet,
  KeyRound,
  Lock,
  LogOut,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Plus,
  ShieldCheck,
  Timer,
  UserPlus,
} from 'lucide-react';
import {
  EN_MONTHS,
  EN_SHORT_DAYS,
  SCHEDULE_EVENT_CATEGORIES,
  THAI_MONTHS,
  THAI_SHORT_DAYS,
  getLeaveTypeText,
  getShiftLabel,
} from '../constants';
import type { AppDataState, StaffId } from '../types';
import {
  buildAttendanceAndLeaveRows,
  enumerateDateRange,
  evaluateStaffStatus,
  extractDateStrFromTimestamp,
  formatDurationMinutes,
  formatThaiDate,
  formatThaiDateRange,
  formatTimeUnit,
  formatYearDisplay,
  getActiveStaffList,
  getCheckInWindowStatus,
  getCheckoutAvailability,
  getDayNameByLang,
  getDayOfWeek,
  getDaysBetween,
  getEffectivePolicyBanner,
  getStaffDisplayName,
  getStaffPositionLabel,
  getStaffQuotaSummary,
  getStaffShiftForDate,
  getStaffShortDisplayName,
} from '../utils/dateUtils';
import {
  exportCalendarToExcel,
  exportCalendarToLandscapePDF,
} from '../utils/exportCalendar';
import { useLanguage } from '../utils/i18n';

interface StaffViewProps {
  effectiveDate: string;
  effectiveTime: string;
  isAdminAuthenticated: boolean;
  data: AppDataState;
  onOpenStaffPinModal: (staffId: StaffId) => void;
  onPressCalendarDate: (dateStr: string) => void;
  onQuickAddScheduleForDate?: (dateStr: string) => void;
  onEditPolicyBanner?: () => void;
  onOpenChangeStaffPin?: () => void;
  onOpenAddStaffModal?: () => void;
}

function toDateStr(year: number, monthZeroIdx: number, day: number): string {
  const y = String(year);
  const m = String(monthZeroIdx + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function StaffView({
  effectiveDate,
  effectiveTime,
  isAdminAuthenticated,
  data,
  onOpenStaffPinModal,
  onPressCalendarDate,
  onQuickAddScheduleForDate,
  onEditPolicyBanner,
  onOpenChangeStaffPin,
  onOpenAddStaffModal,
}: StaffViewProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const activeStaff = getActiveStaffList(data);
  const policyBanner = getEffectivePolicyBanner(data);
  const activePolicyLines = (isEn ? policyBanner.en : policyBanner.th)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const [selectedDate, setSelectedDate] = useState<string>(effectiveDate);
  const [isDetailPanelOpen, setIsDetailPanelOpen] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [logScope, setLogScope] = useState<'MONTH' | 'ALL'>('MONTH');
  const [logStaffFilter, setLogStaffFilter] = useState<'ALL' | StaffId>('ALL');
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(
    () => {
      const [y, m] = effectiveDate.split('-').map(Number);
      return { year: y, month: m - 1 };
    }
  );

  useEffect(() => {
    setSelectedDate(effectiveDate);
    const [y, m] = effectiveDate.split('-').map(Number);
    setViewMonth({ year: y, month: m - 1 });
  }, [effectiveDate]);

  const viewedMonthPrefix = `${viewMonth.year}-${String(
    viewMonth.month + 1
  ).padStart(2, '0')}`;

  const attendanceRows = useMemo(
    () =>
      buildAttendanceAndLeaveRows(data, effectiveDate, lang, {
        monthPrefix: logScope === 'MONTH' ? viewedMonthPrefix : undefined,
        staffId: logStaffFilter,
        recordType: 'ATTENDANCE',
        sortOrder: 'DESC',
      }),
    [data, effectiveDate, lang, logScope, viewedMonthPrefix, logStaffFilter]
  );

  const allTimeAttendanceCount = useMemo(
    () =>
      buildAttendanceAndLeaveRows(data, effectiveDate, lang, {
        staffId: logStaffFilter,
        recordType: 'ATTENDANCE',
      }).length,
    [data, effectiveDate, lang, logStaffFilter]
  );

  const checkedOutCount = useMemo(
    () => attendanceRows.filter((row) => Boolean(row.checkoutTime)).length,
    [attendanceRows]
  );

  const isViewingToday = selectedDate === effectiveDate;
  const selectedDayIdx = getDayOfWeek(selectedDate);
  const selectedFormattedDate = formatThaiDate(selectedDate, lang);

  const sortedEvents = useMemo(
    () =>
      [...(data.scheduleEvents || [])].sort((a, b) =>
        a.start_date.localeCompare(b.start_date)
      ),
    [data.scheduleEvents]
  );

  const activeEventsToday = useMemo(
    () =>
      sortedEvents.filter(
        (ev) => ev.start_date <= effectiveDate && effectiveDate <= ev.end_date
      ),
    [sortedEvents, effectiveDate]
  );

  const eventsOnSelectedDate = useMemo(
    () =>
      sortedEvents.filter(
        (ev) => ev.start_date <= selectedDate && selectedDate <= ev.end_date
      ),
    [sortedEvents, selectedDate]
  );

  const upcomingOrActiveEvents = useMemo(
    () => sortedEvents.filter((ev) => ev.end_date >= effectiveDate),
    [sortedEvents, effectiveDate]
  );

  const advanceLeaveSummaryByStaff = useMemo(
    () =>
      activeStaff
        .map((staff) => {
          const pendingDates = new Set<string>();
          const approvedDates = new Set<string>();
          const dateToNoticeDays: Record<string, number> = {};

          (data.leaveRequests || []).forEach((req) => {
            if (req.staff_id !== staff.id || req.status === 'REJECTED') return;
            const overlapsViewedMonth =
              req.start_date.slice(0, 7) <= viewedMonthPrefix &&
              viewedMonthPrefix <= req.end_date.slice(0, 7);
            if (
              req.status === 'APPROVED' &&
              req.end_date < effectiveDate &&
              !overlapsViewedMonth
            ) {
              return;
            }

            const submittedDate =
              extractDateStrFromTimestamp(req.created_at) || effectiveDate;

            const leadDays = getDaysBetween(submittedDate, req.start_date);
            enumerateDateRange(req.start_date, req.end_date).forEach((d) => {
              if (getStaffShiftForDate(staff, d, data).code === 'OFF') return;
              if (
                req.status === 'APPROVED' &&
                d < effectiveDate &&
                !d.startsWith(viewedMonthPrefix)
              ) {
                return;
              }

              if (req.status === 'PENDING') {
                pendingDates.add(d);
                if (dateToNoticeDays[d] === undefined) {
                  dateToNoticeDays[d] = leadDays;
                }
              } else {
                approvedDates.add(d);
                dateToNoticeDays[d] = leadDays;
              }
            });
          });

          pendingDates.forEach((d) => {
            if (approvedDates.has(d)) pendingDates.delete(d);
          });

          const allActiveDates = [
            ...Array.from(pendingDates),
            ...Array.from(approvedDates),
          ].sort();
          const earliestDate: string | null = allActiveDates[0] ?? null;
          const noticeDays = earliestDate
            ? dateToNoticeDays[earliestDate] ?? 0
            : 0;

          const pendingDays = pendingDates.size;
          const approvedDays = approvedDates.size;
          const totalAdvanceDays = pendingDays + approvedDays;
          const quotaYear = earliestDate
            ? Number(earliestDate.slice(0, 4))
            : Number(effectiveDate.slice(0, 4));
          const { baseQuota, usedDays, remainingQuota } = getStaffQuotaSummary(
            data,
            staff,
            quotaYear
          );

          return {
            staff,
            pendingDays,
            approvedDays,
            totalAdvanceDays,
            noticeDays,
            earliestDate,
            quotaYear,
            baseQuota,
            usedDays,
            remainingQuota,
          };
        })
        .filter((item) => item.totalAdvanceDays > 0),
    [activeStaff, data, effectiveDate]
  );

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewMonth.year, viewMonth.month, 1);
    const startWeekday = firstDayOfMonth.getDay();
    const daysInMonth = new Date(
      viewMonth.year,
      viewMonth.month + 1,
      0
    ).getDate();

    const cells: Array<{ dateStr: string; dayNum: number } | null> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        dateStr: toDateStr(viewMonth.year, viewMonth.month, d),
        dayNum: d,
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [viewMonth]);

  const goToPrevMonth = () => {
    setViewMonth((prev) => {
      if (prev.month === 0) return { year: prev.year - 1, month: 11 };
      return { year: prev.year, month: prev.month - 1 };
    });
  };

  const goToNextMonth = () => {
    setViewMonth((prev) => {
      if (prev.month === 11) return { year: prev.year + 1, month: 0 };
      return { year: prev.year, month: prev.month + 1 };
    });
  };

  const jumpToToday = () => {
    setSelectedDate(effectiveDate);
    const [y, m] = effectiveDate.split('-').map(Number);
    setViewMonth({ year: y, month: m - 1 });
  };

  const monthNames = isEn ? EN_MONTHS : THAI_MONTHS;
  const shortDays = isEn ? EN_SHORT_DAYS : THAI_SHORT_DAYS;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Editable Policy & Quota Details Banner */}
      <section
        aria-label={
          isEn
            ? 'Annual Leave Quota & Rules'
            : 'รายละเอียดโควตาวันหยุดและกติกาการลา'
        }
        className="bg-gradient-to-r from-rose-50 via-white to-amber-50/90 border border-rose-200/80 shadow-[0_2px_10px_-4px_rgba(225,29,85,0.08)] rounded-2xl px-3.5 sm:px-5 py-2 sm:py-2.5 flex items-start justify-between gap-3"
      >
        <div className="text-[11px] sm:text-xs text-slate-700 space-y-0.5 leading-snug min-w-0">
          {activePolicyLines.map((line, idx) => {
            const isRedNotice = line.startsWith('🔴');
            return (
              <p
                key={idx}
                className={
                  isRedNotice
                    ? 'font-semibold text-rose-700'
                    : idx === 0
                    ? 'font-heading font-semibold text-slate-900'
                    : 'text-slate-700'
                }
              >
                {line}
              </p>
            );
          })}
        </div>

        {isAdminAuthenticated && onEditPolicyBanner && (
          <button
            type="button"
            onClick={onEditPolicyBanner}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 font-heading font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
            title={isEn ? 'Edit banner text' : 'แก้ไขข้อความแถบนี้'}
          >
            <Pencil className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span>{isEn ? 'Edit' : 'แก้ไข'}</span>
          </button>
        )}
      </section>

      {/* Active Schedule Notice Banner for Today */}
      {activeEventsToday.length > 0 && (
        <section
          aria-label={isEn ? 'Events Today' : 'กำหนดการประจำวันนี้'}
          className="bg-amber-50/70 border border-amber-200 rounded-2xl px-5 py-3.5 space-y-2"
        >
          {activeEventsToday.map((ev) => {
            const cat =
              SCHEDULE_EVENT_CATEGORIES[ev.category] ||
              SCHEDULE_EVENT_CATEGORIES.SPECIAL_NOTE;
            return (
              <div
                key={ev.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-start sm:items-center gap-2.5">
                  <CalendarRange className="w-4 h-4 text-amber-700 mt-0.5 sm:mt-0 shrink-0" />
                  <div className="text-sm">
                    <span className={`font-heading font-bold ${cat.textClass}`}>
                      {isEn ? cat.labelEn : cat.label}: {ev.title}
                    </span>
                    {ev.note && (
                      <span className="text-slate-700"> · {ev.note}</span>
                    )}
                  </div>
                </div>
                <span className="text-xs font-medium text-slate-600 whitespace-nowrap">
                  {formatThaiDateRange(ev.start_date, ev.end_date, lang)}
                </span>
              </div>
            );
          })}
        </section>
      )}

      {/* Interactive Calendar + Collapsible Right-Hand Detail Panel */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div
          className={`${
            isDetailPanelOpen ? 'lg:col-span-6' : 'lg:col-span-12'
          } h-full flex flex-col bg-white border border-rose-200/75 rounded-2xl shadow-[0_2px_16px_-6px_rgba(225,29,85,0.08)] p-4 sm:p-6`}
        >
          {/* Month Header & Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-rose-100">
            <div className="flex items-center gap-2.5">
              <CalendarDays className="w-5 h-5 text-rose-500 shrink-0" />
              <h2 className="font-heading font-bold text-lg sm:text-xl text-slate-900">
                {monthNames[viewMonth.month]}{' '}
                {formatYearDisplay(viewMonth.year, lang)}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-xl border border-rose-200/80 bg-rose-50/50 p-0.5">
                <button
                  type="button"
                  onClick={goToPrevMonth}
                  aria-label={isEn ? 'Previous month' : 'เดือนก่อนหน้า'}
                  className="w-8 h-8 rounded-lg hover:bg-white text-slate-700 flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={jumpToToday}
                  className="px-3 h-8 rounded-lg bg-white hover:bg-rose-50 text-rose-700 font-heading font-semibold text-xs transition-colors whitespace-nowrap shadow-xs"
                >
                  {isEn ? 'Today' : 'วันนี้'}
                </button>
                <button
                  type="button"
                  onClick={goToNextMonth}
                  aria-label={isEn ? 'Next month' : 'เดือนถัดไป'}
                  className="w-8 h-8 rounded-lg hover:bg-white text-slate-700 flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={async () => {
                  if (isExportingPdf) return;
                  setIsExportingPdf(true);
                  try {
                    await exportCalendarToLandscapePDF({
                      year: viewMonth.year,
                      month: viewMonth.month,
                      effectiveDate,
                      data,
                      lang,
                    });
                  } finally {
                    setIsExportingPdf(false);
                  }
                }}
                title={
                  isEn
                    ? 'Export this month calendar as landscape PDF'
                    : 'ส่งออกปฏิทินเดือนนี้เป็นไฟล์ PDF แนวนอน'
                }
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-rose-200 bg-rose-50/80 hover:bg-rose-100 text-rose-800 font-heading font-semibold text-xs transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <FileDown className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  {isExportingPdf
                    ? isEn
                      ? 'Generating...'
                      : 'กำลังสร้าง PDF...'
                    : isEn
                    ? 'PDF Landscape'
                    : 'PDF แนวนอน'}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportCalendarToExcel({
                    year: viewMonth.year,
                    month: viewMonth.month,
                    effectiveDate,
                    data,
                    lang,
                  })
                }
                title={
                  isEn
                    ? 'Export calendar & leave summary to Excel (.xlsx)'
                    : 'ส่งออกปฏิทินและสรุปวันลาเป็นไฟล์ Excel (.xlsx)'
                }
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-emerald-200 bg-emerald-50/85 hover:bg-emerald-100 text-emerald-800 font-heading font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{isEn ? 'Export Excel' : 'ส่งออก Excel'}</span>
              </button>
              {onOpenChangeStaffPin && (
                <button
                  type="button"
                  onClick={onOpenChangeStaffPin}
                  title={
                    isEn
                      ? 'Change your personal 4-digit PIN'
                      : 'เปลี่ยนรหัสผ่าน 4 หลักส่วนตัวของพี่เลี้ยง'
                  }
                  className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-amber-200 bg-amber-50/85 hover:bg-amber-100 text-amber-900 font-heading font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
                >
                  <KeyRound className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>{isEn ? 'Change PIN' : 'เปลี่ยนรหัส PIN'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsDetailPanelOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl border font-heading font-semibold text-xs transition-colors whitespace-nowrap ${
                  isDetailPanelOpen
                    ? 'border-violet-600 bg-violet-600 text-white hover:bg-violet-700'
                    : 'border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-900'
                }`}
              >
                {isDetailPanelOpen ? (
                  <>
                    <PanelRightClose className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'Hide Panel' : 'ซ่อนด้านขวา'}</span>
                  </>
                ) : (
                  <>
                    <PanelRightOpen className="w-4 h-4 text-violet-600 shrink-0" />
                    <span>
                      {isEn
                        ? 'Staff & Leave Quota'
                        : 'เปิดดูรายชื่อ & วันหยุดคงเหลือ'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Weekday Column Headers */}
          <div className="grid grid-cols-7 gap-1.5 mt-4 mb-2 bg-gradient-to-r from-rose-50/80 via-violet-50/50 to-sky-50/70 border border-rose-100 rounded-xl py-1.5">
            {shortDays.map((dayLabel, idx) => (
              <div
                key={dayLabel}
                className={`text-center text-xs font-heading font-semibold py-0.5 ${
                  idx === 0 ? 'text-rose-600' : 'text-slate-700'
                }`}
              >
                {dayLabel}
              </div>
            ))}
          </div>

          {/* Calendar Day Buttons Grid */}
          <div className="flex-1 grid grid-cols-7 gap-1.5 auto-rows-fr">
            {calendarCells.map((cell, index) => {
              if (!cell) {
                return (
                  <div
                    key={`empty-${index}`}
                    className="min-h-[64px] sm:min-h-[76px] rounded-xl bg-slate-50/70"
                  />
                );
              }

              const { dateStr, dayNum } = cell;
              const isToday = dateStr === effectiveDate;
              const isSelected = dateStr === selectedDate;
              const dayOfWeek = getDayOfWeek(dateStr);
              const offStaffList = activeStaff.filter(
                (s) => s.offDayIndex === dayOfWeek
              );
              const dayEvents = sortedEvents.filter(
                (ev) => ev.start_date <= dateStr && dateStr <= ev.end_date
              );
              const primaryEvent = dayEvents[0];
              const eventCat = primaryEvent
                ? SCHEDULE_EVENT_CATEGORIES[primaryEvent.category] ||
                  SCHEDULE_EVENT_CATEGORIES.SPECIAL_NOTE
                : null;

              const checkedInCount = activeStaff.filter((s) =>
                Boolean(data.checkIns[`${dateStr}_${s.id}`])
              ).length;
              const leaveLogsOnDay = data.adminLogs.filter(
                (l) => l.work_date === dateStr
              );
              const approvedAdvanceEntries = leaveLogsOnDay.map((l) => {
                const st = activeStaff.find((s) => s.id === l.staff_id);
                const matchingReq = (data.leaveRequests || []).find(
                  (r) =>
                    r.staff_id === l.staff_id &&
                    r.status === 'APPROVED' &&
                    r.start_date <= dateStr &&
                    dateStr <= r.end_date
                );
                const isAdvanceApproved =
                  Boolean(matchingReq) || l.note?.includes('ล่วงหน้า');
                const submittedDate = matchingReq
                  ? extractDateStrFromTimestamp(matchingReq.created_at) ||
                    effectiveDate
                  : '';
                const noticeDays = matchingReq
                  ? getDaysBetween(submittedDate, matchingReq.start_date)
                  : null;
                const lTypeText = getLeaveTypeText(l.leave_type, lang);
                return {
                  id: l.id,
                  staffName: st ? getStaffDisplayName(st, lang) : l.staff_id,
                  isAdvanceApproved,
                  noticeDays,
                  shortLabel: lTypeText.shortLabel,
                };
              });

              const pendingReqsOnDay = (data.leaveRequests || []).filter(
                (r) => {
                  if (
                    r.status !== 'PENDING' ||
                    !(r.start_date <= dateStr && dateStr <= r.end_date)
                  ) {
                    return false;
                  }
                  const st = activeStaff.find((s) => s.id === r.staff_id);
                  return st
                    ? getStaffShiftForDate(st, dateStr, data).code !== 'OFF'
                    : true;
                }
              );
              const pendingEntries = pendingReqsOnDay.map((r) => {
                const st = activeStaff.find((s) => s.id === r.staff_id);
                const submittedDate =
                  extractDateStrFromTimestamp(r.created_at) || effectiveDate;
                const noticeDays = getDaysBetween(submittedDate, r.start_date);
                return {
                  id: r.id,
                  staffName: st ? getStaffDisplayName(st, lang) : r.staff_id,
                  noticeDays,
                };
              });

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => {
                    setSelectedDate(dateStr);
                    onPressCalendarDate(dateStr);
                  }}
                  className={`group min-h-[70px] sm:min-h-[82px] h-full p-1.5 sm:p-2 rounded-xl border text-left flex flex-col justify-between transition-all active:scale-[0.98] ${
                    isSelected
                      ? 'border-rose-500 bg-rose-50/75 ring-2 ring-rose-500/20'
                      : isToday
                      ? 'border-emerald-400 bg-emerald-50/60 hover:bg-emerald-50/90'
                      : 'border-slate-200/90 bg-white hover:border-rose-300 hover:bg-rose-50/35'
                  }`}
                >
                  <div className="flex items-center justify-between w-full gap-1">
                    <span
                      className={`font-mono-num text-xs sm:text-sm font-bold leading-none shrink-0 ${
                        isSelected
                          ? 'text-rose-700'
                          : isToday
                          ? 'text-emerald-700'
                          : dayOfWeek === 0
                          ? 'text-rose-600'
                          : 'text-slate-800'
                      }`}
                    >
                      {dayNum}
                    </span>
                    <div className="flex items-center gap-1 min-w-0">
                      {isToday && (
                        <span className="text-[10px] font-heading font-bold text-emerald-700 leading-none truncate">
                          {isEn ? 'Check in' : 'กดลงเวลา'}
                        </span>
                      )}
                      {offStaffList.length > 0 && (
                        <span className="text-[10px] text-slate-400 font-medium leading-none truncate">
                          Off{' '}
                          {offStaffList
                            .map((s) => getStaffShortDisplayName(s, lang))
                            .join('/')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="w-full space-y-0.5 min-w-0">
                    {primaryEvent && eventCat && (
                      <p
                        className={`text-[10px] font-heading font-bold truncate leading-tight ${eventCat.textClass}`}
                        title={primaryEvent.title}
                      >
                        {primaryEvent.title}
                      </p>
                    )}

                    {(checkedInCount > 0 ||
                      approvedAdvanceEntries.length > 0 ||
                      pendingEntries.length > 0) && (
                      <div className="flex flex-col gap-0.5 text-[10px] leading-tight pt-0.5">
                        {checkedInCount > 0 && (
                          <span className="font-mono-num text-emerald-700 font-bold">
                            ✓{checkedInCount}
                          </span>
                        )}
                        {approvedAdvanceEntries.map((entry) =>
                          entry.isAdvanceApproved ? (
                            <div
                              key={entry.id}
                              className="text-emerald-700 leading-tight"
                              title={
                                isEn
                                  ? `${entry.staffName} Leave${
                                      entry.noticeDays !== null
                                        ? ` (${entry.noticeDays}d notice)`
                                        : ''
                                    } - Approved`
                                  : `${entry.staffName} ลา${
                                      entry.noticeDays !== null
                                        ? ` แจ้งล่วงหน้า ${entry.noticeDays} วัน`
                                        : ''
                                    } (อนุมัติแล้ว)`
                              }
                            >
                              <div className="font-bold truncate">
                                {entry.staffName} {isEn ? 'Leave' : 'ลา'}
                              </div>
                              {entry.noticeDays !== null && (
                                <div className="font-semibold">
                                  {isEn ? 'Notice ' : 'แจ้งล่วงหน้า '}
                                  <span className="font-mono-num">
                                    {entry.noticeDays}
                                  </span>
                                  {isEn ? 'd' : ' วัน'}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div
                              key={entry.id}
                              className="text-blue-700 font-bold leading-tight truncate"
                              title={`${entry.staffName} ${entry.shortLabel}`}
                            >
                              {entry.staffName} {entry.shortLabel}
                            </div>
                          )
                        )}
                        {pendingEntries.map((entry) => (
                          <div
                            key={entry.id}
                            className="text-amber-700 leading-tight"
                            title={
                              isEn
                                ? `${entry.staffName} Leave (${entry.noticeDays}d notice - Pending)`
                                : `${entry.staffName} ลา แจ้งล่วงหน้า ${entry.noticeDays} วัน (รออนุมัติ)`
                            }
                          >
                            <div className="font-bold truncate">
                              {entry.staffName}{' '}
                              {isEn ? '(Pending)' : 'ลา (รออนุมัติ)'}
                            </div>
                            <div className="font-semibold">
                              {isEn ? 'Notice ' : 'แจ้งล่วงหน้า '}
                              <span className="font-mono-num">
                                {entry.noticeDays}
                              </span>
                              {isEn ? 'd' : ' วัน'}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Calendar Legend & Compact Advance Leave Summary */}
          <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-500">
            {advanceLeaveSummaryByStaff.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="font-heading font-semibold text-slate-700">
                  {isEn
                    ? 'Advance Leave on Calendar:'
                    : 'แจ้งลาล่วงหน้าบนปฏิทิน:'}
                </span>
                {advanceLeaveSummaryByStaff.map(
                  ({
                    staff,
                    totalAdvanceDays,
                    pendingDays,
                    approvedDays,
                    noticeDays,
                    earliestDate,
                    quotaYear,
                    baseQuota,
                    usedDays,
                    remainingQuota,
                  }) => {
                    const isAllApproved = approvedDays > 0 && pendingDays === 0;
                    const sName = getStaffDisplayName(staff, lang);
                    return (
                      <button
                        key={staff.id}
                        type="button"
                        onClick={() => {
                          if (!earliestDate) return;
                          setSelectedDate(earliestDate);
                          const [y, m] = earliestDate.split('-').map(Number);
                          setViewMonth({ year: y, month: m - 1 });
                        }}
                        className={`inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline ${
                          isAllApproved ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        <span>
                          {sName} {totalAdvanceDays}
                          {isEn ? 'd' : ' วัน'}
                        </span>
                        <span className="font-mono-num">
                          {isEn
                            ? `(${noticeDays}d notice · ${
                                isAllApproved
                                  ? `Approved · ${quotaYear}: ${usedDays}/${baseQuota} used, ${remainingQuota} left`
                                  : 'Pending'
                              })`
                            : `(แจ้งล่วงหน้า ${noticeDays} วัน · ${
                                isAllApproved
                                  ? `อนุมัติแล้ว · ปี ${quotaYear} ใช้ไป ${usedDays}/${baseQuota} วัน เหลือ ${remainingQuota} วัน`
                                  : 'รออนุมัติ'
                              })`}
                        </span>
                      </button>
                    );
                  }
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded border border-emerald-500 bg-emerald-50 inline-block" />
                {isEn ? 'Today' : 'วันปัจจุบัน'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded border border-rose-600 bg-rose-50 inline-block" />
                {isEn ? 'Selected Date' : 'วันที่กำลังเลือกดู'}
              </span>
              <span className="font-semibold text-emerald-700">
                · {isEn ? 'Approved Leave (text)' : 'ลาล่วงหน้าอนุมัติ (ตัวอักษรสีเขียว)'}
              </span>
              <span className="font-semibold text-amber-700">
                · {isEn ? 'Pending (text)' : 'รออนุมัติ (ตัวอักษรสีส้ม)'}
              </span>
              <span>
                {isEn
                  ? '· Displays weekly Off days & school term events'
                  : '· แสดงชื่อผู้หยุดประจำวัน (Off) และช่วงปิดเทอม/เปิดเทอม'}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Selected Calendar Day Detail & Staff Action Cards */}
        {isDetailPanelOpen && (
          <div className="lg:col-span-6 h-full flex flex-col gap-3.5">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-[0_1px_3px_rgba(23,21,18,0.04)] p-4 sm:p-5 shrink-0">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-heading font-semibold text-rose-600">
                    {isViewingToday
                      ? isEn
                        ? "Today's Attendance Check-In"
                        : 'ลงเวลาเข้างานวันนี้'
                      : selectedDate > effectiveDate
                      ? isEn
                        ? 'Upcoming Schedule'
                        : 'กำหนดการล่วงหน้า'
                      : isEn
                      ? 'Past Record'
                      : 'ข้อมูลย้อนหลัง'}
                  </p>
                  <h2 className="font-heading font-bold text-lg text-slate-900 mt-0.5">
                    {selectedFormattedDate}
                  </h2>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!isViewingToday && (
                    <button
                      type="button"
                      onClick={jumpToToday}
                      className="px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 font-heading font-semibold text-xs transition-colors whitespace-nowrap"
                    >
                      {isEn ? 'Back to Today' : 'กลับไปวันนี้'}
                    </button>
                  )}
                  {isAdminAuthenticated && onOpenAddStaffModal && (
                    <button
                      type="button"
                      onClick={onOpenAddStaffModal}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-heading font-semibold text-xs transition-colors whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Add Staff' : 'เพิ่มพนักงาน'}</span>
                    </button>
                  )}
                  {isAdminAuthenticated && onQuickAddScheduleForDate && (
                    <button
                      type="button"
                      onClick={() => onQuickAddScheduleForDate(selectedDate)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-heading font-semibold text-xs transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Add Event' : 'กำกับวัน'}</span>
                    </button>
                  )}
                </div>
              </div>

              {eventsOnSelectedDate.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                  {eventsOnSelectedDate.map((ev) => {
                    const cat =
                      SCHEDULE_EVENT_CATEGORIES[ev.category] ||
                      SCHEDULE_EVENT_CATEGORIES.SPECIAL_NOTE;
                    return (
                      <div
                        key={ev.id}
                        className={`rounded-xl border px-3.5 py-2.5 text-xs ${cat.surfaceClass}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-heading font-bold ${cat.textClass}`}
                          >
                            {isEn ? cat.labelEn : cat.label}: {ev.title}
                          </span>
                        </div>
                        {ev.note && (
                          <p className="text-slate-700 mt-0.5">{ev.note}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex-1 grid grid-cols-1 gap-3">
              {activeStaff.map((staff) => {
                const evalRes = evaluateStaffStatus(
                  staff,
                  selectedDate,
                  effectiveTime,
                  effectiveDate,
                  data
                );
                const shift = evalRes.shift;
                const isNightWatch =
                  staff.nightWatchDays.includes(selectedDayIdx);
                const selectedYear = Number(selectedDate.slice(0, 4));
                const { baseQuota, usedDays, remainingQuota } =
                  getStaffQuotaSummary(data, staff, selectedYear);

                const approvedAdvanceReq =
                  evalRes.state === 'ADMIN_LOGGED'
                    ? (data.leaveRequests || []).find(
                        (r) =>
                          r.staff_id === staff.id &&
                          r.status === 'APPROVED' &&
                          r.start_date <= selectedDate &&
                          selectedDate <= r.end_date
                      )
                    : undefined;
                const isApprovedAdvanceCard =
                  evalRes.state === 'ADMIN_LOGGED' &&
                  (Boolean(approvedAdvanceReq) ||
                    Boolean(evalRes.adminLog?.note?.includes('ล่วงหน้า')));
                const approvedNoticeDays = approvedAdvanceReq
                  ? getDaysBetween(
                      extractDateStrFromTimestamp(
                        approvedAdvanceReq.created_at
                      ) || effectiveDate,
                      approvedAdvanceReq.start_date
                    )
                  : null;

                let cardSurface = 'border-slate-200 bg-white';
                if (evalRes.state === 'CHECKED_IN_ON_TIME') {
                  cardSurface = 'border-emerald-300 bg-emerald-50/30';
                } else if (evalRes.state === 'CHECKED_IN_LATE') {
                  cardSurface = 'border-amber-300 bg-amber-50/30';
                } else if (evalRes.state === 'ADMIN_LOGGED') {
                  cardSurface = isApprovedAdvanceCard
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : 'border-slate-300 bg-slate-50/80';
                } else if (evalRes.state === 'WEEKLY_OFF') {
                  cardSurface = 'border-slate-200 bg-slate-50/60';
                } else if (
                  isViewingToday &&
                  evalRes.state === 'MISSING_ALERT'
                ) {
                  cardSurface = 'border-red-300 bg-red-50/20';
                }

                return (
                  <article
                    key={staff.id}
                    className={`rounded-2xl border ${cardSurface} shadow-[0_1px_3px_rgba(23,21,18,0.04)] p-4 flex flex-col justify-between gap-3 transition-colors`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl ${staff.avatarBgClass} text-white font-heading font-bold text-sm flex items-center justify-center shrink-0`}
                        >
                          {getStaffShortDisplayName(staff, lang)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="font-heading font-bold text-base text-slate-900">
                              {getStaffDisplayName(staff, lang)}
                            </h3>
                            {!isEn && (
                              <span className="text-xs text-slate-500">
                                {staff.engName}
                              </span>
                            )}
                            <span aria-hidden="true" className="text-slate-300 text-xs">
                              ·
                            </span>
                            <span className="text-xs font-medium text-slate-500">
                              {getStaffPositionLabel(staff, lang)}
                            </span>
                            {isNightWatch && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700">
                                · <Moon className="w-3.5 h-3.5" />{' '}
                                {isEn ? 'Night Watch' : 'ไนท์วอช'}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {getShiftLabel(shift.code, lang)}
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
                                      ? ` (เลื่อนจาก ${evalRes.originalShift.shortTime} อัตโนมัติ)`
                                      : ' (เปลี่ยนเวลากะอัตโนมัติ)'
                                  }`}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-[11px] text-slate-500 leading-tight">
                          {isEn ? `${selectedYear} Quota` : `โควตาปี ${selectedYear}`}
                        </p>
                        <p
                          className={`font-mono-num font-bold text-sm mt-0.5 ${
                            remainingQuota <= 5
                              ? 'text-red-600'
                              : 'text-emerald-700'
                          }`}
                        >
                          {isEn
                            ? `${remainingQuota}/${baseQuota} left`
                            : `เหลือ ${remainingQuota}/${baseQuota} วัน`}
                        </p>
                        {usedDays > 0 && (
                          <p className="text-[11px] font-mono-num text-rose-600 font-semibold">
                            {isEn ? `${usedDays} used` : `ใช้แล้ว ${usedDays} วัน`}
                          </p>
                        )}
                      </div>
                    </div>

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
                        const boxClass = isLate
                          ? 'bg-amber-100/70 border-amber-300 text-amber-950'
                          : 'bg-emerald-100/70 border-emerald-200 text-emerald-950';
                        const iconClass = isLate
                          ? 'text-amber-700'
                          : 'text-emerald-700';

                        return (
                          <div className="space-y-2">
                            <div
                              className={`flex items-center justify-between gap-2 border px-3.5 py-2.5 rounded-xl ${boxClass}`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {isLate ? (
                                  <ClockAlert
                                    className={`w-4 h-4 ${iconClass} shrink-0`}
                                  />
                                ) : (
                                  <Check
                                    className={`w-4 h-4 ${iconClass} shrink-0`}
                                  />
                                )}
                                <div className="min-w-0">
                                  <span className="text-xs font-heading font-bold block">
                                    {isLate
                                      ? isEn
                                        ? 'Checked in late '
                                        : 'เข้างานสาย '
                                      : isEn
                                      ? 'Checked in on time '
                                      : 'เข้างานปกติ '}
                                    <span className="font-mono-num">
                                      {formatTimeUnit(rec.checkin_time, lang)}
                                    </span>
                                    {rec.early_checkin_approved && (
                                      <span className="text-[11px] font-semibold text-sky-800 ml-1">
                                        {isEn
                                          ? '(Emergency Early In)'
                                          : '(เข้าก่อนเวลาฉุกเฉิน)'}
                                      </span>
                                    )}
                                  </span>
                                  {rec.checkout_time ? (
                                    <div className="mt-0.5">
                                      <span className="text-[11px] font-semibold text-slate-700 block">
                                        {isEn ? 'Checked out ' : 'ออกงาน '}
                                        <span className="font-mono-num font-bold">
                                          {formatTimeUnit(rec.checkout_time, lang)}
                                        </span>
                                        {rec.checkout_type === 'EARLY_APPROVED'
                                          ? isEn
                                            ? ' (Early)'
                                            : ' (ก่อนเวลา)'
                                          : ''}
                                      </span>
                                      {rec.checkout_note && (
                                        <span className="text-[11px] font-medium text-amber-800 block mt-0.5">
                                          {isEn ? 'Note:' : 'หมายเหตุ:'}{' '}
                                          {rec.checkout_note}
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 mt-0.5">
                                      <Timer className="w-3 h-3 shrink-0" />
                                      {avail.canRegularCheckout ? (
                                        isEn ? (
                                          '8 hrs completed · Ready to check out'
                                        ) : (
                                          'ครบ 8 ชม. แล้ว · กดออกงานได้'
                                        )
                                      ) : isEn ? (
                                        <>
                                          Out at{' '}
                                          <span className="font-mono-num font-bold">
                                            {avail.targetTime}
                                          </span>{' '}
                                          ({formatDurationMinutes(avail.remainingMinutes, 'en')}{' '}
                                          left)
                                        </>
                                      ) : (
                                        <>
                                          ออกงาน{' '}
                                          <span className="font-mono-num font-bold">
                                            {avail.targetTime} น.
                                          </span>{' '}
                                          (อีก {formatDurationMinutes(avail.remainingMinutes, 'th')})
                                        </>
                                      )}
                                    </span>
                                  )}
                                </div>
                              </div>
                              {rec.checkout_time && (
                                <span
                                  className={`inline-flex items-center gap-1 text-[11px] font-heading font-semibold shrink-0 ${
                                    isLate ? 'text-amber-900' : 'text-emerald-800'
                                  }`}
                                >
                                  <Lock className="w-3 h-3" />{' '}
                                  {isEn ? 'Locked' : 'ล็อกแล้ว'}
                                </span>
                              )}
                            </div>

                            {isViewingToday && !rec.checkout_time && (
                              <button
                                type="button"
                                onClick={() => onOpenStaffPinModal(staff.id)}
                                className={`w-full py-2.5 px-3.5 rounded-xl font-heading font-bold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                                  avail.canRegularCheckout
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                    : 'bg-white hover:bg-rose-50 text-rose-700 border border-rose-200'
                                }`}
                              >
                                <LogOut className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {avail.canRegularCheckout
                                    ? isEn
                                      ? 'Check Out Now (8 hrs done)'
                                      : 'กดออกงาน (ครบ 8 ชม. แล้ว)'
                                    : isEn
                                    ? 'Check Out / Early Leave (PIN)'
                                    : 'ออกงาน / ออกก่อนเวลา (ใส่รหัส)'}
                                </span>
                              </button>
                            )}
                          </div>
                        );
                      })()}

                    {evalRes.state === 'ADMIN_LOGGED' && evalRes.leaveTypeObj && (
                      <div
                        className={`px-3.5 py-2.5 rounded-xl border ${
                          isApprovedAdvanceCard
                            ? 'bg-emerald-100/70 border-emerald-200'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-heading font-bold ${
                              isApprovedAdvanceCard
                                ? 'text-emerald-800'
                                : evalRes.leaveTypeObj.textClass
                            }`}
                          >
                            <ShieldCheck className="w-4 h-4 shrink-0" />
                            {
                              getLeaveTypeText(
                                evalRes.adminLog?.leave_type || 'ANNUAL',
                                lang
                              ).shortLabel
                            }
                            {isApprovedAdvanceCard &&
                              approvedNoticeDays !== null && (
                                <span className="font-mono-num">
                                  {isEn
                                    ? ` · ${approvedNoticeDays}d notice (Approved)`
                                    : ` · แจ้งล่วงหน้า ${approvedNoticeDays} วัน (อนุมัติแล้ว)`}
                                </span>
                              )}
                          </span>
                          <Lock
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isApprovedAdvanceCard
                                ? 'text-emerald-700'
                                : 'text-slate-400'
                            }`}
                          />
                        </div>
                        {evalRes.adminLog?.note && (
                          <p className="text-xs text-slate-600 mt-1">
                            {isEn ? 'Note:' : 'หมายเหตุ:'}{' '}
                            {evalRes.adminLog.note}
                          </p>
                        )}
                      </div>
                    )}

                    {evalRes.state === 'WEEKLY_OFF' && (
                      <div className="flex items-center justify-between bg-slate-100 border border-slate-200 text-slate-700 px-3.5 py-2.5 rounded-xl text-xs">
                        <span className="inline-flex items-center gap-2 font-heading font-semibold">
                          <Coffee className="w-4 h-4 text-rose-500 shrink-0" />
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
                        <span className="font-semibold text-slate-500">Off</span>
                      </div>
                    )}

                    {isViewingToday &&
                      evalRes.state === 'WAITING_CHECKIN' &&
                      (() => {
                        const checkInWin = getCheckInWindowStatus(
                          shift.start,
                          effectiveTime
                        );
                        if (!checkInWin.isOpen && checkInWin.opensAt) {
                          return (
                            <div className="space-y-2">
                              <div className="w-full py-2.5 px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 font-heading font-semibold text-xs flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5">
                                  <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                  <span>
                                    {isEn
                                      ? `Opens 15m before shift (${checkInWin.opensAt})`
                                      : `เปิดเข้างานก่อน 15 นาที (${checkInWin.opensAt} น.)`}
                                  </span>
                                </span>
                                <span className="font-mono-num text-[11px] text-slate-500 shrink-0">
                                  {isEn
                                    ? `in ${formatDurationMinutes(
                                        checkInWin.minutesUntilOpen,
                                        'en'
                                      )}`
                                    : `อีก ${formatDurationMinutes(
                                        checkInWin.minutesUntilOpen,
                                        'th'
                                      )}`}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => onOpenStaffPinModal(staff.id)}
                                className="w-full py-2.5 px-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-heading font-bold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                              >
                                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {isEn
                                    ? 'Emergency Early Check-In (Daily Code)'
                                    : 'เข้างานก่อนเวลาฉุกเฉิน (ใส่รหัสจากแอดมิน)'}
                                </span>
                              </button>
                            </div>
                          );
                        }
                        return (
                          <button
                            type="button"
                            onClick={() => onOpenStaffPinModal(staff.id)}
                            className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-heading font-bold text-sm flex items-center justify-center gap-2 transition-all"
                          >
                            <KeyRound className="w-4 h-4 shrink-0" />
                            <span>
                              {isEn
                                ? 'Check In Now (Enter PIN)'
                                : 'กดลงเวลาเข้างาน (ใส่รหัสส่วนตัว)'}
                            </span>
                          </button>
                        );
                      })()}

                    {isViewingToday && evalRes.state === 'MISSING_ALERT' && (
                      <div className="space-y-2">
                        <div className="bg-red-50 border border-red-200 text-red-800 px-3 py-2 rounded-xl flex items-center gap-2 text-xs font-semibold">
                          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                          <span>
                            {isEn
                              ? `More than 15 mins past shift start (${shift.start})`
                              : `เลยเวลาเริ่มกะ (${shift.start} น.) เกิน 15 นาที`}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenStaffPinModal(staff.id)}
                          className="w-full py-3 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-[0.99] text-white font-heading font-bold text-sm flex items-center justify-center gap-2 transition-all"
                        >
                          <KeyRound className="w-4 h-4 shrink-0" />
                          <span>
                            {isEn
                              ? 'Late Check-In (Enter PIN)'
                              : 'กดลงเวลาเข้างานย้อนหลัง (บันทึกสาย)'}
                          </span>
                        </button>
                      </div>
                    )}

                    {!isViewingToday &&
                      (evalRes.state === 'WAITING_CHECKIN' ||
                        evalRes.state === 'MISSING_ALERT') &&
                      (() => {
                        const pendingReq = (data.leaveRequests || []).find(
                          (r) =>
                            r.staff_id === staff.id &&
                            r.status === 'PENDING' &&
                            r.start_date <= selectedDate &&
                            selectedDate <= r.end_date
                        );
                        if (pendingReq) {
                          const pendingWorkingDays = enumerateDateRange(
                            pendingReq.start_date,
                            pendingReq.end_date
                          ).filter(
                            (d) =>
                              getStaffShiftForDate(staff, d, data).code !== 'OFF'
                          ).length;
                          const pendingNoticeDays = getDaysBetween(
                            extractDateStrFromTimestamp(
                              pendingReq.created_at
                            ) || effectiveDate,
                            pendingReq.start_date
                          );
                          return (
                            <div className="bg-amber-50 border border-amber-200 px-3.5 py-2 rounded-xl text-xs text-amber-800 flex items-center justify-between gap-2">
                              <span className="font-heading font-semibold">
                                {isEn
                                  ? `${pendingNoticeDays}d notice · ${pendingWorkingDays}d requested`
                                  : `แจ้งลาก่อนล่วงหน้า ${pendingNoticeDays} วัน · ขอลา ${pendingWorkingDays} วัน`}
                              </span>
                              <span className="font-semibold">
                                {isEn ? 'Pending' : 'รออนุมัติ'}
                              </span>
                            </div>
                          );
                        }
                        return (
                          <div className="bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl text-xs text-slate-600 flex items-center justify-between">
                            <span>
                              {selectedDate > effectiveDate
                                ? isEn
                                  ? `Scheduled: starts at ${shift.start}`
                                  : `ตารางล่วงหน้า: เริ่มกะ ${shift.start} น.`
                                : isEn
                                ? 'No check-in recorded'
                                : 'ไม่มีบันทึกการเข้างานในวันนี้'}
                            </span>
                            <span className="text-slate-400">
                              {selectedDate > effectiveDate
                                ? isEn
                                  ? 'Upcoming'
                                  : 'รอถึงวันงาน'
                                : '-'}
                            </span>
                          </div>
                        );
                      })()}
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Attendance Check-In & Check-Out Time Log Table Below Calendar */}
      <section
        aria-label={
          isEn
            ? 'Daily Check-In & Check-Out Log'
            : 'บันทึกเวลาเข้า-ออกงาน'
        }
        className="bg-white rounded-2xl border border-rose-200/75 shadow-[0_2px_16px_-6px_rgba(225,29,85,0.08)] p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-rose-100">
          <div>
            <h2 className="font-heading font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-rose-500 shrink-0" />
              <span>
                {isEn
                  ? 'Daily Check-In & Check-Out Times'
                  : 'บันทึกเวลาเข้า-ออกงาน'}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isEn
                ? 'Displays staff check-in and check-out times only (leave requests & advance notice appear on the calendar above).'
                : 'แสดงเฉพาะเวลาเข้างาน-ออกงานของพนักงาน (รายการลาและแจ้งล่วงหน้ากี่วันแสดงบนปฏิทินด้านบน)'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-rose-200/80 bg-rose-50/50 p-0.5">
              <button
                type="button"
                onClick={() => setLogScope('MONTH')}
                className={`px-3 h-8 rounded-lg font-heading font-semibold text-xs transition-colors whitespace-nowrap ${
                  logScope === 'MONTH'
                    ? 'bg-white text-rose-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isEn
                  ? `${monthNames[viewMonth.month]}`
                  : `เดือน ${monthNames[viewMonth.month]}`}
              </button>
              <button
                type="button"
                onClick={() => setLogScope('ALL')}
                className={`px-3 h-8 rounded-lg font-heading font-semibold text-xs transition-colors whitespace-nowrap ${
                  logScope === 'ALL'
                    ? 'bg-white text-rose-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isEn
                  ? `All (${allTimeAttendanceCount})`
                  : `ทั้งหมด (${allTimeAttendanceCount})`}
              </button>
            </div>

            <select
              value={logStaffFilter}
              onChange={(e) =>
                setLogStaffFilter(e.target.value as 'ALL' | StaffId)
              }
              aria-label={isEn ? 'Filter by staff' : 'กรองรายชื่อพี่เลี้ยง'}
              className="h-9 bg-slate-50 border border-slate-200 rounded-xl px-2.5 text-xs font-heading font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500"
            >
              <option value="ALL">
                {isEn ? 'All Staff' : 'พี่เลี้ยงทุกคน'}
              </option>
              {activeStaff.map((s) => (
                <option key={s.id} value={s.id}>
                  {getStaffDisplayName(s, lang)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                exportCalendarToExcel({
                  year: viewMonth.year,
                  month: viewMonth.month,
                  effectiveDate,
                  data,
                  lang,
                  filterScope: logScope,
                  filterStaffId: logStaffFilter,
                  filterRecordType: 'ATTENDANCE',
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-heading font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Export Excel (.xlsx)' : 'ส่งออก Excel'}</span>
            </button>
          </div>
        </div>

        {attendanceRows.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
            <span>
              {isEn ? 'Total records:' : 'บันทึกเข้า-ออกงาน:'}{' '}
              <strong className="font-mono-num text-emerald-700">
                {attendanceRows.length}
              </strong>{' '}
              {isEn ? 'entries' : 'รายการ'}{' '}
              <span className="text-slate-400">
                (
                {isEn
                  ? `${checkedOutCount} checked out`
                  : `ลงเวลาออกแล้ว ${checkedOutCount} รายการ`}
                )
              </span>
            </span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-rose-50/60 text-slate-700 border-y border-rose-100 font-heading text-xs">
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                  {isEn ? 'Date' : 'วันที่'}
                </th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                  {isEn ? 'Staff' : 'ชื่อพี่เลี้ยง'}
                </th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                  {isEn ? 'Shift' : 'กะงาน'}
                </th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                  {isEn ? 'Check-In Time' : 'เวลาเข้างาน'}
                </th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                  {isEn ? 'Check-Out Time' : 'เวลาออกงาน'}
                </th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                  {isEn ? 'Note' : 'หมายเหตุ'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {attendanceRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-xs sm:text-sm text-slate-400"
                  >
                    <p>
                      {logScope === 'MONTH'
                        ? isEn
                          ? `No check-in/out records in ${monthNames[viewMonth.month]} ${formatYearDisplay(viewMonth.year, lang)}.`
                          : `ยังไม่มีบันทึกเวลาเข้า-ออกงานในเดือน ${monthNames[viewMonth.month]} ${formatYearDisplay(viewMonth.year, lang)}`
                        : isEn
                        ? 'No check-in/out records yet.'
                        : 'ยังไม่มีบันทึกเวลาเข้า-ออกงาน'}
                    </p>
                    {logScope === 'MONTH' && allTimeAttendanceCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setLogScope('ALL')}
                        className="mt-2 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-heading font-semibold text-xs transition-colors"
                      >
                        {isEn
                          ? `Show all ${allTimeAttendanceCount} records`
                          : `ดูบันทึกทั้งหมด (${allTimeAttendanceCount} รายการ)`}
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                attendanceRows.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-rose-50/25 transition-colors align-top"
                  >
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(row.dateStr);
                          const [y, m] = row.dateStr.split('-').map(Number);
                          setViewMonth({ year: y, month: m - 1 });
                        }}
                        className="text-left hover:text-rose-700 transition-colors"
                        title={
                          isEn
                            ? 'Jump calendar to this date'
                            : 'ดูวันที่นี้บนปฏิทิน'
                        }
                      >
                        <div className="text-xs font-semibold text-slate-800">
                          {formatThaiDate(row.dateStr, lang)}
                        </div>
                      </button>
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-7 h-7 rounded-lg ${row.staffAvatarBgClass} text-white font-heading font-bold text-xs flex items-center justify-center shrink-0`}
                        >
                          {row.staffShortName}
                        </span>
                        <div>
                          <div className="text-xs font-bold text-slate-900">
                            {row.staffName}
                          </div>
                          {row.staffPosition && (
                            <div className="text-[11px] text-slate-500">
                              {row.staffPosition}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {row.shiftLabel}
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-num text-xs font-bold text-slate-900">
                            {formatTimeUnit(row.checkinTime || '', lang)}
                          </span>
                          <span
                            className={`text-[11px] font-heading font-bold ${
                              row.checkinStatus === 'LATE'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {row.checkinStatus === 'LATE'
                              ? isEn
                                ? '· Late'
                                : '· สาย'
                              : isEn
                              ? '· On time'
                              : '· ปกติ'}
                          </span>
                        </div>
                        {row.earlyCheckinApproved && (
                          <div className="text-[11px] font-semibold text-sky-700">
                            {isEn
                              ? 'Emergency Early In'
                              : 'เข้าก่อนเวลาฉุกเฉิน'}
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {row.checkoutTime ? (
                        <div className="space-y-0.5">
                          <div className="font-mono-num text-xs font-bold text-slate-800">
                            {formatTimeUnit(row.checkoutTime, lang)}
                          </div>
                          <div
                            className={`text-[11px] font-semibold ${
                              row.checkoutType === 'EARLY_APPROVED'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {row.checkoutType === 'EARLY_APPROVED'
                              ? isEn
                                ? 'Early (Approved)'
                                : 'ออกก่อนเวลา (อนุมัติ)'
                              : isEn
                              ? 'Regular'
                              : 'ออกงานปกติ'}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-amber-700">
                          {isEn ? 'Pending check-out' : 'ยังไม่ลงเวลาออก'}
                        </span>
                      )}
                    </td>

                    <td className="py-2.5 px-3 text-xs">
                      {row.checkoutNote ? (
                        <span className="text-amber-800 font-medium">
                          {row.checkoutNote}
                        </span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Future Schedule & Holiday Annotations */}
      {upcomingOrActiveEvents.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 shadow-[0_1px_3px_rgba(23,21,18,0.04)] p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-4">
            <h2 className="font-heading font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
              <CalendarRange className="w-5 h-5 text-amber-600 shrink-0" />
              <span>
                {isEn
                  ? 'Upcoming Schedule Events & School Breaks'
                  : 'กำหนดการ & ช่วงวันหยุดล่วงหน้า (ปิดเทอม / เปิดเทอม)'}
              </span>
            </h2>
            <p className="text-xs text-slate-500">
              {isEn
                ? 'Tap any event to view its dates on the calendar'
                : 'กดเลือกวันที่บนปฏิทินด้านบนเพื่อดูรายละเอียดแต่ละวัน'}
            </p>
          </div>

          <div className="divide-y divide-slate-100">
            {upcomingOrActiveEvents.map((ev) => {
              const cat =
                SCHEDULE_EVENT_CATEGORIES[ev.category] ||
                SCHEDULE_EVENT_CATEGORIES.SPECIAL_NOTE;
              const isActive =
                ev.start_date <= effectiveDate && effectiveDate <= ev.end_date;

              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    setSelectedDate(ev.start_date);
                    const [y, m] = ev.start_date.split('-').map(Number);
                    setViewMonth({ year: y, month: m - 1 });
                  }}
                  className="w-full text-left py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 px-2 rounded-lg transition-colors"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-xs font-heading font-bold ${cat.textClass}`}
                      >
                        {isEn ? cat.labelEn : cat.label}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-heading font-bold text-sm text-slate-900">
                        {ev.title}
                      </span>
                      {isActive && (
                        <span className="text-xs font-semibold text-emerald-700">
                          {isEn ? '· Active Today' : '· กำลังดำเนินการวันนี้'}
                        </span>
                      )}
                    </div>
                    {ev.note && (
                      <p className="text-xs text-slate-600">{ev.note}</p>
                    )}
                  </div>
                  <div className="text-xs font-medium text-slate-700 whitespace-nowrap">
                    {formatThaiDateRange(ev.start_date, ev.end_date, lang)}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
