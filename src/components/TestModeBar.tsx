import { FlaskConical, Lock, RotateCcw } from 'lucide-react';
import { DAY_ORDER, EN_SHORT_DAYS, THAI_SHORT_DAYS } from '../constants';
import { getDayOfWeek } from '../utils/dateUtils';
import { useLanguage } from '../utils/i18n';

interface TestModeBarProps {
  simDate: string;
  simTime: string;
  onSelectDayOfWeek: (dayIdx: number) => void;
  onChangeSimDate: (dateStr: string) => void;
  onChangeSimTime: (timeStr: string) => void;
  onApplyPresetTime: (timeStr: string) => void;
  onResetTestData: () => void;
  onLockTestMode: () => void;
}

const PRESETS = [
  {
    time: '05:25',
    labelTh: '05:25 กะ A ปกติ',
    labelEn: '05:25 Shift A On Time',
    tone: 'emerald',
  },
  {
    time: '05:50',
    labelTh: '05:50 กะ A สาย',
    labelEn: '05:50 Shift A Late',
    tone: 'amber',
  },
  {
    time: '14:55',
    labelTh: '14:55 กะ D ปกติ',
    labelEn: '14:55 Shift D On Time',
    tone: 'emerald',
  },
  {
    time: '15:20',
    labelTh: '15:20 กะ D สาย',
    labelEn: '15:20 Shift D Late',
    tone: 'amber',
  },
] as const;

export function TestModeBar({
  simDate,
  simTime,
  onSelectDayOfWeek,
  onChangeSimDate,
  onChangeSimTime,
  onApplyPresetTime,
  onResetTestData,
  onLockTestMode,
}: TestModeBarProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const activeDayIdx = getDayOfWeek(simDate);
  const shortDays = isEn ? EN_SHORT_DAYS : THAI_SHORT_DAYS;

  return (
    <div className="bg-slate-900 text-white border-b border-violet-500/40">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-violet-600/30 border border-violet-400/40 flex items-center justify-center shrink-0">
              <FlaskConical className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <p className="font-heading font-bold text-sm sm:text-base text-amber-200">
                {isEn
                  ? 'TEST MODE ACTIVE · Isolated from Live Data'
                  : 'กำลังอยู่ในโหมดทดสอบ (TEST MODE) · ข้อมูลแยกจากระบบจริง'}
              </p>
              <p className="text-xs text-slate-300">
                {isEn
                  ? 'Simulated date/time is unlocked. All check-ins and leave entries are stored separately.'
                  : 'แอดมินปลดล็อกโหมดจำลองวันและเวลาแล้ว การกดปุ่มและลงบันทึกทั้งหมดจะเก็บแยกในพื้นที่ทดสอบ'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onResetTestData}
              className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-heading font-semibold text-xs px-3 py-2 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>{isEn ? 'Reset Test Data' : 'ล้างข้อมูลทดสอบ'}</span>
            </button>
            <button
              type="button"
              onClick={onLockTestMode}
              className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white font-heading font-bold text-xs px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Lock Test Mode' : 'ล็อกปิดโหมดทดสอบ'}</span>
            </button>
          </div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700 rounded-xl p-3 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-5">
            <label className="block text-xs font-heading font-semibold text-slate-300 mb-1.5">
              {isEn
                ? '1. Jump to Weekday (Test Shifts & Off Days)'
                : '1. เลือกวันในสัปดาห์ (ทดสอบตารางกะและวันหยุด Off)'}
            </label>
            <div className="grid grid-cols-7 gap-1">
              {DAY_ORDER.map((dIdx) => {
                const isSelected = dIdx === activeDayIdx;
                return (
                  <button
                    key={dIdx}
                    type="button"
                    onClick={() => onSelectDayOfWeek(dIdx)}
                    className={`py-2 px-1 rounded-lg text-xs font-heading transition-colors ${
                      isSelected
                        ? 'bg-amber-400 text-slate-950 font-bold'
                        : 'bg-slate-700 hover:bg-slate-600 text-slate-200 font-medium'
                    }`}
                  >
                    {shortDays[dIdx]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-3 flex gap-2">
            <div className="w-3/5">
              <label className="block text-xs font-heading font-semibold text-slate-300 mb-1.5">
                {isEn ? '2. Test Date' : '2. วันที่ทดสอบ'}
              </label>
              <input
                type="date"
                value={simDate}
                onChange={(e) => onChangeSimDate(e.target.value)}
                className="w-full bg-white text-slate-900 font-mono-num font-bold text-xs px-2.5 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
            <div className="w-2/5">
              <label className="block text-xs font-heading font-semibold text-slate-300 mb-1.5">
                {isEn ? '3. Test Time' : '3. เวลาทดสอบ'}
              </label>
              <input
                type="time"
                value={simTime}
                onChange={(e) => onChangeSimTime(e.target.value)}
                className="w-full bg-white text-slate-900 font-mono-num font-bold text-xs px-2 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
          </div>

          <div className="lg:col-span-4">
            <label className="block text-xs font-heading font-semibold text-slate-300 mb-1.5">
              {isEn
                ? '4. Quick Time Presets (On Time vs Late >15m)'
                : '4. ปุ่มลัดช่วงเวลาเข้ากะ (ปกติ vs สายเกิน 15 นาที)'}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset.time}
                  type="button"
                  onClick={() => onApplyPresetTime(preset.time)}
                  className={`px-2.5 py-1.5 rounded-lg font-heading font-semibold text-[11px] transition-colors whitespace-nowrap ${
                    preset.tone === 'emerald'
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-amber-600 hover:bg-amber-500 text-white'
                  }`}
                >
                  {isEn ? preset.labelEn : preset.labelTh}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
