import { useEffect, useState, type FormEvent } from 'react';
import {
  ArchiveRestore,
  ArrowLeft,
  Briefcase,
  CalendarRange,
  Check,
  Eye,
  EyeOff,
  FileText,
  History,
  KeyRound,
  Lock,
  Moon,
  RotateCcw,
  Save,
  Trash2,
  Unlock,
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
  STAFF_POSITION_PRESETS,
  THAI_DAYS,
  THAI_SHORT_DAYS,
  getShiftLabel,
} from '../constants';
import type {
  AppDataState,
  PolicyBannerContent,
  ShiftCode,
  StaffId,
  StaffMember,
} from '../types';
import {
  getActiveStaffList,
  getStaffDisplayName,
  getStaffPin,
  getStaffShortDisplayName,
} from '../utils/dateUtils';
import { useLanguage } from '../utils/i18n';
import type { HistoryBackupSnapshot } from '../utils/storage';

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
  const [position, setPosition] = useState('พี่เลี้ยงเด็ก');
  const [positionEn, setPositionEn] = useState('Nanny');
  const [avatarBgClass, setAvatarBgClass] = useState('bg-blue-600');
  const [pin, setPin] = useState('5555');
  const [quota, setQuota] = useState('30');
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
      setPosition(editingStaff.position || 'พี่เลี้ยงเด็ก');
      setPositionEn(editingStaff.positionEn || 'Nanny');
      setAvatarBgClass(editingStaff.avatarBgClass || 'bg-blue-600');
      setPin(currentPin || editingStaff.defaultPin || '1111');
      setQuota(String(currentQuota ?? editingStaff.defaultQuota ?? 30));
      setOffDayIndex(editingStaff.offDayIndex ?? 0);
      setSchedule({ ...editingStaff.schedule });
      setNightWatchDays([...editingStaff.nightWatchDays]);
    } else {
      setName('');
      setShortName('');
      setEngName('');
      setPosition('พี่เลี้ยงเด็ก');
      setPositionEn('Nanny');
      setAvatarBgClass('bg-emerald-600');
      setPin('5555');
      setQuota('30');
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
    const cleanPosition = position.trim() || positionEn.trim() || 'พี่เลี้ยงเด็ก';
    const cleanPositionEn = positionEn.trim() || position.trim() || 'Nanny';
    const cleanPin = pin.trim();
    const parsedQuota = Math.max(0, Math.min(365, parseInt(quota, 10) || 30));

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
      position: cleanPosition,
      positionEn: cleanPositionEn,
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

          {/* Staff Position / Role */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="text-xs font-heading font-bold text-slate-800 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span>{isEn ? 'Position / Role' : 'ตำแหน่งพนักงาน'}</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {STAFF_POSITION_PRESETS.map((preset) => {
                  const isActive =
                    position.trim() === preset.th &&
                    positionEn.trim() === preset.en;
                  return (
                    <button
                      key={preset.th}
                      type="button"
                      onClick={() => {
                        setPosition(preset.th);
                        setPositionEn(preset.en);
                      }}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-heading font-semibold transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-rose-600 border-rose-600 text-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-rose-300 hover:text-rose-700'
                      }`}
                    >
                      {isEn ? preset.en : preset.th}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isEn ? 'Position (Thai)' : 'ตำแหน่ง (ภาษาไทย)'}
                </label>
                <input
                  type="text"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  placeholder="เช่น พี่เลี้ยงเด็ก, หัวหน้าพี่เลี้ยง, แม่บ้าน"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isEn ? 'Position (English)' : 'ตำแหน่ง (ภาษาอังกฤษ)'}
                </label>
                <input
                  type="text"
                  value={positionEn}
                  onChange={(e) => setPositionEn(e.target.value)}
                  placeholder="e.g. Nanny, Head Nanny, Housekeeper"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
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
              rows={4}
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
              rows={4}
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

/* -------------------------------------------------------------------------- */
/* Staff Self-Service Change 4-Digit PIN Modal                                */
/* -------------------------------------------------------------------------- */
interface StaffChangePinModalProps {
  isOpen: boolean;
  data: AppDataState;
  initialStaffId?: StaffId | null;
  onClose: () => void;
  onConfirmChangePin: (staffId: StaffId, newPin: string) => void;
}

export function StaffChangePinModal({
  isOpen,
  data,
  initialStaffId = null,
  onClose,
  onConfirmChangePin,
}: StaffChangePinModalProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const activeStaff = getActiveStaffList(data);

  const [verifiedStaffId, setVerifiedStaffId] = useState<StaffId | null>(null);
  const [currentPin, setCurrentPin] = useState('');
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [ambiguousMatches, setAmbiguousMatches] = useState<StaffMember[]>([]);

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [activeField, setActiveField] = useState<'new' | 'confirm'>('new');
  const [showDigits, setShowDigits] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setVerifiedStaffId(initialStaffId || null);
    setCurrentPin('');
    setVerifyError(null);
    setAmbiguousMatches([]);
    setNewPin('');
    setConfirmPin('');
    setActiveField('new');
    setShowDigits(false);
    setSaveError(null);
  }, [isOpen, initialStaffId]);

  if (!isOpen) return null;

  const verifiedStaff = verifiedStaffId
    ? activeStaff.find((s) => s.id === verifiedStaffId) || null
    : null;

  const handleDigit = (digit: string) => {
    if (!verifiedStaff) {
      if (currentPin.length < 8) {
        setCurrentPin((prev) => prev + digit);
        setVerifyError(null);
        setAmbiguousMatches([]);
      }
      return;
    }

    setSaveError(null);
    if (activeField === 'new') {
      if (newPin.length < 4) {
        const nextVal = newPin + digit;
        setNewPin(nextVal);
        if (nextVal.length === 4 && confirmPin.length < 4) {
          setActiveField('confirm');
        }
      } else if (confirmPin.length < 4) {
        setActiveField('confirm');
        setConfirmPin((prev) => prev + digit);
      }
    } else if (confirmPin.length < 4) {
      setConfirmPin((prev) => prev + digit);
    }
  };

  const handleBackspace = () => {
    if (!verifiedStaff) {
      setCurrentPin((prev) => prev.slice(0, -1));
      setVerifyError(null);
      setAmbiguousMatches([]);
      return;
    }

    setSaveError(null);
    if (activeField === 'confirm') {
      if (confirmPin.length > 0) {
        setConfirmPin((prev) => prev.slice(0, -1));
      } else {
        setActiveField('new');
        setNewPin((prev) => prev.slice(0, -1));
      }
    } else {
      setNewPin((prev) => prev.slice(0, -1));
    }
  };

  const handleClear = () => {
    if (!verifiedStaff) {
      setCurrentPin('');
      setVerifyError(null);
      setAmbiguousMatches([]);
      return;
    }
    setSaveError(null);
    if (activeField === 'confirm') {
      setConfirmPin('');
    } else {
      setNewPin('');
    }
  };

  const handleVerifySubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = currentPin.trim();
    if (!clean) {
      setVerifyError(
        isEn
          ? 'Please enter your current PIN.'
          : 'กรุณากรอกรหัสผ่าน PIN เดิมของคุณ'
      );
      return;
    }

    const matches = activeStaff.filter((s) => getStaffPin(data, s.id) === clean);
    if (matches.length === 0) {
      setVerifyError(
        isEn
          ? 'Incorrect current PIN. Please try again.'
          : 'รหัสผ่านเดิมไม่ถูกต้อง กรุณาลองใหม่'
      );
      setCurrentPin('');
      return;
    }

    if (matches.length === 1) {
      setVerifiedStaffId(matches[0].id);
      setAmbiguousMatches([]);
      setCurrentPin('');
      setVerifyError(null);
    } else {
      setAmbiguousMatches(matches);
      setVerifyError(null);
    }
  };

  const handleSaveNewPin = (e: FormEvent) => {
    e.preventDefault();
    if (!verifiedStaff) return;

    const cleanNew = newPin.trim();
    const cleanConfirm = confirmPin.trim();

    if (!/^\d{4}$/.test(cleanNew)) {
      setSaveError(
        isEn
          ? 'New PIN must be exactly 4 digits (0–9).'
          : 'กรุณาตั้งรหัสผ่านใหม่เป็นตัวเลข 4 หลักเท่านั้น'
      );
      setActiveField('new');
      return;
    }

    if (cleanNew !== cleanConfirm) {
      setSaveError(
        isEn
          ? 'New PIN and confirmation do not match.'
          : 'รหัสผ่านใหม่ทั้ง 2 ช่องไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง'
      );
      setConfirmPin('');
      setActiveField('confirm');
      return;
    }

    onConfirmChangePin(verifiedStaff.id, cleanNew);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-sm w-full p-5 sm:p-6 border border-slate-200 shadow-xl my-6">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-lg text-slate-900">
                {isEn ? 'Change My 4-Digit PIN' : 'เปลี่ยนรหัสผ่าน 4 หลัก'}
              </h3>
              <p className="text-xs text-slate-500">
                {verifiedStaff
                  ? isEn
                    ? 'Set a new 4-digit personal PIN'
                    : 'ตั้งรหัสผ่าน PIN ส่วนตัวใหม่ (4 หลัก)'
                  : isEn
                  ? 'Verify your current PIN first'
                  : 'ยืนยันตัวตนด้วยรหัสผ่านเดิมของคุณก่อน'}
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

        {!verifiedStaff ? (
          <div className="mt-4 space-y-4">
            {ambiguousMatches.length > 1 ? (
              <div className="space-y-3">
                <p className="text-xs font-bold text-slate-700 text-center">
                  {isEn
                    ? 'Multiple staff share this PIN. Select your name:'
                    : 'พบพนักงานที่ใช้รหัส PIN นี้หลายคน กรุณาเลือกชื่อของคุณ:'}
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {ambiguousMatches.map((cand) => (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => {
                        setVerifiedStaffId(cand.id);
                        setAmbiguousMatches([]);
                        setCurrentPin('');
                      }}
                      className="p-3 rounded-xl border border-slate-200 hover:border-rose-400 hover:bg-rose-50/40 flex items-center gap-3 text-left transition-colors"
                    >
                      <span
                        className={`w-9 h-9 rounded-lg ${cand.avatarBgClass} text-white font-heading font-bold text-xs flex items-center justify-center shrink-0`}
                      >
                        {getStaffShortDisplayName(cand, lang)}
                      </span>
                      <span className="font-heading font-bold text-sm text-slate-900">
                        {getStaffDisplayName(cand, lang)}
                      </span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAmbiguousMatches([]);
                    setCurrentPin('');
                  }}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-heading font-semibold text-xs"
                >
                  {isEn ? 'Back' : 'กลับไปใส่รหัสใหม่'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleVerifySubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 text-center">
                    {isEn
                      ? 'Enter your current personal PIN'
                      : 'กรอกรหัสผ่าน PIN เดิมของคุณ'}
                  </label>
                  <input
                    type="password"
                    value={currentPin}
                    onChange={(e) => {
                      setCurrentPin(e.target.value.replace(/\D/g, ''));
                      setVerifyError(null);
                    }}
                    maxLength={8}
                    inputMode="numeric"
                    placeholder="••••"
                    autoFocus
                    className="w-full text-center tracking-[0.5em] text-2xl font-mono-num font-bold bg-slate-50 border-2 border-slate-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 focus:bg-white"
                  />
                  {verifyError && (
                    <p className="text-xs text-red-600 font-semibold mt-1.5 text-center">
                      {verifyError}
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
                    onClick={handleClear}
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
                    onClick={handleBackspace}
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
                    className="w-2/3 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-heading font-bold text-sm transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Unlock className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'Verify & Continue' : 'ยืนยันรหัสเดิม'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <form onSubmit={handleSaveNewPin} className="mt-4 space-y-3.5">
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-9 h-9 rounded-lg ${verifiedStaff.avatarBgClass} text-white font-heading font-bold text-xs flex items-center justify-center shrink-0`}
                >
                  {getStaffShortDisplayName(verifiedStaff, lang)}
                </span>
                <div className="min-w-0">
                  <p className="font-heading font-bold text-sm text-slate-900 truncate">
                    {getStaffDisplayName(verifiedStaff, lang)}
                  </p>
                  <p className="text-[11px] text-emerald-700 font-semibold inline-flex items-center gap-1">
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>{isEn ? 'Identity verified' : 'ยืนยันตัวตนแล้ว'}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowDigits((prev) => !prev)}
                  aria-label={
                    showDigits
                      ? isEn
                        ? 'Hide PIN digits'
                        : 'ซ่อนตัวเลข'
                      : isEn
                      ? 'Show PIN digits'
                      : 'แสดงตัวเลข'
                  }
                  className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
                >
                  {showDigits ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
                {!initialStaffId && (
                  <button
                    type="button"
                    onClick={() => {
                      setVerifiedStaffId(null);
                      setCurrentPin('');
                      setNewPin('');
                      setConfirmPin('');
                      setSaveError(null);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-heading font-semibold text-slate-600 hover:text-rose-700 whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3 h-3 shrink-0" />
                    <span>{isEn ? 'Switch' : 'เปลี่ยนคน'}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 text-center">
                  {isEn ? 'New PIN (4 digits)' : 'รหัสใหม่ (4 หลัก)'}
                </label>
                <input
                  type={showDigits ? 'text' : 'password'}
                  value={newPin}
                  onFocus={() => setActiveField('new')}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/\D/g, '').slice(0, 4);
                    setNewPin(clean);
                    setSaveError(null);
                    if (clean.length === 4 && confirmPin.length < 4) {
                      setActiveField('confirm');
                    }
                  }}
                  maxLength={4}
                  inputMode="numeric"
                  placeholder="••••"
                  autoFocus
                  className={`w-full text-center tracking-[0.35em] text-xl font-mono-num font-bold rounded-xl px-3 py-2.5 border-2 focus:outline-none ${
                    activeField === 'new'
                      ? 'bg-white border-rose-500 ring-2 ring-rose-500/20'
                      : 'bg-slate-50 border-slate-300'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 text-center">
                  {isEn ? 'Confirm New PIN' : 'ยืนยันรหัสใหม่ (4 หลัก)'}
                </label>
                <input
                  type={showDigits ? 'text' : 'password'}
                  value={confirmPin}
                  onFocus={() => setActiveField('confirm')}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/\D/g, '').slice(0, 4);
                    setConfirmPin(clean);
                    setSaveError(null);
                  }}
                  maxLength={4}
                  inputMode="numeric"
                  placeholder="••••"
                  className={`w-full text-center tracking-[0.35em] text-xl font-mono-num font-bold rounded-xl px-3 py-2.5 border-2 focus:outline-none ${
                    activeField === 'confirm'
                      ? 'bg-white border-rose-500 ring-2 ring-rose-500/20'
                      : 'bg-slate-50 border-slate-300'
                  }`}
                />
              </div>
            </div>

            {saveError && (
              <p className="text-xs text-red-600 font-semibold text-center">
                {saveError}
              </p>
            )}

            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleDigit(d)}
                  className="py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-mono-num font-bold text-lg text-slate-800 transition-colors"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={handleClear}
                className="py-2 rounded-xl bg-rose-50 hover:bg-rose-100 font-heading font-semibold text-xs text-rose-700 transition-colors"
              >
                {isEn ? 'Clear' : 'ล้าง'}
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-mono-num font-bold text-lg text-slate-800 transition-colors"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                className="py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-heading font-semibold text-xs text-slate-700 transition-colors"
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
                disabled={newPin.length !== 4 || confirmPin.length !== 4}
                className="w-2/3 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-heading font-bold text-sm transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Save New PIN' : 'บันทึกรหัสผ่านใหม่'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Clear / Reset & Restore History Modal                                      */
/* -------------------------------------------------------------------------- */
interface HistoryResetModalProps {
  isOpen: boolean;
  isTestModeUnlocked: boolean;
  data: AppDataState;
  backupSnapshot: HistoryBackupSnapshot | null;
  onClose: () => void;
  onSaveBackupNow: () => void;
  onConfirmClearHistory: (includeRosterAndEvents: boolean) => void;
  onConfirmRestoreBackup: () => void;
}

export function HistoryResetModal({
  isOpen,
  isTestModeUnlocked,
  data,
  backupSnapshot,
  onClose,
  onSaveBackupNow,
  onConfirmClearHistory,
  onConfirmRestoreBackup,
}: HistoryResetModalProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const [includeRosterAndEvents, setIncludeRosterAndEvents] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIncludeRosterAndEvents(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const checkInsCount = Object.keys(data.checkIns || {}).length;
  const adminLogsCount = (data.adminLogs || []).length;
  const requestsCount = (data.leaveRequests || []).length;

  const backupCheckIns = backupSnapshot
    ? Object.keys(backupSnapshot.data.checkIns || {}).length
    : 0;
  const backupLogs = backupSnapshot
    ? (backupSnapshot.data.adminLogs || []).length
    : 0;
  const backupRequests = backupSnapshot
    ? (backupSnapshot.data.leaveRequests || []).length
    : 0;

  const formatBackupTimestamp = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString(isEn ? 'en-US' : 'th-TH', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/55 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 border border-rose-200/80 shadow-xl my-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-lg text-slate-900">
                {isEn
                  ? 'Clear & Restore History'
                  : 'ล้างค่า & คืนค่าประวัติ'}
              </h3>
              <p className="text-xs text-slate-500">
                {isTestModeUnlocked
                  ? isEn
                    ? 'Applies to Test Mode data only'
                    : 'จัดการเฉพาะข้อมูลในโหมดทดสอบ (Test Mode)'
                  : isEn
                  ? 'Manage attendance, leave logs & restore backups'
                  : 'ล้างข้อมูลย้อนหลัง คืนค่าโควตาเริ่มต้น หรือกู้คืนข้อมูลที่สำรองไว้'}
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

        {/* Current Data Summary */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-heading font-semibold text-slate-700">
            {isEn ? 'Current records:' : 'ข้อมูลปัจจุบัน:'}
          </span>
          <span className="font-mono-num text-slate-600">
            {isEn
              ? `${checkInsCount} check-ins · ${adminLogsCount} leave logs · ${requestsCount} requests`
              : `เข้า-ออกงาน ${checkInsCount} · ประวัติลา ${adminLogsCount} · คำขอลา ${requestsCount}`}
          </span>
        </div>

        {/* Backup & Restore Card */}
        <div className="bg-sky-50/75 border border-sky-200 rounded-xl p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-heading font-bold text-sm text-sky-950 flex items-center gap-1.5">
                <ArchiveRestore className="w-4 h-4 text-sky-600 shrink-0" />
                <span>
                  {isEn
                    ? 'Backup & Restore History'
                    : 'สำรองและคืนค่าประวัติเดิม'}
                </span>
              </p>
              {backupSnapshot ? (
                <p className="text-xs text-sky-800 mt-1">
                  {isEn ? 'Last saved:' : 'สำรองล่าสุดเมื่อ:'}{' '}
                  <span className="font-semibold">
                    {formatBackupTimestamp(backupSnapshot.savedAt)}
                  </span>{' '}
                  <span className="font-mono-num text-[11px] text-sky-700">
                    (
                    {isEn
                      ? `${backupCheckIns} in/out · ${backupLogs} logs · ${backupRequests} req`
                      : `เข้า-ออก ${backupCheckIns} · ลา ${backupLogs} · คำขอ ${backupRequests}`}
                    )
                  </span>
                </p>
              ) : (
                <p className="text-xs text-sky-700 mt-1">
                  {isEn
                    ? 'No backup snapshot yet. A backup is also auto-saved before clearing.'
                    : 'ยังไม่มีประวัติที่สำรองไว้ (ระบบจะสำรองให้อัตโนมัติก่อนล้างค่าทุกครั้ง)'}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onSaveBackupNow}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-sky-100/70 border border-sky-200 text-sky-900 font-heading font-semibold text-xs transition-colors whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>{isEn ? 'Save Snapshot Now' : 'สำรองข้อมูลตอนนี้'}</span>
            </button>

            {backupSnapshot && (
              <button
                type="button"
                onClick={onConfirmRestoreBackup}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-heading font-bold text-xs transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isEn ? 'Restore Saved History' : 'คืนค่าประวัติที่สำรองไว้'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Clear / Reset Action Card */}
        <div className="bg-rose-50/75 border border-rose-200 rounded-xl p-4 space-y-3">
          <div>
            <p className="font-heading font-bold text-sm text-rose-900 flex items-center gap-1.5">
              <Trash2 className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                {isEn
                  ? 'Clear History & Reset Quotas'
                  : 'ล้างค่าประวัติ & คืนค่าโควตาเริ่มต้น'}
              </span>
            </p>
            <p className="text-xs text-rose-800/90 mt-1 leading-relaxed">
              {isEn
                ? 'Clears all check-in/out logs, leave history, advance requests, and resets leave quotas back to 30 days. Current data is automatically backed up first.'
                : 'ล้างประวัติเข้า-ออกงาน ประวัติวันลา คำขอลาล่วงหน้า และคืนค่าโควตาวันหยุดเป็น 30 วัน โดยระบบจะสำรองประวัติปัจจุบันเก็บไว้ให้ก่อนล้างอัตโนมัติ'}
            </p>
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeRosterAndEvents}
              onChange={(e) => setIncludeRosterAndEvents(e.target.checked)}
              className="mt-0.5 rounded border-rose-300 text-rose-600 focus:ring-rose-500"
            />
            <span>
              {isEn
                ? 'Also reset staff roster, PINs, policy banner, and calendar events to factory defaults'
                : 'รวมคืนค่ารายชื่อพนักงาน รหัส PIN กติกาหน้าแรก และกำหนดการปฏิทินกลับเป็นค่าเริ่มต้นทั้งหมด'}
            </span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-heading font-semibold text-xs transition-colors"
            >
              {isEn ? 'Cancel' : 'ยกเลิก'}
            </button>
            <button
              type="button"
              onClick={() => onConfirmClearHistory(includeRosterAndEvents)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-heading font-bold text-xs transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isEn ? 'Clear & Reset History' : 'ยืนยันล้างค่าประวัติ'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
