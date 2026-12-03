import { useEffect, useState, type FormEvent } from 'react';
import {
  CalendarRange,
  FileText,
  Moon,
  RotateCcw,
  Save,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  DAY_ORDER,
  DEFAULT_POLICY_BANNER,
  EN_DAYS,
  EN_SHORT_DAYS,
  SHIFTS,
  STAFF_AVATAR_COLORS,
  THAI_DAYS,
  THAI_SHORT_DAYS,
  getShiftLabel,
} from '../constants';
import type {
  PolicyBannerContent,
  ShiftCode,
  StaffMember,
} from '../types';
import { useLanguage } from '../utils/i18n';

/* -------------------------------------------------------------------------- */
/* Add / Edit Staff Member Modal                                              */
/* -------------------------------------------------------------------------- */
interface StaffMemberModalProps {
  isOpen: boolean;
  editingStaff: StaffMember | null;
  currentPin?: string;
  currentQuota?: number;
  onClose: () => void;
  onSave: (
    member: StaffMember,
    pin: string,
    quota: number,
    isEdit: boolean
  ) => void;
}

const DEFAULT_NEW_SCHEDULE: Record<number, ShiftCode> = {
  1: 'D',
  2: 'D',
  3: 'D',
  4: 'D',
  5: 'D',
  6: 'B',
  0: 'OFF',
};

const SHIFT_OPTIONS: ShiftCode[] = ['A', 'B', 'C', 'D', 'OFF'];

export function StaffMemberModal({
  isOpen,
  editingStaff,
  currentPin,
  currentQuota,
  onClose,
  onSave,
}: StaffMemberModalProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [engName, setEngName] = useState('');
  const [avatarBgClass, setAvatarBgClass] = useState('bg-blue-600');
  const [pin, setPin] = useState('5555');
  const [quota, setQuota] = useState('25');
  const [offDayIndex, setOffDayIndex] = useState<number>(0);
  const [schedule, setSchedule] =
    useState<Record<number, ShiftCode>>(DEFAULT_NEW_SCHEDULE);
  const [nightWatchDays, setNightWatchDays] = useState<number[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    if (editingStaff) {
      setName(editingStaff.name);
      setShortName(editingStaff.shortName);
      setEngName(editingStaff.engName);
      setAvatarBgClass(editingStaff.avatarBgClass || 'bg-blue-600');
      setPin(currentPin || editingStaff.defaultPin || '1111');
      setQuota(String(currentQuota ?? editingStaff.defaultQuota ?? 25));
      setOffDayIndex(editingStaff.offDayIndex ?? 0);
      setSchedule({ ...editingStaff.schedule });
      setNightWatchDays([...editingStaff.nightWatchDays]);
    } else {
      setName('');
      setShortName('');
      setEngName('');
      setAvatarBgClass('bg-emerald-600');
      setPin('5555');
      setQuota('25');
      setOffDayIndex(0);
      setSchedule({ ...DEFAULT_NEW_SCHEDULE });
      setNightWatchDays([]);
    }
  }, [isOpen, editingStaff, currentPin, currentQuota]);

  if (!isOpen) return null;

  const handleScheduleChange = (dayIdx: number, code: ShiftCode) => {
    setSchedule((prev) => {
      const next = { ...prev, [dayIdx]: code };
      if (code === 'OFF') {
        setOffDayIndex(dayIdx);
      }
      return next;
    });
  };

  const handleOffDaySelect = (newOffIdx: number) => {
    setOffDayIndex(newOffIdx);
    setSchedule((prev) => {
      const next = { ...prev };
      if (next[offDayIndex] === 'OFF' && offDayIndex !== newOffIdx) {
        next[offDayIndex] = 'D';
      }
      next[newOffIdx] = 'OFF';
      return next;
    });
  };

  const toggleNightWatch = (dayIdx: number) => {
    setNightWatchDays((prev) =>
      prev.includes(dayIdx)
        ? prev.filter((d) => d !== dayIdx)
        : [...prev, dayIdx]
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEng = engName.trim() || cleanName;
    const cleanShort =
      shortName.trim() || cleanName.replace(/^พี่/, '').slice(0, 6) || cleanName;
    const cleanPin = pin.trim();
    const parsedQuota = Math.max(0, Math.min(365, parseInt(quota, 10) || 25));

    if (!cleanName) {
      setErrorMsg(
        isEn ? 'Please enter staff display name.' : 'กรุณากรอกชื่อพนักงาน'
      );
      return;
    }
    if (cleanPin.length < 4 || !/^\d+$/.test(cleanPin)) {
      setErrorMsg(
        isEn
          ? 'PIN must be at least 4 digits (numbers only).'
          : 'รหัส PIN ต้องเป็นตัวเลขอย่างน้อย 4 หลัก'
      );
      return;
    }

    const id = editingStaff?.id || `staff_${Date.now()}`;
    const offDayName = `วัน${THAI_DAYS[offDayIndex] || 'อาทิตย์'}`;
    const member: StaffMember = {
      id,
      name: cleanName,
      shortName: cleanShort,
      engName: cleanEng,
      offDayName,
      offDayIndex,
      defaultQuota: parsedQuota,
      defaultPin: cleanPin,
      avatarBgClass,
      schedule,
      nightWatchDays,
    };

    onSave(member, cleanPin, parsedQuota, Boolean(editingStaff));
  };

  const dayShortLabels = isEn ? EN_SHORT_DAYS : THAI_SHORT_DAYS;
  const dayFullLabels = isEn ? EN_DAYS : THAI_DAYS.map((d) => `วัน${d}`);

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-6 border border-slate-200 shadow-xl my-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
              {editingStaff ? (
                <Users className="w-5 h-5" />
              ) : (
                <UserPlus className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="font-heading font-bold text-lg text-slate-900">
                {editingStaff
                  ? isEn
                    ? `Edit Staff: ${editingStaff.engName || editingStaff.name}`
                    : `แก้ไขข้อมูลพนักงาน: ${editingStaff.name}`
                  : isEn
                  ? 'Add New Staff Member'
                  : 'เพิ่มรายชื่อพนักงานใหม่'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'Set Thai/English names, personal PIN, quota, weekly shifts & night watch.'
                  : 'ตั้งค่าชื่อภาษาไทย/อังกฤษ, PIN ส่วนตัว, โควตา, กะงาน และเวรไนท์วอช'}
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isEn ? 'Name (Thai) *' : 'ชื่อเรียก (ภาษาไทย) *'}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isEn ? 'e.g. พี่แอน' : 'เช่น พี่แอน'}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isEn ? 'Short Name (Badge)' : 'ชื่อสั้น (บนป้าย)'}
              </label>
              <input
                type="text"
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder={isEn ? 'e.g. แอน' : 'เช่น แอน'}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isEn ? 'English Name *' : 'ชื่อภาษาอังกฤษ *'}
              </label>
              <input
                type="text"
                value={engName}
                onChange={(e) => setEngName(e.target.value)}
                placeholder="e.g. P'Ann / Mary"
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isEn ? 'Personal PIN (4-8 digits) *' : 'รหัส PIN ส่วนตัว (4-8 หลัก) *'}
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={8}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono-num font-bold focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isEn ? 'Annual Quota (Days)' : 'โควตาวันหยุด/ปี (วัน)'}
              </label>
              <input
                type="number"
                min={0}
                max={365}
                value={quota}
                onChange={(e) => setQuota(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono-num font-bold focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isEn ? 'Weekly Off Day' : 'วันหยุดประจำสัปดาห์'}
              </label>
              <select
                value={offDayIndex}
                onChange={(e) => handleOffDaySelect(Number(e.target.value))}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                {DAY_ORDER.map((dIdx) => (
                  <option key={dIdx} value={dIdx}>
                    {dayFullLabels[dIdx]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Avatar Color */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {isEn ? 'Badge Color' : 'สีประจำตัว'}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {STAFF_AVATAR_COLORS.map((c) => {
                const selected = avatarBgClass === c.value;
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setAvatarBgClass(c.value)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-all ${
                      selected
                        ? 'border-slate-900 bg-slate-100 font-bold'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <span className={`w-3.5 h-3.5 rounded-full ${c.value}`} />
                    <span>{isEn ? c.labelEn : c.labelTh}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weekly Shift Schedule */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
            <p className="text-xs font-heading font-bold text-slate-800 flex items-center gap-1.5">
              <CalendarRange className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                {isEn
                  ? 'Weekly Shift Schedule (Mon–Sun)'
                  : 'ตารางกะงานประจำสัปดาห์ (จันทร์–อาทิตย์)'}
              </span>
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
              {DAY_ORDER.map((dIdx) => (
                <div key={dIdx} className="space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-600 text-center">
                    {dayShortLabels[dIdx]}
                  </label>
                  <select
                    value={schedule[dIdx] || 'OFF'}
                    onChange={(e) =>
                      handleScheduleChange(dIdx, e.target.value as ShiftCode)
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-1.5 py-1.5 text-xs font-bold text-slate-800 text-center focus:outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    {SHIFT_OPTIONS.map((code) => (
                      <option key={code} value={code}>
                        {code === 'OFF' ? 'Off' : code}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 font-mono-num">
              {SHIFT_OPTIONS.filter((c) => c !== 'OFF')
                .map((c) => `${c}: ${SHIFTS[c].shortTime}`)
                .join(' · ')}{' '}
              · {getShiftLabel('OFF', lang)}
            </p>
          </div>

          {/* Night Watch Days */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Moon className="w-3.5 h-3.5 text-indigo-600" />
              <span>
                {isEn ? 'Night Watch Days' : 'วันที่อยู่เวรไนท์วอช'}
              </span>
            </label>
            <div className="grid grid-cols-7 gap-1.5">
              {DAY_ORDER.map((dIdx) => {
                const active = nightWatchDays.includes(dIdx);
                return (
                  <button
                    key={dIdx}
                    type="button"
                    onClick={() => toggleNightWatch(dIdx)}
                    className={`py-2 rounded-lg border text-xs font-heading font-semibold transition-colors ${
                      active
                        ? 'bg-indigo-600 border-indigo-700 text-white'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {dayShortLabels[dIdx]}
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-red-600 font-semibold text-center">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-heading font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
            >
              {isEn ? 'Cancel' : 'ยกเลิก'}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-heading font-bold text-sm transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>
                {editingStaff
                  ? isEn
                    ? 'Save Changes'
                    : 'บันทึกการแก้ไข'
                  : isEn
                  ? 'Add Staff'
                  : 'เพิ่มพนักงาน'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Policy Banner Edit Modal (Editable TH & EN Freeform Text)                  */
/* -------------------------------------------------------------------------- */
interface PolicyBannerModalProps {
  isOpen: boolean;
  policyBanner: PolicyBannerContent;
  onClose: () => void;
  onSave: (next: PolicyBannerContent) => void;
}

export function PolicyBannerModal({
  isOpen,
  policyBanner,
  onClose,
  onSave,
}: PolicyBannerModalProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const [thText, setThText] = useState(policyBanner.th);
  const [enText, setEnText] = useState(policyBanner.en);

  useEffect(() => {
    if (!isOpen) return;
    setThText(policyBanner.th);
    setEnText(policyBanner.en);
  }, [isOpen, policyBanner]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave({
      th: thText.trim() || DEFAULT_POLICY_BANNER.th,
      en: enText.trim() || DEFAULT_POLICY_BANNER.en,
    });
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-6 border border-slate-200 shadow-xl my-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-lg text-slate-900">
                {isEn
                  ? 'Edit Home Policy Banner'
                  : 'แก้ไขข้อความรายละเอียด & กติกาหน้าแรก'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'Freely edit the notice displayed at the top of the home page in both Thai and English.'
                  : 'แก้ไขข้อความได้อิสระตามต้องการ รองรับทั้งภาษาไทยและภาษาอังกฤษ (เคาะขึ้นบรรทัดใหม่ได้)'}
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
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {isEn ? 'Thai Version (ภาษาไทย)' : 'ข้อความภาษาไทย (TH)'}
            </label>
            <textarea
              rows={3}
              value={thText}
              onChange={(e) => setThText(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {isEn ? 'English Version (EN)' : 'ข้อความภาษาอังกฤษ (EN)'}
            </label>
            <textarea
              rows={3}
              value={enText}
              onChange={(e) => setEnText(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setThText(DEFAULT_POLICY_BANNER.th);
                setEnText(DEFAULT_POLICY_BANNER.en);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-heading font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Reset to Default' : 'รีเซ็ตค่าเริ่มต้น'}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-heading font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-heading font-bold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <Save className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Save Banner' : 'บันทึกข้อความ'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
