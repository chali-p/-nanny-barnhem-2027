import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import {
  EN_DAYS,
  EN_MONTHS,
  EN_SHORT_DAYS,
  SCHEDULE_EVENT_CATEGORIES,
  THAI_DAYS,
  THAI_MONTHS,
  THAI_SHORT_DAYS,
  getLeaveTypeText,
} from '../constants';
import type { AppDataState, AppLanguage, StaffId } from '../types';
import {
  buildAttendanceAndLeaveRows,
  enumerateDateRange,
  extractDateStrFromTimestamp,
  formatThaiDate,
  formatThaiDateRange,
  getActiveStaffList,
  getDayNameByLang,
  getDayOfWeek,
  getDaysBetween,
  getStaffDisplayName,
  getStaffLeaveStatCount,
  getStaffQuotaSummary,
  getStaffShiftForDate,
  getStaffShortDisplayName,
} from './dateUtils';

interface CalendarExportParams {
  year: number;
  month: number; // 0-indexed (0=Jan..11=Dec)
  effectiveDate: string;
  data: AppDataState;
  lang?: AppLanguage;
  filterScope?: 'MONTH' | 'ALL';
  filterStaffId?: 'ALL' | StaffId;
  filterRecordType?: 'ALL' | 'ATTENDANCE' | 'LEAVE';
}

interface DayLeaveEntry {
  staffName: string;
  line1: string;
  line2: string | null;
  kind: 'APPROVED_ADVANCE' | 'PENDING_ADVANCE' | 'MANUAL_LOG';
}

interface BuiltCalendarCell {
  dateStr: string;
  dayNum: number;
  dayOfWeek: number;
  isToday: boolean;
  offLabel: string | null;
  eventTitle: string | null;
  eventColor: string;
  checkedInCount: number;
  entries: DayLeaveEntry[];
  hasApprovedAdvance: boolean;
}

function toDateStr(year: number, monthZeroIdx: number, day: number): string {
  const y = String(year);
  const m = String(monthZeroIdx + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildMonthGrid(
  year: number,
  month: number,
  effectiveDate: string,
  data: AppDataState,
  lang: AppLanguage = 'th'
): Array<BuiltCalendarCell | null> {
  const activeStaff = getActiveStaffList(data);
  const firstDayOfMonth = new Date(year, month, 1);
  const startWeekday = firstDayOfMonth.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const sortedEvents = [...(data.scheduleEvents || [])].sort((a, b) =>
    a.start_date.localeCompare(b.start_date)
  );

  const cells: Array<BuiltCalendarCell | null> = [];
  for (let i = 0; i < startWeekday; i++) {
    cells.push(null);
  }

  for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
    const dateStr = toDateStr(year, month, dayNum);
    const dayOfWeek = getDayOfWeek(dateStr);
    const offStaff = activeStaff.filter((s) => s.offDayIndex === dayOfWeek);
    const primaryEvent = sortedEvents.find(
      (ev) => ev.start_date <= dateStr && dateStr <= ev.end_date
    );

    let eventColor = '#b45309';
    if (primaryEvent) {
      if (primaryEvent.category === 'SCHOOL_OPEN') eventColor = '#0369a1';
      else if (primaryEvent.category === 'FAMILY_TRIP') eventColor = '#0f766e';
      else if (primaryEvent.category === 'SPECIAL_NOTE') eventColor = '#be123c';
    }

    const checkedInCount = activeStaff.filter((s) =>
      Boolean(data.checkIns[`${dateStr}_${s.id}`])
    ).length;

    const leaveLogsOnDay = data.adminLogs.filter(
      (l) => l.work_date === dateStr
    );
    const entries: DayLeaveEntry[] = [];

    leaveLogsOnDay.forEach((l) => {
      const st = activeStaff.find((s) => s.id === l.staff_id);
      const staffName = st ? getStaffDisplayName(st, lang) : l.staff_id;
      const matchingReq = (data.leaveRequests || []).find(
        (r) =>
          r.staff_id === l.staff_id &&
          r.status === 'APPROVED' &&
          r.start_date <= dateStr &&
          dateStr <= r.end_date
      );
      const isAdvanceApproved =
        Boolean(matchingReq) || Boolean(l.note?.includes('ล่วงหน้า'));

      if (isAdvanceApproved) {
        const submittedDate = matchingReq
          ? extractDateStrFromTimestamp(matchingReq.created_at) || effectiveDate
          : '';
        const noticeDays = matchingReq
          ? getDaysBetween(submittedDate, matchingReq.start_date)
          : null;
        entries.push({
          staffName,
          line1: lang === 'en' ? `${staffName} Leave` : `${staffName} ลา`,
          line2:
            noticeDays !== null
              ? lang === 'en'
                ? `${noticeDays}d notice`
                : `แจ้งล่วงหน้า ${noticeDays} วัน`
              : null,
          kind: 'APPROVED_ADVANCE',
        });
      } else {
        const lTypeText = getLeaveTypeText(l.leave_type, lang);
        entries.push({
          staffName,
          line1: `${staffName} ${lTypeText.shortLabel}`,
          line2: null,
          kind: 'MANUAL_LOG',
        });
      }
    });

    (data.leaveRequests || []).forEach((r) => {
      if (
        r.status !== 'PENDING' ||
        !(r.start_date <= dateStr && dateStr <= r.end_date)
      ) {
        return;
      }
      const st = activeStaff.find((s) => s.id === r.staff_id);
      if (st && getStaffShiftForDate(st, dateStr, data).code === 'OFF') return;
      const staffName = st ? getStaffDisplayName(st, lang) : r.staff_id;
      const submittedDate =
        extractDateStrFromTimestamp(r.created_at) || effectiveDate;
      const noticeDays = getDaysBetween(submittedDate, r.start_date);
      entries.push({
        staffName,
        line1:
          lang === 'en'
            ? `${staffName} Leave (Pending)`
            : `${staffName} ลา (รออนุมัติ)`,
        line2:
          lang === 'en'
            ? `${noticeDays}d notice`
            : `แจ้งล่วงหน้า ${noticeDays} วัน`,
        kind: 'PENDING_ADVANCE',
      });
    });

    cells.push({
      dateStr,
      dayNum,
      dayOfWeek,
      isToday: dateStr === effectiveDate,
      offLabel:
        offStaff.length > 0
          ? `Off ${offStaff
              .map((s) => getStaffShortDisplayName(s, lang))
              .join('/')}`
          : null,
      eventTitle: primaryEvent ? primaryEvent.title : null,
      eventColor,
      checkedInCount,
      entries,
      hasApprovedAdvance: entries.some((e) => e.kind === 'APPROVED_ADVANCE'),
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  return cells;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

export async function exportCalendarToLandscapePDF({
  year,
  month,
  effectiveDate,
  data,
  lang = 'th',
}: CalendarExportParams): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const activeStaff = getActiveStaffList(data);
  const width = 2480;
  const height = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Cannot initialize canvas context for PDF export');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const marginX = 64;
  const contentWidth = width - marginX * 2;
  const monthLabel = lang === 'en' ? EN_MONTHS[month] : THAI_MONTHS[month];
  const displayYear = lang === 'en' ? year : year + 543;

  // Header Badge
  drawRoundedRect(ctx, marginX, 46, 72, 72, 18);
  ctx.fillStyle = '#fff1f5';
  ctx.fill();
  ctx.strokeStyle = '#fecdd9';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#e11d55';
  ctx.font = "700 30px 'Prompt', sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(month + 1).padStart(2, '0'), marginX + 36, 82);

  // Header Title & Subtitle
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#0f172a';
  ctx.font = "700 44px 'Prompt', sans-serif";
  ctx.fillText(
    lang === 'en'
      ? `Nanny Work & Leave Calendar — ${monthLabel} ${displayYear}`
      : `ปฏิทินการทำงาน & วันลาพี่เลี้ยง — ${monthLabel} ${displayYear}`,
    marginX + 94,
    82
  );

  ctx.fillStyle = '#64748b';
  ctx.font = "500 22px 'Sarabun', sans-serif";
  ctx.fillText(
    lang === 'en'
      ? `Barnhem Nanny 2027 · 30-day/yr Quota · Updated ${formatThaiDate(effectiveDate, 'en')}`
      : `Barnhem Nanny 2027 · โควตาวันหยุด 30 วัน/ปี · ข้อมูล ณ ${formatThaiDate(effectiveDate, 'th')}`,
    marginX + 94,
    116
  );

  const legendItems =
    lang === 'en'
      ? [
          { label: 'Approved Leave', fill: '#ffffff', stroke: '#cbd5e1', text: '#047857' },
          { label: 'Pending', fill: '#ffffff', stroke: '#cbd5e1', text: '#b45309' },
          { label: 'Today', fill: '#ecfdf5', stroke: '#34d399', text: '#047857' },
        ]
      : [
          { label: 'ลาล่วงหน้า (อนุมัติแล้ว)', fill: '#ffffff', stroke: '#cbd5e1', text: '#047857' },
          { label: 'รออนุมัติ', fill: '#ffffff', stroke: '#cbd5e1', text: '#b45309' },
          { label: 'วันปัจจุบัน', fill: '#ecfdf5', stroke: '#34d399', text: '#047857' },
        ];
  let legendX = width - marginX;
  ctx.font = "600 20px 'Sarabun', sans-serif";
  for (let i = legendItems.length - 1; i >= 0; i--) {
    const item = legendItems[i];
    const textW = ctx.measureText(item.label).width;
    const itemW = textW + 30;
    legendX -= itemW;
    drawRoundedRect(ctx, legendX, 66, 20, 20, 5);
    ctx.fillStyle = item.fill;
    ctx.fill();
    ctx.strokeStyle = item.stroke;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = item.text;
    ctx.fillText(item.label, legendX + 28, 83);
    legendX -= 28;
  }

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(marginX, 142);
  ctx.lineTo(width - marginX, 142);
  ctx.stroke();

  const cells = buildMonthGrid(year, month, effectiveDate, data, lang);
  const numRows = cells.length / 7;
  const colGap = 14;
  const rowGap = 14;
  const cellW = (contentWidth - colGap * 6) / 7;

  const headerY = 186;
  ctx.textAlign = 'center';
  ctx.font = "700 24px 'Prompt', sans-serif";
  const shortDays = lang === 'en' ? EN_SHORT_DAYS : THAI_SHORT_DAYS;
  shortDays.forEach((dayName, idx) => {
    const cx = marginX + idx * (cellW + colGap) + cellW / 2;
    ctx.fillStyle = idx === 0 ? '#e11d55' : '#475569';
    ctx.fillText(dayName, cx, headerY);
  });

  const gridTop = 206;
  const gridBottom = 1588;
  const cellH = (gridBottom - gridTop - rowGap * (numRows - 1)) / numRows;

  cells.forEach((cell, index) => {
    const col = index % 7;
    const row = Math.floor(index / 7);
    const x = marginX + col * (cellW + colGap);
    const y = gridTop + row * (cellH + rowGap);

    if (!cell) {
      drawRoundedRect(ctx, x, y, cellW, cellH, 16);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      return;
    }

    drawRoundedRect(ctx, x, y, cellW, cellH, 16);
    if (cell.isToday) {
      ctx.fillStyle = '#f0fdf4';
      ctx.fill();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    const padX = 16;
    const innerW = cellW - padX * 2;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = "700 28px 'JetBrains Mono', 'Prompt', sans-serif";
    ctx.fillStyle = cell.isToday
      ? '#047857'
      : cell.dayOfWeek === 0
      ? '#e11d48'
      : '#0f172a';
    ctx.fillText(String(cell.dayNum), x + padX, y + 38);

    const rightTags: string[] = [];
    if (cell.isToday) rightTags.push(lang === 'en' ? 'Today' : 'วันนี้');
    if (cell.offLabel) rightTags.push(cell.offLabel);
    if (rightTags.length > 0) {
      ctx.textAlign = 'right';
      ctx.font = "600 18px 'Sarabun', sans-serif";
      ctx.fillStyle = cell.isToday ? '#047857' : '#94a3b8';
      ctx.fillText(
        fitText(ctx, rightTags.join(' · '), innerW - 44),
        x + cellW - padX,
        y + 35
      );
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 8, y + 48, cellW - 16, cellH - 56);
    ctx.clip();

    ctx.textAlign = 'left';
    let curY = y + 72;

    if (cell.eventTitle) {
      ctx.font = "700 19px 'Prompt', sans-serif";
      ctx.fillStyle = cell.eventColor;
      ctx.fillText(fitText(ctx, cell.eventTitle, innerW), x + padX, curY);
      curY += 26;
    }

    if (cell.checkedInCount > 0) {
      ctx.font = "700 19px 'Sarabun', sans-serif";
      ctx.fillStyle = '#047857';
      ctx.fillText(
        lang === 'en'
          ? `✓ ${cell.checkedInCount} checked in`
          : `✓ ลงเวลา ${cell.checkedInCount} คน`,
        x + padX,
        curY
      );
      curY += 25;
    }

    cell.entries.forEach((entry) => {
      if (curY > y + cellH - 12) return;
      const color =
        entry.kind === 'APPROVED_ADVANCE'
          ? '#047857'
          : entry.kind === 'PENDING_ADVANCE'
          ? '#b45309'
          : '#1d4ed8';

      ctx.fillStyle = color;
      ctx.font = "700 20px 'Prompt', sans-serif";
      ctx.fillText(fitText(ctx, entry.line1, innerW), x + padX, curY);
      curY += 24;

      if (entry.line2 && curY <= y + cellH - 8) {
        ctx.font = "600 18px 'Sarabun', sans-serif";
        ctx.fillText(fitText(ctx, entry.line2, innerW), x + padX, curY);
        curY += 25;
      }
    });

    ctx.restore();
  });

  const footerY = 1614;
  drawRoundedRect(ctx, marginX, footerY, contentWidth, 92, 16);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.stroke();

  const quotaSummaries = activeStaff
    .map((staff) => {
      const { baseQuota, usedDays, remainingQuota } = getStaffQuotaSummary(
        data,
        staff,
        year
      );
      const name = getStaffDisplayName(staff, lang);
      return lang === 'en'
        ? `${name}: ${remainingQuota}/${baseQuota} left (${usedDays} used)`
        : `${name}: คงเหลือ ${remainingQuota}/${baseQuota} วัน (ใช้แล้ว ${usedDays})`;
    })
    .join('    |    ');

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = "700 22px 'Prompt', sans-serif";
  ctx.fillText(
    fitText(
      ctx,
      lang === 'en'
        ? `Quota Summary ${year}:   ${quotaSummaries}`
        : `สรุปวันหยุดคงเหลือ ปี ${year} (โควตา 30 วัน/ปี):   ${quotaSummaries}`,
      contentWidth - 48
    ),
    marginX + 24,
    footerY + 40
  );

  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthLeaveNotes = (data.leaveRequests || [])
    .filter(
      (r) =>
        r.status !== 'REJECTED' &&
        (r.start_date.startsWith(monthPrefix) ||
          r.end_date.startsWith(monthPrefix))
    )
    .map((r) => {
      const st = activeStaff.find((s) => s.id === r.staff_id);
      const name = st ? getStaffDisplayName(st, lang) : r.staff_id;
      const submitted =
        extractDateStrFromTimestamp(r.created_at) || effectiveDate;
      const notice = getDaysBetween(submitted, r.start_date);
      const statusTxt =
        lang === 'en'
          ? r.status === 'APPROVED'
            ? 'Approved'
            : 'Pending'
          : r.status === 'APPROVED'
          ? 'อนุมัติแล้ว'
          : 'รออนุมัติ';
      return lang === 'en'
        ? `${name} (${formatThaiDateRange(r.start_date, r.end_date, 'en')} · ${notice}d notice · ${statusTxt})`
        : `${name} (${formatThaiDateRange(r.start_date, r.end_date, 'th')} · แจ้งล่วงหน้า ${notice} วัน · ${statusTxt})`;
    });

  ctx.fillStyle = '#475569';
  ctx.font = "500 20px 'Sarabun', sans-serif";
  const footerLine2 =
    monthLeaveNotes.length > 0
      ? lang === 'en'
        ? `Leave requests this month: ${monthLeaveNotes.join('  ·  ')}`
        : `รายการแจ้งลาเดือนนี้: ${monthLeaveNotes.join('  ·  ')}`
      : lang === 'en'
      ? 'Note: Weekly off days do not deduct from the 30-day annual leave quota.'
      : 'หมายเหตุ: วันหยุดประจำสัปดาห์ (Off) ไม่หักโควตาวันหยุด 30 วัน/ปี';
  ctx.fillText(
    fitText(ctx, footerLine2, contentWidth - 48),
    marginX + 24,
    footerY + 72
  );

  const imgData = canvas.toDataURL('image/png');
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });
  doc.addImage(imgData, 'PNG', 0, 0, 297, 210, undefined, 'FAST');
  doc.save(
    lang === 'en'
      ? `Nanny_Calendar_${monthLabel}_${displayYear}_Landscape.pdf`
      : `ปฏิทินพี่เลี้ยง_${monthLabel}_${displayYear}_แนวนอน.pdf`
  );
}

export function exportCalendarToExcel({
  year,
  month,
  effectiveDate,
  data,
  lang = 'th',
  filterScope = 'ALL',
  filterStaffId = 'ALL',
  filterRecordType = 'ALL',
}: CalendarExportParams): void {
  const activeStaff = getActiveStaffList(data);
  const monthLabel = lang === 'en' ? EN_MONTHS[month] : THAI_MONTHS[month];
  const displayYear = lang === 'en' ? year : year + 543;
  const cells = buildMonthGrid(year, month, effectiveDate, data, lang);
  const numRows = cells.length / 7;

  const wb = XLSX.utils.book_new();

  // Sheet 1: Monthly Calendar Grid
  const calendarRows: string[][] = [
    [
      lang === 'en'
        ? `Nanny Work & Leave Calendar — ${monthLabel} ${displayYear}`
        : `ปฏิทินการทำงาน & วันลาพี่เลี้ยง — ${monthLabel} ${displayYear}`,
      '',
      '',
      '',
      '',
      '',
      '',
    ],
    [
      lang === 'en'
        ? `Exported on ${formatThaiDate(effectiveDate, 'en')}`
        : `ส่งออกข้อมูล ณ ${formatThaiDate(effectiveDate, 'th')}`,
      '',
      '',
      '',
      '',
      '',
      '',
    ],
    lang === 'en'
      ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
      : ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'],
  ];

  for (let r = 0; r < numRows; r++) {
    const weekRow: string[] = [];
    for (let c = 0; c < 7; c++) {
      const cell = cells[r * 7 + c];
      if (!cell) {
        weekRow.push('');
        continue;
      }
      const todayTag = cell.isToday ? (lang === 'en' ? ' (Today)' : ' (วันนี้)') : '';
      const lines: string[] = [
        `${cell.dayNum}${todayTag}${cell.offLabel ? ` [${cell.offLabel}]` : ''}`,
      ];
      if (cell.eventTitle) lines.push(cell.eventTitle);
      if (cell.checkedInCount > 0) {
        lines.push(
          lang === 'en'
            ? `✓ ${cell.checkedInCount} checked in`
            : `✓ ลงเวลา ${cell.checkedInCount} คน`
        );
      }
      cell.entries.forEach((entry) => {
        lines.push(entry.line1);
        if (entry.line2) lines.push(entry.line2);
      });
      weekRow.push(lines.join('\n'));
    }
    calendarRows.push(weekRow);
  }

  const wsCalendar = XLSX.utils.aoa_to_sheet(calendarRows);
  wsCalendar['!cols'] = Array.from({ length: 7 }, () => ({ wch: 24 }));
  wsCalendar['!rows'] = calendarRows.map((_, idx) =>
    idx < 3 ? { hpt: 24 } : { hpt: 78 }
  );
  wsCalendar['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } },
  ];
  XLSX.utils.book_append_sheet(
    wb,
    wsCalendar,
    lang === 'en' ? `Calendar ${monthLabel}` : `ปฏิทิน ${monthLabel}`
  );

  // Sheet 2: Tabular Check-In & Check-Out Time Log
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const logRowsData = buildAttendanceAndLeaveRows(data, effectiveDate, lang, {
    monthPrefix: filterScope === 'MONTH' ? monthPrefix : undefined,
    staffId: filterStaffId,
    recordType: filterRecordType === 'LEAVE' ? 'LEAVE' : 'ATTENDANCE',
    sortOrder: 'ASC',
  });

  const logSheetRows: Array<Array<string | number>> = [
    [
      lang === 'en'
        ? `Daily Check-In & Check-Out Time Log (${
            filterScope === 'MONTH' ? `${monthLabel} ${displayYear}` : 'All Records'
          })`
        : `บันทึกเวลาเข้า-ออกงาน (${
            filterScope === 'MONTH' ? `${monthLabel} ${displayYear}` : 'ทั้งหมด'
          })`,
    ],
    lang === 'en'
      ? [
          'Date',
          'Day',
          'Staff Name',
          'Position',
          'Shift',
          'Check-In Time',
          'Check-In Status',
          'Check-Out Time',
          'Check-Out Type',
          'Note',
        ]
      : [
          'วันที่',
          'วัน',
          'ชื่อพี่เลี้ยง',
          'ตำแหน่ง',
          'กะงาน',
          'เวลาเข้างาน',
          'สถานะเข้างาน',
          'เวลาออกงาน',
          'ประเภทออกงาน',
          'หมายเหตุ',
        ],
  ];

  if (logRowsData.length === 0) {
    logSheetRows.push([
      lang === 'en'
        ? 'No check-in/out records found for this filter.'
        : 'ยังไม่มีข้อมูลบันทึกเวลาเข้า-ออกงานในช่วงที่เลือก',
    ]);
  } else {
    logRowsData.forEach((row) => {
      const checkInStatusLabel =
        lang === 'en'
          ? `${row.checkinStatus === 'LATE' ? 'Late' : 'On Time'}${
              row.earlyCheckinApproved ? ' (Emergency Early In)' : ''
            }`
          : `${row.checkinStatus === 'LATE' ? 'สาย' : 'เข้าปกติ'}${
              row.earlyCheckinApproved ? ' (เข้าก่อนเวลาฉุกเฉิน)' : ''
            }`;

      const checkOutTypeLabel = row.checkoutTime
        ? row.checkoutType === 'EARLY_APPROVED'
          ? lang === 'en'
            ? 'Early (Approved)'
            : 'ออกก่อนเวลา (อนุมัติ)'
          : lang === 'en'
          ? 'Regular'
          : 'ออกงานปกติ'
        : lang === 'en'
        ? 'Pending check-out'
        : 'ยังไม่ลงเวลาออก';

      logSheetRows.push([
        row.dateStr,
        lang === 'en' ? EN_DAYS[row.dayIdx] : THAI_DAYS[row.dayIdx],
        row.staffName,
        row.staffPosition || '-',
        row.shiftLabel,
        row.checkinTime || '-',
        checkInStatusLabel,
        row.checkoutTime || '-',
        checkOutTypeLabel,
        row.note || '-',
      ]);
    });
  }

  const wsLogs = XLSX.utils.aoa_to_sheet(logSheetRows);
  wsLogs['!cols'] = [
    { wch: 13 },
    { wch: 12 },
    { wch: 16 },
    { wch: 16 },
    { wch: 22 },
    { wch: 14 },
    { wch: 24 },
    { wch: 14 },
    { wch: 22 },
    { wch: 30 },
  ];
  wsLogs['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 9 } }];
  XLSX.utils.book_append_sheet(
    wb,
    wsLogs,
    lang === 'en' ? 'Check-In & Out Log' : 'บันทึกเวลาเข้า-ออกงาน'
  );

  // Sheet 2: Day-by-Day Detail for the Month
  const dailyRows: Array<Array<string | number>> = [
    lang === 'en'
      ? [
          'Date',
          'Day',
          'Weekly Off',
          'Special Events',
          'Checked-in Count',
          'Check-in Details',
          'Leave & Advance Notice',
        ]
      : [
          'วันที่',
          'วัน',
          'ผู้หยุดประจำวัน (Off)',
          'กำหนดการพิเศษ',
          'จำนวนลงเวลา (คน)',
          'รายละเอียดลงเวลา',
          'รายการลา & แจ้งล่วงหน้า',
        ],
  ];

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const sortedEvents = [...(data.scheduleEvents || [])].sort((a, b) =>
    a.start_date.localeCompare(b.start_date)
  );

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = toDateStr(year, month, d);
    const dayIdx = getDayOfWeek(dateStr);
    const offStaff = activeStaff.filter((s) => s.offDayIndex === dayIdx);
    const dayEvents = sortedEvents
      .filter((ev) => ev.start_date <= dateStr && dateStr <= ev.end_date)
      .map((ev) => {
        const catObj = SCHEDULE_EVENT_CATEGORIES[ev.category];
        const cat =
          lang === 'en'
            ? catObj?.labelEn || ev.category
            : catObj?.label || ev.category;
        return `${cat}: ${ev.title}`;
      })
      .join(' | ');

    const checkInsOnDay = activeStaff
      .map((s) => {
        const rec = data.checkIns[`${dateStr}_${s.id}`];
        if (!rec) return null;
        const name = getStaffDisplayName(s, lang);
        const earlyInStr = rec.early_checkin_approved
          ? lang === 'en'
            ? ' · Early In'
            : ' · เข้าก่อนเวลาฉุกเฉิน'
          : '';
        const noteStr = rec.checkout_note ? ` [${rec.checkout_note}]` : '';
        const outStr = rec.checkout_time
          ? lang === 'en'
            ? ` → Out ${rec.checkout_time}${
                rec.checkout_type === 'EARLY_APPROVED' ? ' (Early)' : ''
              }${noteStr}`
            : ` → ออก ${rec.checkout_time} น.${
                rec.checkout_type === 'EARLY_APPROVED' ? ' (ก่อนเวลา)' : ''
              }${noteStr}`
          : '';
        return lang === 'en'
          ? `${name} (In ${rec.checkin_time} ${rec.status === 'LATE' ? 'Late' : 'On time'}${earlyInStr}${outStr})`
          : `${name} (เข้า ${rec.checkin_time} น. ${rec.status === 'LATE' ? 'สาย' : 'ปกติ'}${earlyInStr}${outStr})`;
      })
      .filter((v): v is string => Boolean(v));

    const cell = cells.find((c) => c?.dateStr === dateStr);
    const leaveSummary = cell
      ? cell.entries
          .map((e) => (e.line2 ? `${e.line1} (${e.line2})` : e.line1))
          .join(' | ')
      : '';

    dailyRows.push([
      dateStr,
      lang === 'en' ? EN_DAYS[dayIdx] : THAI_DAYS[dayIdx],
      offStaff.length > 0
        ? offStaff.map((s) => `${getStaffDisplayName(s, lang)} (Off)`).join(', ')
        : '-',
      dayEvents || '-',
      checkInsOnDay.length,
      checkInsOnDay.join(', ') || '-',
      leaveSummary || '-',
    ]);
  }

  const wsDaily = XLSX.utils.aoa_to_sheet(dailyRows);
  wsDaily['!cols'] = [
    { wch: 13 },
    { wch: 12 },
    { wch: 18 },
    { wch: 26 },
    { wch: 18 },
    { wch: 36 },
    { wch: 38 },
  ];
  XLSX.utils.book_append_sheet(
    wb,
    wsDaily,
    lang === 'en' ? 'Daily Details' : 'รายละเอียดรายวัน'
  );

  // Sheet 3: Quota Summary & Leave Requests
  const summaryRows: Array<Array<string | number>> = [
    [
      lang === 'en'
        ? `Annual Leave Quota Summary ${year} (30 days/year)`
        : `สรุปโควตาวันหยุดคงเหลือ ปี ${year} (โควตารวม 30 วัน/ปี)`,
    ],
    lang === 'en'
      ? [
          'Staff Name',
          'Weekly Off',
          'Base Quota',
          'Used (Days)',
          'Remaining (Days)',
          'Personal Leave',
          'Sick (Cert)',
          'Sick (No Cert)',
          'Absent',
        ]
      : [
          'ชื่อพี่เลี้ยง',
          'วันหยุดประจำสัปดาห์',
          'โควตาตั้งต้น',
          'ใช้ไปแล้ว (วัน)',
          'คงเหลือ (วัน)',
          'ลากิจ',
          'ลาป่วย (มีใบฯ)',
          'ลาป่วย (ไม่มีใบฯ)',
          'ขาดงาน',
        ],
  ];

  activeStaff.forEach((staff) => {
    const { baseQuota, usedDays, remainingQuota } = getStaffQuotaSummary(
      data,
      staff,
      year
    );
    summaryRows.push([
      getStaffDisplayName(staff, lang),
      getDayNameByLang(staff.offDayIndex, lang),
      baseQuota,
      usedDays,
      remainingQuota,
      getStaffLeaveStatCount(data, staff.id, 'PERSONAL', year),
      getStaffLeaveStatCount(data, staff.id, 'SICK_CERT', year),
      getStaffLeaveStatCount(data, staff.id, 'SICK_NO_CERT', year),
      getStaffLeaveStatCount(data, staff.id, 'ABSENT', year),
    ]);
  });

  const requests = [...(data.leaveRequests || [])].sort((a, b) =>
    a.start_date.localeCompare(b.start_date)
  );
  if (requests.length > 0) {
    summaryRows.push([]);
    summaryRows.push([
      lang === 'en' ? 'All Advance Leave Requests' : 'รายการแจ้งลาล่วงหน้าทั้งหมด',
    ]);
    summaryRows.push(
      lang === 'en'
        ? [
            'Staff Name',
            'Leave Type',
            'Submitted Date',
            'Requested Dates',
            'Notice (Days)',
            'Working Days',
            'Status',
            'Reason / Note',
          ]
        : [
            'ชื่อพี่เลี้ยง',
            'ประเภทการลา',
            'วันที่แจ้งลา',
            'วันที่ขอลา',
            'แจ้งล่วงหน้า (วัน)',
            'จำนวนวันทำงานที่ลา (วัน)',
            'สถานะ',
            'เหตุผล / หมายเหตุ',
          ]
    );
    requests.forEach((req) => {
      const staff = activeStaff.find((s) => s.id === req.staff_id);
      const lTypeText = getLeaveTypeText(req.leave_type, lang);
      const submittedDate =
        extractDateStrFromTimestamp(req.created_at) || effectiveDate;
      const noticeDays = getDaysBetween(submittedDate, req.start_date);
      const workingDays = staff
        ? enumerateDateRange(req.start_date, req.end_date).filter(
            (d) => getStaffShiftForDate(staff, d, data).code !== 'OFF'
          ).length
        : enumerateDateRange(req.start_date, req.end_date).length;
      const statusLabel =
        lang === 'en'
          ? req.status === 'APPROVED'
            ? 'Approved'
            : req.status === 'PENDING'
            ? 'Pending'
            : 'Rejected'
          : req.status === 'APPROVED'
          ? 'อนุมัติแล้ว'
          : req.status === 'PENDING'
          ? 'รออนุมัติ'
          : 'ไม่อนุมัติ';
      summaryRows.push([
        staff ? getStaffDisplayName(staff, lang) : req.staff_id,
        lTypeText.shortLabel,
        submittedDate,
        formatThaiDateRange(req.start_date, req.end_date, lang),
        noticeDays,
        workingDays,
        statusLabel,
        req.note || '-',
      ]);
    });
  }

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [
    { wch: 16 },
    { wch: 20 },
    { wch: 16 },
    { wch: 24 },
    { wch: 18 },
    { wch: 22 },
    { wch: 16 },
    { wch: 26 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(
    wb,
    wsSummary,
    lang === 'en' ? 'Quota & Leave' : 'สรุปโควตา & แจ้งลา'
  );

  XLSX.writeFile(
    wb,
    lang === 'en'
      ? `Nanny_Calendar_${monthLabel}_${displayYear}.xlsx`
      : `ปฏิทินพี่เลี้ยง_${monthLabel}_${displayYear}.xlsx`
  );
}
