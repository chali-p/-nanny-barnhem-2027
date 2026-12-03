import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  ClockAlert,
  Coffee,
  FileDown,
  FileSpreadsheet,
  KeyRound,
  Lock,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Plus,
  ShieldCheck,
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
  enumerateDateRange,
  evaluateStaffStatus,
  extractDateStrFromTimestamp,
  formatThaiDate,
  formatThaiDateRange,
  formatTimeUnit,
  formatYearDisplay,
  getActiveStaffList,
  getDayNameByLang,
  getDayOfWeek,
  getDaysBetween,
  getEffectivePolicyBanner,
  getStaffDisplayName,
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
            if (req.status === 'APPROVED' && req.end_date < effectiveDate) return;

            const submittedDate =
              extractDateStrFromTimestamp(req.created_at) || effectiveDate;

            enumerateDateRange(req.start_date, req.end_date).forEach((d) => {
              if (getStaffShiftForDate(staff, d, data).code === 'OFF') return;
              if (req.status === 'APPROVED' && d < effectiveDate) return;

              const leadDays = getDaysBetween(submittedDate, d);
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
        className="bg-gradient-to-r from-rose-50/85 via-white to-amber-50/55 border border-rose-200/75 rounded-2xl px-4 sm:px-5 py-2.5 sm:py-3 flex items-start justify-between gap-3"
      >
        <div className="text-xs sm:text-sm text-slate-700 space-y-0.5 leading-snug sm:leading-relaxed min-w-0">
          {activePolicyLines.map((line, idx) => (
            <p
              key={idx}
              className={
                idx === 0
                  ? 'font-heading font-semibold text-slate-900'
                  : 'text-slate-600'
              }
            >
              {line}
            </p>
          ))}
        </div>

        {isAdminAuthenticated && onEditPolicyBanner && (
          <button
            type="button"
            onClick={onEditPolicyBanner}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 font-heading font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
            title={isEn ? 'Edit banner text' : 'แก้ไขข้อความแถบนี้'}
          >
            <Pencil className="w-3.5 h-3.5 shrink-0" />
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
          } h-full flex flex-col bg-white border border-rose-100 rounded-2xl p-4 sm:p-6`}
        >
          {/* Month Header & Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-rose-100/80">
            <div className="flex items-center gap-2.5">
              <CalendarDays className="w-5 h-5 text-rose-500 shrink-0" />
              <h2 className="font-heading font-bold text-lg sm:text-xl text-slate-900">
                {monthNames[viewMonth.month]}{' '}
                {formatYearDisplay(viewMonth.year, lang)}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50/70 p-0.5">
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
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-rose-200 bg-rose-50/60 hover:bg-rose-100/70 text-rose-700 font-heading font-semibold text-xs transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <FileDown className="w-4 h-4 shrink-0" />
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
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-800 font-heading font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Export Excel' : 'ส่งออก Excel'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsDetailPanelOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border font-heading font-semibold text-xs transition-colors whitespace-nowrap ${
                  isDetailPanelOpen
                    ? 'border-slate-800 bg-slate-900 text-white hover:bg-slate-800'
                    : 'border-slate-200 bg-white hover:bg-rose-50/60 hover:border-rose-200 text-slate-800'
                }`}
              >
                {isDetailPanelOpen ? (
                  <>
                    <PanelRightClose className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'Hide Panel' : 'ซ่อนด้านขวา'}</span>
                  </>
                ) : (
                  <>
                    <PanelRightOpen className="w-4 h-4 text-rose-600 shrink-0" />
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
          <div className="grid grid-cols-7 gap-1.5 mt-4 mb-2 bg-rose-50/50 rounded-xl py-1.5">
            {shortDays.map((dayLabel, idx) => (
              <div
                key={dayLabel}
                className={`text-center text-xs font-heading font-semibold py-0.5 ${
                  idx === 0 ? 'text-rose-600' : 'text-slate-600'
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
                    className="min-h-[64px] sm:min-h-[76px] rounded-xl bg-slate-50/40"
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
                  ? getDaysBetween(submittedDate, dateStr)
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
              const hasApprovedAdvanceOnDay = approvedAdvanceEntries.some(
                (e) => e.isAdvanceApproved
              );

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
                const noticeDays = getDaysBetween(submittedDate, dateStr);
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
                  className={`group min-h-[64px] sm:min-h-[76px] h-full p-1.5 sm:p-2 rounded-xl border text-left flex flex-col justify-between transition-all active:scale-[0.98] ${
                    isSelected
                      ? 'border-rose-500 bg-rose-50/80 ring-2 ring-rose-500/25'
                      : hasApprovedAdvanceOnDay
                      ? 'border-emerald-400 bg-emerald-50/80 hover:bg-emerald-50'
                      : isToday
                      ? 'border-emerald-400 bg-emerald-50/50 hover:bg-emerald-50/80'
                      : 'border-slate-200/80 bg-white hover:border-rose-300 hover:bg-rose-50/25'
                  }`}
                >
                  <div className="flex items-center justify-between w-full gap-1">
                    <span
                      className={`font-mono-num text-xs sm:text-sm font-bold leading-none shrink-0 ${
                        isSelected
                          ? 'text-rose-700'
                          : isToday || hasApprovedAdvanceOnDay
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

                  <div className="w-full space-y-0.5 overflow-hidden">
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
                {isEn
                  ? 'Today / Approved Advance Leave'
                  : 'วันปัจจุบัน / ลาล่วงหน้า (อนุมัติแล้ว)'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded border border-rose-600 bg-rose-50 inline-block" />
                {isEn ? 'Selected Date' : 'วันที่กำลังเลือกดู'}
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
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shrink-0">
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
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-heading font-semibold text-xs transition-colors whitespace-nowrap"
                    >
                      {isEn ? 'Back to Today' : 'กลับไปวันนี้'}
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
                      selectedDate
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
                    className={`rounded-2xl border ${cardSurface} p-4 flex flex-col justify-between gap-3 transition-colors`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl ${staff.avatarBgClass} text-white font-heading font-bold text-sm flex items-center justify-center shrink-0`}
                        >
                          {getStaffShortDisplayName(staff, lang)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-heading font-bold text-base text-slate-900">
                              {getStaffDisplayName(staff, lang)}
                            </h3>
                            {!isEn && (
                              <span className="text-xs text-slate-500">
                                {staff.engName}
                              </span>
                            )}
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

                    {evalRes.state === 'CHECKED_IN_ON_TIME' &&
                      evalRes.checkInRecord && (
                        <div className="flex items-center justify-between gap-2 bg-emerald-100/70 border border-emerald-200 text-emerald-950 px-3.5 py-2.5 rounded-xl">
                          <div className="flex items-center gap-2.5">
                            <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                            <span className="text-xs font-heading font-bold">
                              {isEn ? 'Checked in on time ' : 'เข้างานปกติ '}
                              <span className="font-mono-num">
                                {formatTimeUnit(
                                  evalRes.checkInRecord.checkin_time,
                                  lang
                                )}
                              </span>
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-heading font-semibold text-emerald-800 shrink-0">
                            <Lock className="w-3 h-3" />{' '}
                            {isEn ? 'Locked' : 'ล็อกแล้ว'}
                          </span>
                        </div>
                      )}

                    {evalRes.state === 'CHECKED_IN_LATE' &&
                      evalRes.checkInRecord && (
                        <div className="flex items-center justify-between gap-2 bg-amber-100/70 border border-amber-300 text-amber-950 px-3.5 py-2.5 rounded-xl">
                          <div className="flex items-center gap-2.5">
                            <ClockAlert className="w-4 h-4 text-amber-700 shrink-0" />
                            <span className="text-xs font-heading font-bold">
                              {isEn ? 'Checked in late ' : 'เข้างานสาย '}
                              <span className="font-mono-num">
                                {formatTimeUnit(
                                  evalRes.checkInRecord.checkin_time,
                                  lang
                                )}
                              </span>
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-heading font-semibold text-amber-900 shrink-0">
                            <Lock className="w-3 h-3" />{' '}
                            {isEn ? 'Locked' : 'ล็อกแล้ว'}
                          </span>
                        </div>
                      )}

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

                    {isViewingToday && evalRes.state === 'WAITING_CHECKIN' && (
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
                    )}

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
                            selectedDate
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

      {/* Future Schedule & Holiday Annotations */}
      {upcomingOrActiveEvents.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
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
