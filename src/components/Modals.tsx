import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClockAlert,
  Coffee,
  Copy,
  Database,
  Lock,
  Minus,
  Moon,
  Plus,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  DAY_ORDER,
  EN_MONTHS,
  EN_SHORT_DAYS,
  LEAVE_TYPES,
  SCHEDULE_EVENT_CATEGORIES,
  SHIFTS,
  SUPABASE_SQL_SCRIPT,
  THAI_MONTHS,
  THAI_SHORT_DAYS,
  getLeaveTypeText,
  getShiftLabel,
} from '../constants';
import type {
  AppConfig,
  AppDataState,
  CheckInRecord,
  EditableLeaveCategory,
  LeaveRecord,
  LeaveRequest,
  LeaveTypeId,
  ScheduleEvent,
  ScheduleEventCategory,
  ShiftDefinition,
  StaffId,
  StaffMember,
} from '../types';
import {
  addOneMonthStr,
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
  getStaffDisplayName,
  getStaffEffectiveShift,
  getStaffPin,
  getStaffQuotaSummary,
  getStaffShiftForDate,
  getStaffShortDisplayName,
  isShiftLate,
} from '../utils/dateUtils';
import { useLanguage } from '../utils/i18n';

/* -------------------------------------------------------------------------- */
/* 1. Staff Personal PIN Check-In Modal (with Touch Numeric Keypad)           */
/* -------------------------------------------------------------------------- */
interface StaffPinModalProps {
  staff: StaffMember | null;
  shift: ShiftDefinition | null;
  replacedForStaff?: StaffMember | null;
  originalShift?: ShiftDefinition | null;
  currentTime: string;
  expectedPin: string;
  isTestModeUnlocked: boolean;
  onClose: () => void;
  onConfirmCheckIn: () => void;
}

export function StaffPinModal({
  staff,
  shift,
  replacedForStaff,
  originalShift,
  currentTime,
  expectedPin,
  isTestModeUnlocked,
  onClose,
  onConfirmCheckIn,
}: StaffPinModalProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    setPin('');
    setError(false);
  }, [staff?.id]);

  if (!staff || !shift) return null;

  const isLate = isShiftLate(shift.start, currentTime);
  const staffDisplayName = getStaffDisplayName(staff, lang);
  const staffBadge = getStaffShortDisplayName(staff, lang);

  const handleDigit = (digit: string) => {
    if (pin.length < 8) {
      setPin((prev) => prev + digit);
      setError(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (pin.trim() !== expectedPin) {
      setError(true);
      setPin('');
      return;
    }
    onConfirmCheckIn();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-sm w-full p-6 border border-slate-200 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-xl ${staff.avatarBgClass} text-white font-heading font-bold text-base flex items-center justify-center shrink-0`}
            >
              {staffBadge}
            </div>
            <div>
              <h3 className="font-heading font-bold text-lg text-slate-900">
                {isEn
                  ? `Check In: ${staffDisplayName}`
                  : `ยืนยันตัวตน: ${staffDisplayName}`}
              </h3>
              <p className="text-xs text-slate-500">
                {getShiftLabel(shift.code, lang)} ·{' '}
                {isEn ? 'Enter personal PIN' : 'กรอกรหัสผ่านส่วนตัว'}
              </p>
              {replacedForStaff && (
                <p className="text-[11px] font-heading font-semibold text-sky-700 mt-0.5">
                  {isEn
                    ? `Covering morning shift for ${getStaffDisplayName(
                        replacedForStaff,
                        lang
                      )}${
                        originalShift
                          ? ` (auto-shifted from ${originalShift.shortTime})`
                          : ' (auto)'
                      }`
                    : `เข้ากะเช้าแทน${replacedForStaff.name}${
                        originalShift
                          ? ` (เลื่อนจาก ${originalShift.shortTime} อัตโนมัติ)`
                          : ' (อัตโนมัติ)'
                      }`}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 mb-4 text-center">
          <p className="text-xs text-slate-500">
            {isEn ? 'Check-in time to record' : 'เวลาที่จะบันทึกเข้างาน'}{' '}
            {isTestModeUnlocked && (
              <span className="text-violet-700 font-bold">
                {isEn ? '[Test Time]' : '[เวลาทดสอบ]'}
              </span>
            )}
          </p>
          <p
            className={`font-mono-num font-bold text-lg mt-0.5 ${
              isLate ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {formatTimeUnit(currentTime, lang)} (
            {isEn
              ? isLate
                ? 'Late'
                : 'On Time'
              : isLate
              ? 'เข้างานสาย'
              : 'เข้างานปกติ'}
            )
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 text-center">
              {isEn
                ? 'Enter your 4-digit personal PIN'
                : 'กรอกรหัสผ่าน PIN ส่วนตัวของคุณ (4 หลัก)'}
            </label>
            <input
              type="password"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setError(false);
              }}
              maxLength={8}
              inputMode="numeric"
              placeholder="••••"
              autoFocus
              className="w-full text-center tracking-[0.5em] text-2xl font-mono-num font-bold bg-slate-50 border-2 border-slate-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:bg-white"
            />
            {error && (
              <p className="text-xs text-red-600 font-semibold mt-1.5 text-center">
                {isEn
                  ? 'Incorrect PIN. Please try again.'
                  : 'รหัส PIN ส่วนตัวไม่ถูกต้อง กรุณาลองใหม่'}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-mono-num font-bold text-lg text-slate-800 transition-colors"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setPin('');
                setError(false);
              }}
              className="py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 font-heading font-semibold text-xs text-rose-700 transition-colors"
            >
              {isEn ? 'Clear' : 'ล้าง'}
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-mono-num font-bold text-lg text-slate-800 transition-colors"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => {
                setPin((prev) => prev.slice(0, -1));
                setError(false);
              }}
              className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-heading font-semibold text-xs text-slate-700 transition-colors"
            >
              {isEn ? 'Del' : 'ลบ'}
            </button>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="w-1/3 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-heading font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
            >
              {isEn ? 'Cancel' : 'ยกเลิก'}
            </button>
            <button
              type="submit"
              className="w-2/3 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-heading font-bold text-sm transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Confirm & Lock' : 'ยืนยันและล็อกเวลา'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Admin PIN Login Modal                                                   */
/* -------------------------------------------------------------------------- */
interface AdminLoginModalProps {
  isOpen: boolean;
  expectedPin: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function AdminLoginModal({
  isOpen,
  expectedPin,
  onClose,
  onSuccess,
}: AdminLoginModalProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setError(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (pin.trim() === expectedPin) {
      onSuccess();
    } else {
      setError(true);
      setPin('');
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-sm w-full p-6 border border-slate-200 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-lg text-slate-900">
                {isEn ? 'Admin Login' : 'เข้าสู่โหมดแอดมิน'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'Authorized admin access for editing & test mode'
                  : 'เฉพาะแอดมินที่มีสิทธิ์แก้ไขและเปิดโหมดทดสอบ'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              {isEn
                ? 'Enter Admin PIN (default: 1234)'
                : 'กรอกรหัสผ่าน PIN แอดมิน (ค่าเริ่มต้น: 1234)'}
            </label>
            <input
              type="password"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setError(false);
              }}
              maxLength={8}
              inputMode="numeric"
              placeholder="••••"
              autoFocus
              className="w-full text-center tracking-[0.5em] text-2xl font-mono-num font-bold bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white"
            />
            {error && (
              <p className="text-xs text-red-600 font-semibold mt-1.5 text-center">
                {isEn
                  ? 'Incorrect PIN. Please try again.'
                  : 'รหัส PIN ไม่ถูกต้อง กรุณาลองใหม่'}
              </p>
            )}
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-heading font-bold text-sm transition-colors"
          >
            {isEn ? 'Unlock Admin Mode' : 'ปลดล็อกเข้าโหมดแอดมิน'}
          </button>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Admin Daily Edit Attendance / Leave Modal                               */
/* -------------------------------------------------------------------------- */
interface AdminEditModalProps {
  staff: StaffMember | null;
  dateStr: string | null;
  shift: ShiftDefinition | null;
  existingCheckIn?: CheckInRecord;
  existingLeave?: LeaveRecord;
  onClose: () => void;
  onSaveWorkTime: (timeVal: string, statusVal: 'ON_TIME' | 'LATE') => void;
  onSaveLeaveRecord: (leaveType: LeaveTypeId, note: string) => void;
  onDeleteDayRecord: () => void;
}

export function AdminEditModal({
  staff,
  dateStr,
  shift,
  existingCheckIn,
  existingLeave,
  onClose,
  onSaveWorkTime,
  onSaveLeaveRecord,
  onDeleteDayRecord,
}: AdminEditModalProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const [mode, setMode] = useState<'WORK' | 'LEAVE'>('LEAVE');
  const [timeVal, setTimeVal] = useState('09:00');
  const [statusVal, setStatusVal] = useState<'ON_TIME' | 'LATE'>('ON_TIME');
  const [leaveType, setLeaveType] = useState<LeaveTypeId>('ANNUAL');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!staff || !shift) return;
    setTimeVal(existingCheckIn?.checkin_time || shift.start || '09:00');
    setStatusVal(existingCheckIn?.status || 'ON_TIME');
    setLeaveType(existingLeave?.leave_type || 'ANNUAL');
    setNote(existingLeave?.note || '');
    if (existingLeave) {
      setMode('LEAVE');
    } else if (existingCheckIn) {
      setMode('WORK');
    } else {
      setMode('LEAVE');
    }
  }, [staff, dateStr, shift, existingCheckIn, existingLeave]);

  if (!staff || !dateStr || !shift) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-slate-200 shadow-xl my-8">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-heading font-bold text-lg text-slate-900">
              {isEn
                ? `Manage Entry: ${staff.engName || staff.name}`
                : `จัดการข้อมูล: ${staff.name} (${staff.engName})`}
            </h3>
            <p className="text-xs text-slate-500">
              {formatThaiDate(dateStr, lang)} ·{' '}
              {isEn ? 'Regular shift' : 'ตารางปกติ'}:{' '}
              {getShiftLabel(shift.code, lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('WORK')}
              className={`py-2 px-3 rounded-lg font-heading font-semibold text-xs sm:text-sm transition-colors ${
                mode === 'WORK'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isEn ? '1. Edit Check-in Time' : '1. บันทึก/แก้ไขเวลาเข้างาน'}
            </button>
            <button
              type="button"
              onClick={() => setMode('LEAVE')}
              className={`py-2 px-3 rounded-lg font-heading font-semibold text-xs sm:text-sm transition-colors ${
                mode === 'LEAVE'
                  ? 'bg-white text-rose-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isEn ? '2. Leave / Day Off Log' : '2. สรุปวันหยุด / วันลา'}
            </button>
          </div>

          {mode === 'WORK' ? (
            <div className="space-y-3 bg-emerald-50/40 border border-emerald-200 p-4 rounded-xl">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isEn
                    ? 'Check-in time (e.g. 05:30 or 15:00)'
                    : 'เวลาเข้างานที่ต้องการบันทึก (เช่น 05:30 หรือ 15:00)'}
                </label>
                <input
                  type="time"
                  value={timeVal}
                  onChange={(e) => setTimeVal(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 text-base font-mono-num font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isEn ? 'Attendance Status' : 'สถานะการเข้างาน'}
                </label>
                <select
                  value={statusVal}
                  onChange={(e) =>
                    setStatusVal(e.target.value as 'ON_TIME' | 'LATE')
                  }
                  className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="ON_TIME">
                    {isEn ? 'On Time' : 'มาทำงานปกติ (On Time)'}
                  </option>
                  <option value="LATE">
                    {isEn ? 'Late' : 'เข้างานสาย (Late)'}
                  </option>
                </select>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onDeleteDayRecord}
                  className="px-3.5 py-2 rounded-lg bg-white hover:bg-red-50 text-red-600 font-semibold text-xs border border-red-200 transition-colors inline-flex items-center gap-1.5"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>
                    {isEn ? 'Unlock / Clear Day' : 'ปลดล็อก / ล้างข้อมูลวันนี้'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onSaveWorkTime(timeVal || '09:00', statusVal)}
                  className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-heading font-bold text-sm transition-colors"
                >
                  {isEn ? 'Save Check-in' : 'บันทึกเวลาเข้างาน'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 bg-rose-50/40 border border-rose-200 p-4 rounded-xl">
              <label className="block text-xs font-bold text-slate-700">
                {isEn
                  ? 'Select leave type / note:'
                  : 'เลือกประเภทการหยุด / หมายเหตุประจำวัน:'}
              </label>
              {shift.code === 'OFF' && (
                <p className="text-xs text-rose-700 bg-white border border-rose-200 rounded-lg px-3 py-2">
                  {isEn
                    ? `This is their weekly off day (${getDayNameByLang(
                        staff.offDayIndex,
                        'en'
                      )}). The 25-day quota will not be deducted.`
                    : `วันนี้ตรงกับวันหยุดประจำสัปดาห์ (${getDayNameByLang(
                        staff.offDayIndex,
                        'th'
                      )}) ระบบจะไม่หักโควตา 25 วันหลัก`}
                </p>
              )}
              <div className="grid grid-cols-1 gap-2">
                {Object.values(LEAVE_TYPES).map((lt) => {
                  const isSelected = leaveType === lt.id;
                  const ltText = getLeaveTypeText(lt.id, lang);
                  return (
                    <button
                      key={lt.id}
                      type="button"
                      onClick={() => setLeaveType(lt.id)}
                      className={`text-left px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm transition-colors flex items-center justify-between ${lt.surfaceClass} ${lt.textClass} ${
                        isSelected
                          ? 'ring-2 ring-rose-500 font-bold'
                          : 'opacity-85 hover:opacity-100'
                      }`}
                    >
                      <span>{ltText.label}</span>
                      {isSelected && (
                        <CheckCircle2 className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isEn ? 'Admin Note' : 'หมายเหตุเพิ่มเติมจากแอดมิน'}
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    isEn
                      ? 'e.g. Medical certificate provided, shift covered...'
                      : 'เช่น มีใบรับรองแพทย์ส่งในไลน์แล้ว, พี่เอกอยู่เวรบ่ายแทน...'
                  }
                  className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onDeleteDayRecord}
                  className="px-3.5 py-2 rounded-lg bg-white hover:bg-red-50 text-red-600 font-semibold text-xs border border-red-200 transition-colors"
                >
                  {isEn ? 'Delete Leave Entry' : 'ลบรายการวันหยุดนี้'}
                </button>
                <button
                  type="button"
                  onClick={() => onSaveLeaveRecord(leaveType, note.trim())}
                  className="px-5 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-heading font-bold text-sm transition-colors"
                >
                  {isEn ? 'Save Leave Entry' : 'บันทึกสรุปวันหยุด'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Supabase Connection & Admin PIN Settings Modal                          */
/* -------------------------------------------------------------------------- */
interface SupabaseModalProps {
  isOpen: boolean;
  config: AppConfig;
  onClose: () => void;
  onSaveSupabase: (url: string, key: string) => void;
  onDisconnectSupabase: () => void;
  onUpdateAdminPin: (newPin: string) => void;
  onCopySql: () => void;
}

export function SupabaseModal({
  isOpen,
  config,
  onClose,
  onSaveSupabase,
  onDisconnectSupabase,
  onUpdateAdminPin,
  onCopySql,
}: SupabaseModalProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const [url, setUrl] = useState(config.supabaseUrl);
  const [key, setKey] = useState(config.supabaseKey);
  const [newPin, setNewPin] = useState('');

  useEffect(() => {
    if (isOpen) {
      setUrl(config.supabaseUrl);
      setKey(config.supabaseKey);
      setNewPin('');
    }
  }, [isOpen, config]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 border border-slate-200 shadow-xl my-8">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-lg text-slate-900">
                {isEn
                  ? 'Supabase Realtime Sync & Admin PIN'
                  : 'เชื่อมต่อฐานข้อมูลกลาง Supabase & ตั้งค่า PIN'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'Sync check-ins, staff, and policy changes across all phones in real time'
                  : 'เพื่อให้พี่เลี้ยงกดเข้างานจากมือถือแต่ละเครื่องแล้วข้อมูลซิงก์ถึงแอดมินทันทีแบบ Realtime'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <p className="font-heading font-bold text-slate-900">
              {isEn
                ? 'Step 1: Enter Supabase Project URL and Anon Public Key'
                : 'ขั้นตอนที่ 1: ใส่ค่า Project URL และ Anon Public Key จาก Supabase'}
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Supabase Project URL
              </label>
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://xxxxxxxxxxxx.supabase.co"
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Supabase Anon Public Key
              </label>
              <input
                type="text"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={onDisconnectSupabase}
                className="text-xs text-red-600 hover:underline font-semibold"
              >
                {isEn
                  ? 'Disconnect (Use Local Storage)'
                  : 'ตัดการเชื่อมต่อ (กลับไปใช้ Local Storage)'}
              </button>
              <button
                type="button"
                onClick={() => onSaveSupabase(url.trim(), key.trim())}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-heading font-bold text-xs transition-colors"
              >
                {isEn
                  ? 'Save & Connect Supabase'
                  : 'บันทึกและเชื่อมต่อ Supabase'}
              </button>
            </div>
          </div>

          <div className="bg-slate-900 text-slate-100 rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="font-heading font-semibold text-xs text-emerald-400">
                {isEn
                  ? 'Step 2: Copy SQL script & run in Supabase SQL Editor'
                  : 'ขั้นตอนที่ 2: คัดลอกโค้ด SQL ไปรันใน Supabase SQL Editor'}
              </span>
              <button
                type="button"
                onClick={onCopySql}
                className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs px-3 py-1.5 rounded-lg font-semibold transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{isEn ? 'Copy SQL' : 'คัดลอกโค้ด SQL'}</span>
              </button>
            </div>
            <pre className="text-[11px] font-mono-num text-slate-300 overflow-x-auto max-h-48 p-3 bg-slate-950 rounded-lg leading-relaxed">
              {SUPABASE_SQL_SCRIPT}
            </pre>
          </div>

          <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-heading font-bold text-slate-900 text-xs">
                {isEn ? 'Change Admin PIN' : 'เปลี่ยนรหัสผ่าน PIN แอดมิน'}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                {isEn ? 'Current PIN:' : 'รหัสปัจจุบัน:'}{' '}
                <span className="font-mono-num font-bold text-rose-700">
                  {config.adminPin}
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                maxLength={8}
                inputMode="numeric"
                placeholder={isEn ? 'New PIN' : 'รหัส PIN ใหม่'}
                className="w-32 bg-white border border-rose-300 rounded-lg px-3 py-1.5 text-xs font-mono-num font-bold focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
              <button
                type="button"
                onClick={() => {
                  onUpdateAdminPin(newPin.trim());
                  setNewPin('');
                }}
                className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-heading font-semibold text-xs transition-colors whitespace-nowrap"
              >
                {isEn ? 'Update PIN' : 'เปลี่ยนรหัส'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Quota / Staff PIN / Confirm Dialog                                      */
/* -------------------------------------------------------------------------- */
interface PromptDialogProps {
  dialog:
    | { type: 'QUOTA'; staff: StaffMember; currentQuota: number }
    | { type: 'STAFF_PIN'; staff: StaffMember; currentPin: string }
    | {
        type: 'LEAVE_STAT';
        staff: StaffMember;
        category: EditableLeaveCategory;
        currentTotal: number;
        logCount: number;
      }
    | { type: 'DELETE_STAFF'; staff: StaffMember }
    | { type: 'RESET_TEST' }
    | null;
  onClose: () => void;
  onConfirmQuota: (staffId: StaffMember['id'], quota: number) => void;
  onConfirmStaffPin: (staffId: StaffMember['id'], pin: string) => void;
  onConfirmLeaveStat: (
    staffId: StaffMember['id'],
    category: EditableLeaveCategory,
    targetTotal: number
  ) => void;
  onConfirmDeleteStaff?: (staffId: StaffMember['id']) => void;
  onConfirmResetTest: () => void;
}

export function PromptDialog({
  dialog,
  onClose,
  onConfirmQuota,
  onConfirmStaffPin,
  onConfirmLeaveStat,
  onConfirmDeleteStaff,
  onConfirmResetTest,
}: PromptDialogProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const [value, setValue] = useState('');

  useEffect(() => {
    if (!dialog) return;
    if (dialog.type === 'QUOTA') setValue(String(dialog.currentQuota));
    else if (dialog.type === 'STAFF_PIN') setValue(dialog.currentPin);
    else if (dialog.type === 'LEAVE_STAT') setValue(String(dialog.currentTotal));
    else setValue('');
  }, [dialog]);

  if (!dialog) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (dialog.type === 'QUOTA') {
      const num = parseInt(value, 10);
      if (!Number.isNaN(num) && num >= 0) {
        onConfirmQuota(dialog.staff.id, num);
      }
    } else if (dialog.type === 'STAFF_PIN') {
      onConfirmStaffPin(dialog.staff.id, value.trim());
    } else if (dialog.type === 'LEAVE_STAT') {
      const num = parseInt(value, 10);
      if (!Number.isNaN(num) && num >= 0) {
        onConfirmLeaveStat(dialog.staff.id, dialog.category, num);
      }
    } else if (dialog.type === 'DELETE_STAFF') {
      onConfirmDeleteStaff?.(dialog.staff.id);
    } else {
      onConfirmResetTest();
    }
  };

  const leaveCategoryLabel =
    dialog.type === 'LEAVE_STAT'
      ? getLeaveTypeText(dialog.category, lang).shortLabel
      : '';

  const staffName =
    dialog.type !== 'RESET_TEST'
      ? getStaffDisplayName(dialog.staff, lang)
      : '';

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-sm w-full p-6 border border-slate-200 shadow-xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <h3 className="font-heading font-bold text-lg text-slate-900">
            {dialog.type === 'QUOTA' &&
              (isEn
                ? `Edit Annual Leave Quota: ${staffName}`
                : `ปรับโควตาวันหยุดปี 2027: ${staffName}`)}
            {dialog.type === 'STAFF_PIN' &&
              (isEn
                ? `Set Personal PIN: ${staffName}`
                : `ตั้งรหัสผ่าน PIN ส่วนตัว: ${staffName}`)}
            {dialog.type === 'LEAVE_STAT' &&
              (isEn
                ? `Edit ${leaveCategoryLabel}: ${staffName}`
                : `แก้ไข${leaveCategoryLabel}: ${staffName}`)}
            {dialog.type === 'DELETE_STAFF' &&
              (isEn
                ? `Remove Staff: ${staffName}?`
                : `ลบรายชื่อพนักงาน: ${staffName}?`)}
            {dialog.type === 'RESET_TEST' &&
              (isEn ? 'Reset All Test Data' : 'ล้างข้อมูลโหมดทดสอบทั้งหมด')}
          </h3>

          {dialog.type === 'QUOTA' && (
            <div className="space-y-2 text-sm text-slate-600">
              <p>
                {isEn ? (
                  <>
                    Set annual base leave quota for{' '}
                    <span className="font-bold text-slate-900">{staffName}</span>{' '}
                    (standard 25 days):
                  </>
                ) : (
                  <>
                    กำหนดจำนวนวันหยุดตั้งต้นประจำปี 2027 สำหรับ{' '}
                    <span className="font-bold text-slate-900">{staffName}</span>{' '}
                    (ค่ามาตรฐาน 25 วัน):
                  </>
                )}
              </p>
              <input
                type="number"
                min={0}
                max={365}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                autoFocus
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-lg font-mono-num font-bold text-center text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          )}

          {dialog.type === 'STAFF_PIN' && (
            <div className="space-y-2 text-sm text-slate-600">
              <p>
                {isEn ? (
                  <>
                    Set personal PIN (4–8 digits) for{' '}
                    <span className="font-bold text-slate-900">{staffName}</span>:
                  </>
                ) : (
                  <>
                    กำหนดรหัส PIN ส่วนตัว (ตัวเลข 4-8 หลัก) สำหรับให้{' '}
                    <span className="font-bold text-slate-900">{staffName}</span>{' '}
                    ใช้ยืนยันตัวตนตอนกดลงเวลา:
                  </>
                )}
              </p>
              <input
                type="text"
                maxLength={8}
                inputMode="numeric"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                autoFocus
                className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-xl font-mono-num font-bold text-center tracking-widest text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          )}

          {dialog.type === 'LEAVE_STAT' && (
            <div className="space-y-3 text-sm text-slate-600">
              <p>
                {isEn ? (
                  <>
                    Adjust total days for{' '}
                    <span className="font-bold text-slate-900">
                      {leaveCategoryLabel}
                    </span>{' '}
                    of <span className="font-bold text-slate-900">{staffName}</span>{' '}
                    (from daily logs: {dialog.logCount} days)
                  </>
                ) : (
                  <>
                    ปรับจำนวนวันรวมสำหรับ{' '}
                    <span className="font-bold text-slate-900">
                      {leaveCategoryLabel}
                    </span>{' '}
                    ของ <span className="font-bold text-slate-900">{staffName}</span>{' '}
                    (จากบันทึกประวัติรายวัน: {dialog.logCount} วัน)
                  </>
                )}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const current = Math.max(0, (parseInt(value, 10) || 0) - 1);
                    setValue(String(current));
                  }}
                  aria-label={isEn ? 'Decrease by 1' : 'ลดจำนวน 1 วัน'}
                  className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center transition-colors shrink-0"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  autoFocus
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xl font-mono-num font-bold text-center text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    const current = Math.min(365, (parseInt(value, 10) || 0) + 1);
                    setValue(String(current));
                  }}
                  aria-label={isEn ? 'Increase by 1' : 'เพิ่มจำนวน 1 วัน'}
                  className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center transition-colors shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {dialog.type === 'DELETE_STAFF' && (
            <p className="text-sm text-slate-600">
              {isEn
                ? `Remove ${staffName} from the active staff list? Past attendance logs will still be preserved.`
                : `ต้องการลบ "${staffName}" ออกจากรายชื่อพนักงานที่ใช้งานอยู่ใช่หรือไม่? ประวัติย้อนหลังจะยังคงอยู่`}
            </p>
          )}

          {dialog.type === 'RESET_TEST' && (
            <p className="text-sm text-slate-600">
              {isEn
                ? 'Clear all check-ins and leave records in Test Mode? Live production data will not be affected.'
                : 'ต้องการล้างประวัติการกดเข้างานและวันลาในโหมดทดสอบทั้งหมดใช่หรือไม่? ข้อมูลในระบบใช้งานจริงจะไม่ได้รับผลกระทบ'}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-heading font-semibold text-sm transition-colors"
            >
              {isEn ? 'Cancel' : 'ยกเลิก'}
            </button>
            <button
              type="submit"
              className={`px-4 py-2 rounded-lg text-white font-heading font-semibold text-sm transition-colors ${
                dialog.type === 'DELETE_STAFF'
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {dialog.type === 'DELETE_STAFF'
                ? isEn
                  ? 'Remove'
                  : 'ยืนยันลบ'
                : isEn
                ? 'Confirm'
                : 'ยืนยัน'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Future Schedule / School Break Annotation Modal                         */
/* -------------------------------------------------------------------------- */
interface ScheduleEventModalProps {
  isOpen: boolean;
  editingEvent: ScheduleEvent | null;
  defaultDate: string;
  onClose: () => void;
  onSave: (event: Omit<ScheduleEvent, 'id'>, existingId?: string) => void;
  onDelete?: (id: string) => void;
}

const EVENT_PRESETS: Array<{
  titleTh: string;
  titleEn: string;
  category: ScheduleEventCategory;
  noteTh: string;
  noteEn: string;
}> = [
  {
    titleTh: 'เด็กปิดเทอม',
    titleEn: 'School Break',
    category: 'SCHOOL_BREAK',
    noteTh: 'ช่วงปิดเทอม ดูแลเด็กเต็มวันตามตารางกะ',
    noteEn: 'School holiday — full-day care per shift schedule',
  },
  {
    titleTh: 'วันเปิดเทอม',
    titleEn: 'School Term Starts',
    category: 'SCHOOL_OPEN',
    noteTh: 'เริ่มเปิดภาคเรียน รับ-ส่งโรงเรียนตามเวลาปกติ',
    noteEn: 'New school term begins — regular school drop-off/pick-up',
  },
  {
    titleTh: 'ทริปครอบครัว / วันหยุดพิเศษ',
    titleEn: 'Family Trip / Special Holiday',
    category: 'FAMILY_TRIP',
    noteTh: '',
    noteEn: '',
  },
];

export function ScheduleEventModal({
  isOpen,
  editingEvent,
  defaultDate,
  onClose,
  onSave,
  onDelete,
}: ScheduleEventModalProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(defaultDate);
  const [endDate, setEndDate] = useState(defaultDate);
  const [category, setCategory] =
    useState<ScheduleEventCategory>('SCHOOL_BREAK');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingEvent) {
      setTitle(editingEvent.title);
      setStartDate(editingEvent.start_date);
      setEndDate(editingEvent.end_date);
      setCategory(editingEvent.category);
      setNote(editingEvent.note || '');
    } else {
      setTitle('');
      setStartDate(defaultDate);
      setEndDate(defaultDate);
      setCategory('SCHOOL_BREAK');
      setNote('');
    }
  }, [isOpen, editingEvent, defaultDate]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || !startDate) return;
    const normalizedEnd = endDate && endDate >= startDate ? endDate : startDate;
    onSave(
      {
        title: cleanTitle,
        start_date: startDate,
        end_date: normalizedEnd,
        category,
        note: note.trim(),
      },
      editingEvent?.id
    );
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-slate-200 shadow-xl my-8">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <CalendarRange className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-lg text-slate-900">
                {editingEvent
                  ? isEn
                    ? 'Edit Schedule Event'
                    : 'แก้ไขกำหนดการล่วงหน้า'
                  : isEn
                  ? 'Add Upcoming Schedule Event'
                  : 'เพิ่มกำหนดการ & วันหยุดล่วงหน้า'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'Annotate school breaks, term starts, or special family trips'
                  : 'กำกับช่วงปิดเทอม วันเปิดเทอม หรือวันหยุดพิเศษล่วงหน้าสำหรับทุกคน'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {!editingEvent && (
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-1.5">
                {isEn ? 'Quick Presets:' : 'เลือกหัวข้อด่วน:'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {EVENT_PRESETS.map((preset) => {
                  const presetTitle = isEn ? preset.titleEn : preset.titleTh;
                  const presetNote = isEn ? preset.noteEn : preset.noteTh;
                  return (
                    <button
                      key={preset.titleTh}
                      type="button"
                      onClick={() => {
                        setTitle(presetTitle);
                        setCategory(preset.category);
                        if (presetNote) setNote(presetNote);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-700 border border-slate-200 text-xs font-heading font-medium text-slate-700 transition-colors"
                    >
                      {presetTitle}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isEn ? 'Event Title *' : 'หัวข้อกำหนดการ *'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                isEn
                  ? 'e.g. Summer School Break, Term 1 Start'
                  : 'เช่น เด็กปิดเทอมภาคฤดูร้อน, วันเปิดเทอม 1/2570'
              }
              className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isEn ? 'Start Date *' : 'วันที่เริ่มต้น *'}
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setStartDate(val);
                  if (!endDate || endDate < val) {
                    setEndDate(val);
                  }
                }}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono-num font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isEn
                  ? 'End Date (same day if 1 day)'
                  : 'วันที่สิ้นสุด (ใส่วันเดียวกันหากเป็นวันเดียว)'}
              </label>
              <input
                type="date"
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono-num font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {isEn ? 'Event Category' : 'ประเภทกำหนดการ'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {Object.values(SCHEDULE_EVENT_CATEGORIES).map((cat) => {
                const isSelected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-colors ${cat.surfaceClass} ${cat.textClass} ${
                      isSelected
                        ? 'ring-2 ring-rose-500 font-bold'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                  >
                    {isEn ? cat.labelEn : cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isEn ? 'Details / Additional Note' : 'รายละเอียด / หมายเหตุเพิ่มเติม'}
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                isEn
                  ? 'e.g. Break 15 Mar - 30 Apr, Term starts 1 May'
                  : 'เช่น ปิดเทอม 15 มี.ค. - 30 เม.ย., เปิดเทอมวันที่ 1 พ.ค.'
              }
              className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100">
            {editingEvent && onDelete ? (
              <button
                type="button"
                onClick={() => onDelete(editingEvent.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-red-50 text-red-600 font-semibold text-xs border border-red-200 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isEn ? 'Delete Event' : 'ลบกำหนดการนี้'}</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-heading font-semibold text-sm transition-colors"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-heading font-bold text-sm transition-colors"
              >
                {isEn ? 'Save Event' : 'บันทึกกำหนดการ'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 7. Calendar Date Tap Check-In & Day Schedule Modal                         */
/* -------------------------------------------------------------------------- */
interface CalendarDayPinModalProps {
  dateStr: string | null;
  effectiveDate: string;
  effectiveTime: string;
  isTestModeUnlocked: boolean;
  isAdminAuthenticated: boolean;
  data: AppDataState;
  onClose: () => void;
  onSwitchToToday: () => void;
  onConfirmStaffCheckIn: (staffId: StaffId) => void;
  onAdminAddSchedule?: (dateStr: string) => void;
}

export function CalendarDayPinModal({
  dateStr,
  effectiveDate,
  effectiveTime,
  isTestModeUnlocked,
  isAdminAuthenticated,
  data,
  onClose,
  onSwitchToToday,
  onConfirmStaffCheckIn,
  onAdminAddSchedule,
}: CalendarDayPinModalProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const activeStaff = getActiveStaffList(data);

  const [selectedStaffId, setSelectedStaffId] = useState<StaffId | null>(null);
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isToday = dateStr === effectiveDate;

  const staffStatuses = dateStr
    ? activeStaff.map((staff) => {
        const evalRes = evaluateStaffStatus(
          staff,
          dateStr,
          effectiveTime,
          effectiveDate,
          data
        );
        return {
          staff,
          evalRes,
          shift: evalRes.shift,
        };
      })
    : [];

  const availableStaff = staffStatuses.filter(
    ({ evalRes }) =>
      evalRes.state === 'WAITING_CHECKIN' || evalRes.state === 'MISSING_ALERT'
  );

  useEffect(() => {
    if (!dateStr) return;
    setPin('');
    setErrorMsg(null);
    const firstAvailable = activeStaff.find((staff) => {
      const res = evaluateStaffStatus(
        staff,
        dateStr,
        effectiveTime,
        effectiveDate,
        data
      );
      return res.state === 'WAITING_CHECKIN' || res.state === 'MISSING_ALERT';
    });
    setSelectedStaffId(firstAvailable ? firstAvailable.id : null);
  }, [dateStr, effectiveDate, effectiveTime, data, activeStaff]);

  if (!dateStr) return null;

  const dayOfWeek = getDayOfWeek(dateStr);
  const eventsOnDay = [...(data.scheduleEvents || [])]
    .filter((ev) => ev.start_date <= dateStr && dateStr <= ev.end_date)
    .sort((a, b) => a.start_date.localeCompare(b.start_date));

  const activeSelected = staffStatuses.find(
    ({ staff }) => staff.id === selectedStaffId
  );

  const handleDigit = (digit: string) => {
    if (pin.length < 8) {
      setPin((prev) => prev + digit);
      setErrorMsg(null);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isToday || !selectedStaffId || !activeSelected) return;
    const expectedPin = getStaffPin(data, selectedStaffId);
    const sName = getStaffDisplayName(activeSelected.staff, lang);
    if (pin.trim() !== expectedPin) {
      setErrorMsg(
        isEn
          ? `Incorrect PIN for ${sName}. Please try again.`
          : `รหัส PIN ส่วนตัวของ${sName} ไม่ถูกต้อง กรุณาลองใหม่`
      );
      setPin('');
      return;
    }
    onConfirmStaffCheckIn(selectedStaffId);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 border border-slate-200 shadow-xl my-6">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <p className="text-xs font-heading font-semibold text-rose-600">
              {isToday
                ? isEn
                  ? 'Daily Check-In'
                  : 'ลงเวลาเข้างานประจำวัน'
                : dateStr > effectiveDate
                ? isEn
                  ? 'Upcoming Shifts & Schedule'
                  : 'ตารางกะและกำหนดการล่วงหน้า'
                : isEn
                ? 'Past Attendance Log'
                : 'ประวัติตารางงานย้อนหลัง'}
            </p>
            <h3 className="font-heading font-bold text-lg text-slate-900 mt-0.5">
              {formatThaiDate(dateStr, lang)}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {eventsOnDay.length > 0 && (
          <div className="mt-3 space-y-1.5">
            {eventsOnDay.map((ev) => {
              const cat =
                SCHEDULE_EVENT_CATEGORIES[ev.category] ||
                SCHEDULE_EVENT_CATEGORIES.SPECIAL_NOTE;
              return (
                <div
                  key={ev.id}
                  className={`rounded-xl border px-3 py-2 text-xs ${cat.surfaceClass}`}
                >
                  <span className={`font-heading font-bold ${cat.textClass}`}>
                    {isEn ? cat.labelEn : cat.label}: {ev.title}
                  </span>
                  {ev.note && (
                    <span className="text-slate-700"> · {ev.note}</span>
                  )}
                  <span className="block text-[11px] text-slate-500 mt-0.5">
                    {formatThaiDateRange(ev.start_date, ev.end_date, lang)}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {isToday ? (
          <div className="mt-4 space-y-4">
            <div>
              <p className="text-xs font-bold text-slate-700 mb-2">
                {isEn
                  ? '1. Select your name to check in:'
                  : '1. เลือกชื่อของคุณเพื่อกดลงเวลา:'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {staffStatuses.map(({ staff, evalRes, shift }) => {
                  const canCheckIn =
                    evalRes.state === 'WAITING_CHECKIN' ||
                    evalRes.state === 'MISSING_ALERT';
                  const isSelected = selectedStaffId === staff.id;
                  const isNightWatch = staff.nightWatchDays.includes(dayOfWeek);
                  const { baseQuota, remainingQuota } = getStaffQuotaSummary(
                    data,
                    staff,
                    Number(effectiveDate.slice(0, 4))
                  );
                  const sName = getStaffDisplayName(staff, lang);
                  const sBadge = getStaffShortDisplayName(staff, lang);
                  const shiftLabel = getShiftLabel(shift.code, lang);

                  let statusText = evalRes.replacedForStaff
                    ? `${shiftLabel} · ${
                        isEn ? 'For' : 'แทน'
                      } ${getStaffDisplayName(evalRes.replacedForStaff, lang)}`
                    : shiftLabel;
                  let statusTone = evalRes.replacedForStaff
                    ? 'text-sky-700 font-semibold'
                    : 'text-slate-500';
                  if (evalRes.state === 'CHECKED_IN_ON_TIME') {
                    statusText = isEn
                      ? `In ${evalRes.checkInRecord?.checkin_time}`
                      : `เข้างาน ${evalRes.checkInRecord?.checkin_time} น.`;
                    statusTone = 'text-emerald-700 font-semibold';
                  } else if (evalRes.state === 'CHECKED_IN_LATE') {
                    statusText = isEn
                      ? `Late ${evalRes.checkInRecord?.checkin_time}`
                      : `สาย ${evalRes.checkInRecord?.checkin_time} น.`;
                    statusTone = 'text-amber-700 font-semibold';
                  } else if (evalRes.state === 'ADMIN_LOGGED') {
                    statusText = evalRes.adminLog
                      ? getLeaveTypeText(evalRes.adminLog.leave_type, lang)
                          .shortLabel
                      : isEn
                      ? 'Leave'
                      : 'ลา';
                    statusTone = 'text-blue-700 font-semibold';
                  } else if (evalRes.state === 'WEEKLY_OFF') {
                    statusText = isEn ? 'Weekly Off' : 'วันหยุด (Off)';
                    statusTone = 'text-rose-600 font-semibold';
                  }

                  return (
                    <button
                      key={staff.id}
                      type="button"
                      disabled={!canCheckIn}
                      onClick={() => {
                        setSelectedStaffId(staff.id);
                        setPin('');
                        setErrorMsg(null);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                        !canCheckIn
                          ? 'bg-slate-50 border-slate-200 opacity-75 cursor-not-allowed'
                          : isSelected
                          ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/30'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-lg ${staff.avatarBgClass} text-white font-heading font-bold text-xs flex items-center justify-center shrink-0`}
                      >
                        {sBadge}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="font-heading font-bold text-xs text-slate-900 truncate">
                              {sName}
                            </span>
                            {isNightWatch && (
                              <Moon className="w-3 h-3 text-indigo-600 shrink-0" />
                            )}
                          </div>
                          <span className="font-mono-num text-[10px] font-bold text-emerald-700 shrink-0">
                            {remainingQuota}/{baseQuota}
                          </span>
                        </div>
                        <p className={`text-[11px] truncate ${statusTone}`}>
                          {statusText}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {availableStaff.length > 0 && activeSelected ? (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center">
                  <p className="text-xs text-slate-600">
                    {isEn ? 'Check in for ' : 'ลงเวลาให้ '}
                    <span className="font-heading font-bold text-slate-900">
                      {getStaffDisplayName(activeSelected.staff, lang)}
                    </span>{' '}
                    ({getShiftLabel(activeSelected.shift.code, lang)}
                    {activeSelected.evalRes.replacedForStaff
                      ? isEn
                        ? ` · Covering ${getStaffDisplayName(
                            activeSelected.evalRes.replacedForStaff,
                            lang
                          )}`
                        : ` · แทน${activeSelected.evalRes.replacedForStaff.name}อัตโนมัติ`
                      : ''}
                    )
                    {isTestModeUnlocked && (
                      <span className="text-violet-700 font-bold ml-1">
                        {isEn ? '[Test Time]' : '[เวลาทดสอบ]'}
                      </span>
                    )}
                  </p>
                  <p
                    className={`font-mono-num font-bold text-base mt-0.5 ${
                      isShiftLate(activeSelected.shift.start, effectiveTime)
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {formatTimeUnit(effectiveTime, lang)} (
                    {isEn
                      ? isShiftLate(activeSelected.shift.start, effectiveTime)
                        ? 'Late'
                        : 'On Time'
                      : isShiftLate(activeSelected.shift.start, effectiveTime)
                      ? 'เข้างานสาย'
                      : 'เข้างานปกติ'}
                    )
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 text-center">
                    {isEn
                      ? `2. Enter personal PIN for ${getStaffDisplayName(
                          activeSelected.staff,
                          lang
                        )} (4 digits)`
                      : `2. ใส่รหัส PIN ส่วนตัวของ ${activeSelected.staff.name} (4 หลัก)`}
                  </label>
                  <input
                    type="password"
                    value={pin}
                    onChange={(e) => {
                      setPin(e.target.value);
                      setErrorMsg(null);
                    }}
                    maxLength={8}
                    inputMode="numeric"
                    placeholder="••••"
                    autoFocus
                    className="w-full text-center tracking-[0.5em] text-2xl font-mono-num font-bold bg-slate-50 border-2 border-slate-300 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:bg-white"
                  />
                  {errorMsg && (
                    <p className="text-xs text-red-600 font-semibold mt-1.5 text-center">
                      {errorMsg}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleDigit(d)}
                      className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-mono-num font-bold text-lg text-slate-800 transition-colors"
                    >
                      {d}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setPin('');
                      setErrorMsg(null);
                    }}
                    className="py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 font-heading font-semibold text-xs text-rose-700 transition-colors"
                  >
                    {isEn ? 'Clear' : 'ล้าง'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDigit('0')}
                    className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-mono-num font-bold text-lg text-slate-800 transition-colors"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPin((prev) => prev.slice(0, -1));
                      setErrorMsg(null);
                    }}
                    className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-heading font-semibold text-xs text-slate-700 transition-colors"
                  >
                    {isEn ? 'Del' : 'ลบ'}
                  </button>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-1/3 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-heading font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
                  >
                    {isEn ? 'Close' : 'ปิด'}
                  </button>
                  <button
                    type="submit"
                    className="w-2/3 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-heading font-bold text-sm transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>
                      {isEn ? 'Confirm & Lock' : 'ยืนยันและล็อกเวลา'}
                    </span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center space-y-2">
                <Check className="w-6 h-6 text-emerald-600 mx-auto" />
                <p className="text-sm font-heading font-bold text-emerald-900">
                  {isEn
                    ? 'All scheduled staff have checked in or are off today.'
                    : 'พี่เลี้ยงทุกคนลงเวลาหรือหยุดประจำสัปดาห์วันนี้ครบแล้ว'}
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white font-heading font-semibold text-xs"
                >
                  {isEn ? 'OK' : 'ตกลง'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {staffStatuses.map(({ staff, evalRes, shift }) => {
                const isNightWatch = staff.nightWatchDays.includes(dayOfWeek);
                const dateYear = Number(dateStr.slice(0, 4));
                const { baseQuota, usedDays, remainingQuota } =
                  getStaffQuotaSummary(data, staff, dateYear);
                const sName = getStaffDisplayName(staff, lang);
                const sBadge = getStaffShortDisplayName(staff, lang);

                return (
                  <div
                    key={staff.id}
                    className="px-3.5 py-2.5 bg-white flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg ${staff.avatarBgClass} text-white font-heading font-bold text-xs flex items-center justify-center shrink-0`}
                      >
                        {sBadge}
                      </span>
                      <div>
                        <span className="font-heading font-bold text-slate-900">
                          {sName}
                        </span>
                        {isNightWatch && (
                          <span className="ml-1.5 inline-flex items-center gap-0.5 text-indigo-700 font-semibold">
                            · <Moon className="w-3 h-3" />{' '}
                            {isEn ? 'Night Watch' : 'ไนท์วอช'}
                          </span>
                        )}
                        <p className="text-slate-500">
                          {getShiftLabel(shift.code, lang)}
                          {evalRes.replacedForStaff && (
                            <span className="text-sky-700 font-semibold ml-1">
                              (
                              {isEn
                                ? `For ${getStaffDisplayName(
                                    evalRes.replacedForStaff,
                                    lang
                                  )}`
                                : `แทน${evalRes.replacedForStaff.name}`}
                              )
                            </span>
                          )}{' '}
                          ·{' '}
                          <span className="font-mono-num text-emerald-700 font-semibold">
                            {isEn
                              ? `${dateYear}: ${remainingQuota}/${baseQuota} left${
                                  usedDays > 0 ? ` (${usedDays} used)` : ''
                                }`
                              : `ปี ${dateYear} เหลือ ${remainingQuota}/${baseQuota} วัน${
                                  usedDays > 0 ? ` (ใช้ไป ${usedDays})` : ''
                                }`}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      {evalRes.state === 'CHECKED_IN_ON_TIME' && (
                        <span className="font-semibold text-emerald-700">
                          {isEn
                            ? `In ${evalRes.checkInRecord?.checkin_time}`
                            : `มาทำงาน ${evalRes.checkInRecord?.checkin_time} น.`}
                        </span>
                      )}
                      {evalRes.state === 'CHECKED_IN_LATE' && (
                        <span className="font-semibold text-amber-700">
                          {isEn
                            ? `Late ${evalRes.checkInRecord?.checkin_time}`
                            : `สาย ${evalRes.checkInRecord?.checkin_time} น.`}
                        </span>
                      )}
                      {evalRes.state === 'ADMIN_LOGGED' && (() => {
                        const approvedReq = (data.leaveRequests || []).find(
                          (r) =>
                            r.staff_id === staff.id &&
                            r.status === 'APPROVED' &&
                            r.start_date <= dateStr &&
                            dateStr <= r.end_date
                        );
                        const isApprovedAdvance =
                          Boolean(approvedReq) ||
                          Boolean(evalRes.adminLog?.note?.includes('ล่วงหน้า'));
                        const noticeDays = approvedReq
                          ? getDaysBetween(
                              extractDateStrFromTimestamp(
                                approvedReq.created_at
                              ) || effectiveDate,
                              dateStr
                            )
                          : null;
                        const ltLabel = evalRes.adminLog
                          ? getLeaveTypeText(evalRes.adminLog.leave_type, lang)
                              .shortLabel
                          : '';
                        return (
                          <span
                            className={`font-semibold ${
                              isApprovedAdvance
                                ? 'text-emerald-700'
                                : evalRes.leaveTypeObj?.textClass ||
                                  'text-blue-700'
                            }`}
                          >
                            {ltLabel}
                            {isApprovedAdvance && noticeDays !== null
                              ? isEn
                                ? ` · ${noticeDays}d notice (Approved)`
                                : ` · แจ้งล่วงหน้า ${noticeDays} วัน (อนุมัติแล้ว)`
                              : isApprovedAdvance
                              ? isEn
                                ? ' (Approved)'
                                : ' (อนุมัติแล้ว)'
                              : ''}
                          </span>
                        );
                      })()}
                      {evalRes.state === 'WEEKLY_OFF' && (
                        <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
                          <Coffee className="w-3.5 h-3.5" /> Off
                        </span>
                      )}
                      {(evalRes.state === 'WAITING_CHECKIN' ||
                        evalRes.state === 'MISSING_ALERT') && (() => {
                        const pendingReq = (data.leaveRequests || []).find(
                          (r) =>
                            r.staff_id === staff.id &&
                            r.status === 'PENDING' &&
                            r.start_date <= dateStr &&
                            dateStr <= r.end_date
                        );
                        if (pendingReq) {
                          const pendingWorkingDays = enumerateDateRange(
                            pendingReq.start_date,
                            pendingReq.end_date
                          ).filter(
                            (d) =>
                              getStaffShiftForDate(staff, d, data).code !== 'OFF'
                          ).length;
                          const noticeDays = getDaysBetween(
                            extractDateStrFromTimestamp(
                              pendingReq.created_at
                            ) || effectiveDate,
                            dateStr
                          );
                          return (
                            <span className="font-semibold text-amber-700">
                              {isEn
                                ? `${noticeDays}d notice · ${pendingWorkingDays}d (Pending)`
                                : `แจ้งลาก่อนล่วงหน้า ${noticeDays} วัน · ขอลา ${pendingWorkingDays} วัน (รออนุมัติ)`}
                            </span>
                          );
                        }
                        return (
                          <span className="text-slate-400">
                            {dateStr > effectiveDate
                              ? isEn
                                ? 'Scheduled'
                                : 'กำหนดการล่วงหน้า'
                              : isEn
                              ? 'No record'
                              : 'ไม่มีบันทึก'}
                          </span>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-xs text-slate-500 text-center">
              {isEn
                ? `PIN check-in is only available for today (${formatThaiDate(
                    effectiveDate,
                    'en'
                  )})`
                : `สามารถใส่รหัส PIN ลงเวลาเข้างานได้เฉพาะวันที่ปัจจุบัน (${formatThaiDate(
                    effectiveDate,
                    'th'
                  )})`}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {isAdminAuthenticated && onAdminAddSchedule ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAdminAddSchedule(dateStr);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-heading font-semibold text-xs transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {isEn ? 'Add Event This Day' : 'กำกับวันหยุด/กิจกรรมวันนี้'}
                  </span>
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-heading font-semibold text-xs transition-colors"
                >
                  {isEn ? 'Close' : 'ปิด'}
                </button>
                <button
                  type="button"
                  onClick={onSwitchToToday}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-heading font-bold text-xs transition-colors flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {isEn ? 'Check In Today' : 'กดลงเวลาวันนี้ด้วย PIN'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. Weekly Reference Schedule & Night Watch Modal                           */
/* -------------------------------------------------------------------------- */
interface WeeklyScheduleModalProps {
  isOpen: boolean;
  effectiveDate: string;
  data?: AppDataState;
  onClose: () => void;
}

const WEEKDAY_COLUMNS = [
  { dayIdx: 1, labelTh: 'จันทร์', labelEn: 'Mon' },
  { dayIdx: 2, labelTh: 'อังคาร', labelEn: 'Tue' },
  { dayIdx: 3, labelTh: 'พุธ', labelEn: 'Wed' },
  { dayIdx: 4, labelTh: 'พฤหัสบดี', labelEn: 'Thu' },
  { dayIdx: 5, labelTh: 'ศุกร์', labelEn: 'Fri' },
  { dayIdx: 6, labelTh: 'เสาร์', labelEn: 'Sat' },
  { dayIdx: 0, labelTh: 'อาทิตย์', labelEn: 'Sun' },
];

export function WeeklyScheduleModal({
  isOpen,
  effectiveDate,
  data,
  onClose,
}: WeeklyScheduleModalProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  if (!isOpen) return null;

  const activeStaff = getActiveStaffList(data);
  const todayIdx = getDayOfWeek(effectiveDate);

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-4xl w-full p-5 sm:p-6 border border-slate-200 shadow-xl my-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-start sm:items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-base sm:text-lg text-slate-900">
                {isEn
                  ? 'Weekly Shift Schedule & Night Watch Roster'
                  : 'ตารางกะทำงานปกติ & ไนท์วอชประจำสัปดาห์'}
              </h3>
              <p className="text-xs text-slate-500 font-mono-num mt-0.5">
                A: 05:30-13:30 · B: 07:00-15:00 · C: 09:00-17:00 · D: 15:00-23:00
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิดตารางทำงาน'}
            className="self-end sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-heading font-semibold text-xs transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
            <span>{isEn ? 'Close' : 'ปิด'}</span>
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm text-center border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-y border-slate-200 font-heading text-xs">
                <th className="py-3 px-3 text-left font-semibold">
                  {isEn ? 'Staff' : 'รายชื่อ'}
                </th>
                {WEEKDAY_COLUMNS.map((col) => (
                  <th
                    key={col.dayIdx}
                    className={`py-3 px-2 font-semibold ${
                      col.dayIdx === todayIdx ? 'bg-rose-50 text-rose-700' : ''
                    }`}
                  >
                    {isEn ? col.labelEn : col.labelTh}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeStaff.map((staff) => (
                <tr
                  key={staff.id}
                  className="hover:bg-slate-50/70 transition-colors"
                >
                  <td className="py-3 px-3 text-left font-bold text-slate-900 whitespace-nowrap">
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
                  </td>
                  {DAY_ORDER.map((dIdx) => {
                    const isTodayCol = dIdx === todayIdx;
                    const effectiveToday =
                      isTodayCol && data
                        ? getStaffEffectiveShift(staff, effectiveDate, data)
                        : null;
                    const code = effectiveToday
                      ? effectiveToday.shift.code
                      : staff.schedule[dIdx] || 'OFF';
                    const replacedTarget = effectiveToday?.replacedForStaff || null;
                    if (code === 'OFF') {
                      return (
                        <td
                          key={dIdx}
                          className={`py-3 px-2 text-xs font-semibold text-rose-600 ${
                            isTodayCol ? 'bg-rose-50/40' : ''
                          }`}
                        >
                          {isEn ? 'Off' : 'หยุด'}
                        </td>
                      );
                    }
                    const tone =
                      code === 'A'
                        ? 'text-sky-700'
                        : code === 'B'
                        ? 'text-orange-700'
                        : code === 'C'
                        ? 'text-amber-700'
                        : 'text-rose-700';
                    return (
                      <td
                        key={dIdx}
                        className={`py-3 px-2 text-xs font-bold ${tone} ${
                          isTodayCol ? 'bg-rose-50/40' : ''
                        }`}
                      >
                        <div>{isEn ? `Shift ${code}` : `กะ ${code}`}</div>
                        {replacedTarget && (
                          <div className="text-[10px] font-medium text-sky-700">
                            {isEn
                              ? `For ${getStaffShortDisplayName(
                                  replacedTarget,
                                  'en'
                                )}`
                              : `แทน${replacedTarget.shortName}`}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-indigo-50/60 text-indigo-950 border-t border-indigo-200 text-xs font-heading">
                <td className="py-3 px-3 text-left font-bold flex items-center gap-1.5 whitespace-nowrap">
                  <Moon className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span>{isEn ? 'Night Watch' : 'เวรไนท์วอช'}</span>
                </td>
                {DAY_ORDER.map((dIdx) => {
                  const nwStaffList = activeStaff.filter((s) =>
                    s.nightWatchDays.includes(dIdx)
                  );
                  return (
                    <td
                      key={dIdx}
                      className={`py-3 px-2 font-semibold ${
                        dIdx === todayIdx ? 'bg-indigo-100/60' : ''
                      }`}
                    >
                      {nwStaffList.length > 0
                        ? nwStaffList
                            .map((s) => getStaffDisplayName(s, lang))
                            .join(', ')
                        : '-'}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="mt-4 bg-sky-50/70 border border-sky-200 rounded-xl p-3.5 text-xs text-slate-700 space-y-1">
          <p className="font-heading font-bold text-sky-900">
            {isEn
              ? 'Auto Morning-Shift Coverage Rules (Auto-switches shift time when morning staff is off/on leave)'
              : 'กติกาเข้ากะเช้าแทนอัตโนมัติ (เมื่อคนเข้าเช้าลา/หยุด ระบบจะเปลี่ยนเวลากะให้อัตโนมัติ)'}
          </p>
          {isEn ? (
            <>
              <p>
                · Mon (P&apos;Kuk off) / Tue (P&apos;Ek off) / Wed (P&apos;Kade off) →{' '}
                <span className="font-semibold text-sky-900">P&apos;Kik</span> covers Shift A (05:30–13:30)
              </p>
              <p>
                · Thu (P&apos;Kik off) →{' '}
                <span className="font-semibold text-sky-900">P&apos;Kuk</span> covers Shift A (05:30–13:30)
              </p>
              <p>
                · Sat–Sun (Morning Shift B 07:00–15:00 staff on leave) →{' '}
                <span className="font-semibold text-sky-900">P&apos;Kik</span> shifts from 09:00–17:00 to Shift B (07:00–15:00)
              </p>
            </>
          ) : (
            <>
              <p>
                · จันทร์ (พี่กุ๊กลาเช้า) / อังคาร (พี่เอกลาเช้า) / พุธ (พี่เกดลาเช้า) →{' '}
                <span className="font-semibold text-sky-900">พี่กิ๊ก</span> เข้ากะ A (05:30–13:30) แทน
              </p>
              <p>
                · พฤหัสบดี (พี่กิ๊กลาเช้า) →{' '}
                <span className="font-semibold text-sky-900">พี่กุ๊ก</span> เข้ากะ A (05:30–13:30) แทน
              </p>
              <p>
                · เสาร์–อาทิตย์ (คนเข้าเช้า กะ B 07:00–15:00 ลา) →{' '}
                <span className="font-semibold text-sky-900">พี่กิ๊ก</span> เลื่อนจาก 09:00–17:00 เป็นกะ B (07:00–15:00) แทนอัตโนมัติ
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 9. Staff 1-Month Advance Leave Request Modal (PIN -> Interactive Calendar) */
/* -------------------------------------------------------------------------- */
interface AdvanceLeaveRequestModalProps {
  isOpen: boolean;
  effectiveDate: string;
  isTestModeUnlocked: boolean;
  data: AppDataState;
  onClose: () => void;
  onSubmitRequests: (
    payloads: Array<Omit<LeaveRequest, 'id' | 'status' | 'created_at'>>
  ) => void;
}

const ADVANCE_LEAVE_TYPES: LeaveTypeId[] = [
  'ANNUAL',
  'PERSONAL',
  'SICK_CERT',
  'SWAP',
];

function toCalendarDateStr(year: number, monthZeroIdx: number, day: number): string {
  return `${year}-${String(monthZeroIdx + 1).padStart(2, '0')}-${String(
    day
  ).padStart(2, '0')}`;
}

function groupConsecutiveDates(
  dates: string[]
): Array<{ start_date: string; end_date: string }> {
  if (dates.length === 0) return [];
  const sorted = [...dates].sort();
  const ranges: Array<{ start_date: string; end_date: string }> = [];
  let start = sorted[0];
  let prev = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const [py, pm, pd] = prev.split('-').map(Number);
    const nextExpected = new Date(py, pm - 1, pd + 1);
    const expectedStr = `${nextExpected.getFullYear()}-${String(
      nextExpected.getMonth() + 1
    ).padStart(2, '0')}-${String(nextExpected.getDate()).padStart(2, '0')}`;
    if (sorted[i] === expectedStr) {
      prev = sorted[i];
    } else {
      ranges.push({ start_date: start, end_date: prev });
      start = sorted[i];
      prev = sorted[i];
    }
  }
  ranges.push({ start_date: start, end_date: prev });
  return ranges;
}

export function AdvanceLeaveRequestModal({
  isOpen,
  effectiveDate,
  isTestModeUnlocked,
  data,
  onClose,
  onSubmitRequests,
}: AdvanceLeaveRequestModalProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const activeStaff = getActiveStaffList(data);

  const minAdvanceDate = addOneMonthStr(effectiveDate);
  const [step, setStep] = useState<'PIN' | 'CALENDAR'>('PIN');
  const [staffId, setStaffId] = useState<StaffId>(activeStaff[0]?.id || 'ek');
  const [pin, setPin] = useState<string>('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [ambiguousMatches, setAmbiguousMatches] = useState<StaffMember[]>([]);

  const [leaveType, setLeaveType] = useState<LeaveTypeId>('ANNUAL');
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [note, setNote] = useState<string>('');
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(
    () => {
      const [y, m] = minAdvanceDate.split('-').map(Number);
      return { year: y, month: m - 1 };
    }
  );

  useEffect(() => {
    if (!isOpen) return;
    const minD = addOneMonthStr(effectiveDate);
    const [y, m] = minD.split('-').map(Number);
    setStep('PIN');
    setStaffId(activeStaff[0]?.id || 'ek');
    setPin('');
    setPinError(null);
    setAmbiguousMatches([]);
    setLeaveType('ANNUAL');
    setSelectedDates([]);
    setNote('');
    setCalendarError(null);
    setViewMonth({ year: y, month: m - 1 });
  }, [isOpen, effectiveDate, activeStaff]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewMonth.year, viewMonth.month, 1);
    const startWeekday = firstDay.getDay();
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
        dateStr: toCalendarDateStr(viewMonth.year, viewMonth.month, d),
        dayNum: d,
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [viewMonth]);

  if (!isOpen) return null;

  const selectedStaff =
    activeStaff.find((s) => s.id === staffId) || activeStaff[0];
  const quotaTargetYear =
    selectedDates.length > 0
      ? Number(selectedDates[0].slice(0, 4))
      : viewMonth.year;
  const { baseQuota, usedDays, remainingQuota } = getStaffQuotaSummary(
    data,
    selectedStaff,
    quotaTargetYear
  );

  const sortedEvents = [...(data.scheduleEvents || [])].sort((a, b) =>
    a.start_date.localeCompare(b.start_date)
  );

  const openCalendarForStaff = (targetStaffId: StaffId) => {
    const [y, m] = minAdvanceDate.split('-').map(Number);
    setStaffId(targetStaffId);
    setViewMonth({ year: y, month: m - 1 });
    setSelectedDates([]);
    setCalendarError(null);
    setAmbiguousMatches([]);
    setStep('CALENDAR');
  };

  const handleDigit = (digit: string) => {
    if (pin.length < 8) {
      setPin((prev) => prev + digit);
      setPinError(null);
      setAmbiguousMatches([]);
    }
  };

  const handleVerifyPin = (e: FormEvent) => {
    e.preventDefault();
    const trimmedPin = pin.trim();
    const matches = activeStaff.filter(
      (s) => getStaffPin(data, s.id) === trimmedPin
    );

    if (matches.length === 0) {
      setPinError(
        isEn
          ? 'Incorrect PIN. Please try again.'
          : 'รหัส PIN ไม่ถูกต้อง กรุณาลองใหม่'
      );
      setPin('');
      setAmbiguousMatches([]);
      return;
    }

    if (matches.length > 1) {
      setAmbiguousMatches(matches);
      setPinError(null);
      return;
    }

    openCalendarForStaff(matches[0].id);
  };

  const toggleDateSelection = (dateStr: string) => {
    setCalendarError(null);
    setSelectedDates((prev) =>
      prev.includes(dateStr)
        ? prev.filter((d) => d !== dateStr)
        : [...prev, dateStr].sort()
    );
  };

  const handleConfirmDatesSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (selectedDates.length === 0) {
      setCalendarError(
        isEn
          ? 'Please tap at least 1 date on the calendar.'
          : 'กรุณาแตะเลือกวันที่ต้องการหยุดบนปฏิทินอย่างน้อย 1 วัน'
      );
      return;
    }
    const ranges = groupConsecutiveDates(selectedDates);
    const payloads = ranges.map((r) => ({
      staff_id: selectedStaff.id,
      start_date: r.start_date,
      end_date: r.end_date,
      leave_type: leaveType,
      note: note.trim(),
    }));
    onSubmitRequests(payloads);
  };

  const goToPrevMonth = () => {
    setViewMonth((prev) =>
      prev.month === 0
        ? { year: prev.year - 1, month: 11 }
        : { year: prev.year, month: prev.month - 1 }
    );
  };

  const goToNextMonth = () => {
    setViewMonth((prev) =>
      prev.month === 11
        ? { year: prev.year + 1, month: 0 }
        : { year: prev.year, month: prev.month + 1 }
    );
  };

  const jumpToMinMonth = () => {
    const [y, m] = minAdvanceDate.split('-').map(Number);
    setViewMonth({ year: y, month: m - 1 });
  };

  const workingSelectedCount = selectedDates.filter(
    (d) =>
      d.startsWith(`${quotaTargetYear}-`) &&
      getStaffShiftForDate(selectedStaff, d, data).code !== 'OFF'
  ).length;

  const monthNames = isEn ? EN_MONTHS : THAI_MONTHS;
  const shortDays = isEn ? EN_SHORT_DAYS : THAI_SHORT_DAYS;
  const selectedStaffName = getStaffDisplayName(selectedStaff, lang);

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className={`bg-white rounded-2xl w-full p-5 sm:p-6 border border-slate-200 shadow-xl my-6 ${
          step === 'PIN' ? 'max-w-sm' : 'max-w-2xl'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
              {step === 'PIN' ? (
                <Lock className="w-5 h-5" />
              ) : (
                <CalendarRange className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="font-heading font-bold text-lg text-slate-900">
                {step === 'PIN'
                  ? isEn
                    ? 'Request Advance Leave'
                    : 'แจ้งลาล่วงหน้า'
                  : isEn
                  ? `Select Leave Dates: ${selectedStaffName}`
                  : `เลือกวันที่ต้องการหยุด: ${selectedStaffName}`}
                {isTestModeUnlocked && (
                  <span className="text-xs text-violet-700 ml-1.5">
                    {isEn ? '[Test Mode]' : '[โหมดทดสอบ]'}
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-500">
                {step === 'PIN'
                  ? isEn
                    ? 'Enter your 4-digit personal PIN'
                    : 'ใส่รหัส PIN ส่วนตัว 4 หลัก'
                  : isEn
                  ? `Tap dates on the calendar to request leave (from ${formatThaiDate(
                      minAdvanceDate,
                      'en'
                    )} onwards)`
                  : `กดที่ตัวเลขวันที่บนปฏิทินเพื่อเลือกวันหยุดล่วงหน้า (ตั้งแต่ ${formatThaiDate(
                      minAdvanceDate,
                      'th'
                    )} เป็นต้นไป)`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 'PIN' ? (
          <form onSubmit={handleVerifyPin} className="mt-4 space-y-4">
            <div className="space-y-2.5">
              <input
                type="password"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  setPinError(null);
                  setAmbiguousMatches([]);
                }}
                maxLength={8}
                inputMode="numeric"
                placeholder="••••"
                autoFocus
                aria-label={
                  isEn
                    ? '4-digit personal PIN'
                    : 'รหัส PIN ส่วนตัว 4 หลัก'
                }
                className="w-full text-center tracking-[0.5em] text-2xl font-mono-num font-bold bg-slate-50 border-2 border-slate-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 focus:bg-white"
              />
              {pinError && (
                <p className="text-xs text-red-600 font-semibold text-center">
                  {pinError}
                </p>
              )}

              {ambiguousMatches.length > 1 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 space-y-2">
                  <p className="text-xs font-semibold text-amber-900 text-center">
                    {isEn
                      ? 'Multiple matching PINs found. Select your name:'
                      : 'พบรหัส PIN ตรงกัน กรุณาเลือกชื่อ:'}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ambiguousMatches.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => openCalendarForStaff(m.id)}
                        className="px-2.5 py-2 rounded-lg bg-white hover:bg-rose-50 border border-amber-300 hover:border-rose-400 text-xs font-heading font-bold text-slate-900 transition-colors"
                      >
                        {getStaffDisplayName(m, lang)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleDigit(d)}
                    className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-mono-num font-bold text-lg text-slate-800 transition-colors"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setPin('');
                    setPinError(null);
                    setAmbiguousMatches([]);
                  }}
                  className="py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 font-heading font-semibold text-xs text-rose-700 transition-colors"
                >
                  {isEn ? 'Clear' : 'ล้าง'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDigit('0')}
                  className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-mono-num font-bold text-lg text-slate-800 transition-colors"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPin((prev) => prev.slice(0, -1));
                    setPinError(null);
                    setAmbiguousMatches([]);
                  }}
                  className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-heading font-semibold text-xs text-slate-700 transition-colors"
                >
                  {isEn ? 'Del' : 'ลบ'}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="w-1/3 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-heading font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                {isEn ? 'Close' : 'ปิด'}
              </button>
              <button
                type="submit"
                className="w-2/3 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-heading font-bold text-sm transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <CalendarDays className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Continue' : 'ยืนยัน'}</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleConfirmDatesSubmit} className="mt-4 space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-8 h-8 rounded-lg ${selectedStaff.avatarBgClass} text-white font-heading font-bold text-xs flex items-center justify-center shrink-0`}
                >
                  {getStaffShortDisplayName(selectedStaff, lang)}
                </span>
                <div className="text-xs">
                  <span className="font-heading font-bold text-slate-900">
                    {selectedStaffName}
                  </span>
                  <span className="text-slate-500 ml-1.5">
                    ({isEn ? 'Off' : 'หยุดประจำ'}:{' '}
                    {getDayNameByLang(selectedStaff.offDayIndex, lang)})
                  </span>
                  <span className="block font-mono-num font-bold text-emerald-700">
                    {isEn
                      ? `${quotaTargetYear} Quota: ${remainingQuota} / ${baseQuota} days left${
                          usedDays > 0 ? ` (${usedDays} used)` : ''
                        }`
                      : `โควตาปี ${quotaTargetYear} คงเหลือ ${remainingQuota} / ${baseQuota} วัน${
                          usedDays > 0 ? ` (ใช้ไป ${usedDays} วัน)` : ''
                        }`}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setStep('PIN');
                  setPin('');
                  setPinError(null);
                  setAmbiguousMatches([]);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-xs font-heading font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isEn ? 'Change PIN' : 'เปลี่ยนรหัส PIN'}</span>
              </button>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-700 mb-1.5">
                {isEn ? 'Leave Type:' : 'ประเภทการลา:'}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {ADVANCE_LEAVE_TYPES.map((ltId) => {
                  const lt = LEAVE_TYPES[ltId];
                  const isSelected = leaveType === ltId;
                  return (
                    <button
                      key={ltId}
                      type="button"
                      onClick={() => setLeaveType(ltId)}
                      className={`px-2.5 py-2 rounded-xl border text-left text-xs transition-colors ${lt.surfaceClass} ${lt.textClass} ${
                        isSelected
                          ? 'ring-2 ring-rose-500 font-bold'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                    >
                      {getLeaveTypeText(ltId, lang).shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border border-slate-200 rounded-2xl p-3 sm:p-4 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-rose-600 shrink-0" />
                  <h4 className="font-heading font-bold text-base text-slate-900">
                    {monthNames[viewMonth.month]}{' '}
                    {formatYearDisplay(viewMonth.year, lang)}
                  </h4>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={goToPrevMonth}
                    aria-label={isEn ? 'Previous month' : 'เดือนก่อนหน้า'}
                    className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={jumpToMinMonth}
                    className="px-2.5 h-8 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-heading font-semibold text-xs transition-colors whitespace-nowrap"
                  >
                    {isEn ? 'Earliest Month' : 'เดือนที่เริ่มลาได้'}
                  </button>
                  <button
                    type="button"
                    onClick={goToNextMonth}
                    aria-label={isEn ? 'Next month' : 'เดือนถัดไป'}
                    className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 mt-3 mb-1.5">
                {shortDays.map((dayLabel, idx) => (
                  <div
                    key={dayLabel}
                    className={`text-center text-[11px] font-heading font-semibold py-0.5 ${
                      idx === 0 ? 'text-rose-600' : 'text-slate-500'
                    }`}
                  >
                    {dayLabel}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((cell, index) => {
                  if (!cell) {
                    return (
                      <div
                        key={`empty-${index}`}
                        className="min-h-[54px] sm:min-h-[62px] rounded-xl bg-slate-50/50"
                      />
                    );
                  }

                  const { dateStr, dayNum } = cell;
                  const shift = getStaffShiftForDate(selectedStaff, dateStr, data);
                  const isWeeklyOff = shift.code === 'OFF';
                  const isTooEarly = dateStr < minAdvanceDate;
                  const existingAdminLog = data.adminLogs.find(
                    (l) =>
                      l.work_date === dateStr &&
                      l.staff_id === selectedStaff.id
                  );
                  const existingPendingReq = (data.leaveRequests || []).find(
                    (r) =>
                      r.staff_id === selectedStaff.id &&
                      r.status === 'PENDING' &&
                      r.start_date <= dateStr &&
                      dateStr <= r.end_date
                  );
                  const dayEvent = sortedEvents.find(
                    (ev) => ev.start_date <= dateStr && dateStr <= ev.end_date
                  );
                  const isPicked = selectedDates.includes(dateStr);
                  const disabled =
                    isTooEarly ||
                    isWeeklyOff ||
                    Boolean(existingAdminLog) ||
                    Boolean(existingPendingReq);

                  return (
                    <button
                      key={dateStr}
                      type="button"
                      disabled={disabled}
                      onClick={() => toggleDateSelection(dateStr)}
                      className={`min-h-[54px] sm:min-h-[62px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition-all ${
                        isPicked
                          ? 'border-rose-600 bg-rose-600 text-white ring-2 ring-rose-500/30 shadow-sm'
                          : isWeeklyOff
                          ? 'border-slate-200 bg-slate-100/80 text-slate-400 cursor-not-allowed'
                          : existingPendingReq
                          ? 'border-amber-300 bg-amber-50 text-amber-800 cursor-not-allowed'
                          : existingAdminLog
                          ? 'border-blue-200 bg-blue-50 text-blue-800 cursor-not-allowed'
                          : isTooEarly
                          ? 'border-slate-100 bg-slate-50/70 text-slate-300 cursor-not-allowed'
                          : 'border-slate-200 bg-white hover:border-rose-400 hover:bg-rose-50/40 active:scale-[0.97]'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="font-mono-num text-xs font-bold leading-none">
                          {dayNum}
                        </span>
                        {isPicked && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </div>

                      <div className="w-full overflow-hidden">
                        {isWeeklyOff ? (
                          <span className="text-[10px] font-semibold block truncate">
                            Off
                          </span>
                        ) : existingPendingReq ? (
                          <span className="text-[10px] font-bold block truncate">
                            {isEn ? 'Pending' : 'รออนุมัติ'}
                          </span>
                        ) : existingAdminLog ? (
                          <span className="text-[10px] font-bold block truncate">
                            {isEn ? 'On Leave' : 'ลาแล้ว'}
                          </span>
                        ) : isTooEarly ? (
                          <span className="text-[9px] block truncate">-</span>
                        ) : (
                          <>
                            <span
                              className={`text-[10px] font-bold block truncate ${
                                isPicked ? 'text-rose-100' : 'text-slate-500'
                              }`}
                            >
                              {SHIFTS[shift.code]?.code
                                ? isEn
                                  ? `Shift ${shift.code}`
                                  : `กะ ${shift.code}`
                                : shift.code}
                            </span>
                            {dayEvent && (
                              <span
                                className={`text-[9px] block truncate ${
                                  isPicked ? 'text-white' : 'text-amber-700'
                                }`}
                              >
                                {dayEvent.title}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <p className="mt-2.5 text-[11px] text-slate-500">
                {isEn
                  ? `* Tap dates to select (multi-day supported) · Weekly off day (${getDayNameByLang(
                      selectedStaff.offDayIndex,
                      'en'
                    )}) does not require leave or deduct quota.`
                  : `* แตะวันที่ต้องการหยุดบนปฏิทิน (เลือกได้หลายวัน) · วันหยุดประจำสัปดาห์ (${getDayNameByLang(
                      selectedStaff.offDayIndex,
                      'th'
                    )}) ไม่ต้องแจ้งลาและไม่หักโควตา`}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-heading font-bold text-slate-800">
                  {isEn ? 'Selected dates:' : 'วันที่เลือกไว้:'}{' '}
                  <span className="font-mono-num text-rose-600">
                    {selectedDates.length}
                  </span>{' '}
                  {isEn ? 'days' : 'วัน'}
                  {selectedDates.length > 0 && (
                    <span className="text-slate-600 font-semibold ml-1.5">
                      · {isEn ? 'Notice' : 'แจ้งล่วงหน้า'}{' '}
                      <span className="font-mono-num text-emerald-700">
                        {getDaysBetween(effectiveDate, selectedDates[0])}
                      </span>{' '}
                      {isEn ? 'days' : 'วัน'}
                    </span>
                  )}
                </span>
                {selectedDates.length > 0 &&
                  LEAVE_TYPES[leaveType]?.deductQuota && (
                    <span
                      className={`font-mono-num font-bold ${
                        workingSelectedCount > remainingQuota
                          ? 'text-red-600'
                          : 'text-emerald-700'
                      }`}
                    >
                      {workingSelectedCount > remainingQuota
                        ? isEn
                          ? `Exceeds remaining quota (${remainingQuota} days)`
                          : `เกินโควตาคงเหลือ (${remainingQuota} วัน)`
                        : isEn
                        ? `${remainingQuota - workingSelectedCount} days left after approval`
                        : `คงเหลือหลังอนุมัติ ${
                            remainingQuota - workingSelectedCount
                          } วัน`}
                    </span>
                  )}
              </div>

              {selectedDates.length === 0 ? (
                <p className="text-xs text-slate-400">
                  {isEn
                    ? 'No dates selected yet — tap date numbers on the calendar above.'
                    : 'ยังไม่ได้เลือกวันหยุด — กดที่ตัวเลขวันที่บนปฏิทินด้านบนได้เลยค่ะ'}
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {selectedDates.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleDateSelection(d)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 text-xs font-medium hover:bg-rose-50 transition-colors"
                      title={isEn ? 'Tap to remove' : 'กดเพื่อเอาวันนี้ออก'}
                    >
                      <span>{formatThaiDate(d, lang)}</span>
                      <X className="w-3 h-3 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isEn
                  ? 'Reason / Note (optional)'
                  : 'เหตุผล / หมายเหตุเพิ่มเติม (ถ้ามี)'}
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g. Going home, family errand, doctor appointment'
                    : 'เช่น กลับบ้านต่างจังหวัด, ธุระครอบครัว, นัดพบแพทย์'
                }
                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            {calendarError && (
              <p className="text-xs text-red-600 font-semibold text-center">
                {calendarError}
              </p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="w-1/3 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-heading font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="submit"
                className="w-2/3 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-heading font-bold text-sm transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {isEn ? 'Submit Leave Request' : 'ยืนยันส่งคำขอแจ้งลา'}
                  {selectedDates.length > 0
                    ? isEn
                      ? ` (${selectedDates.length}d)`
                      : ` (${selectedDates.length} วัน)`
                    : ''}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
