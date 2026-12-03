import {
  Calendar,
  CalendarDays,
  CalendarPlus,
  Clock,
  Database,
  FlaskConical,
  Globe,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { useLanguage } from '../utils/i18n';

interface TopBarProps {
  thaiDateText: string;
  clockText: string;
  isAdminAuthenticated: boolean;
  isTestModeUnlocked: boolean;
  currentView: 'staff' | 'admin';
  adminSelectedDate: string;
  pendingCount: number;
  pendingLeaveRequestsCount: number;
  onOpenAdminLogin: () => void;
  onLogoutAdmin: () => void;
  onSwitchView: (view: 'staff' | 'admin') => void;
  onToggleTestMode: () => void;
  onChangeAdminDate: (dateStr: string) => void;
  onResetAdminDateToday: () => void;
  onOpenSupabaseModal: () => void;
  onOpenWeeklySchedule: () => void;
  onOpenAdvanceLeave: () => void;
}

export function TopBar({
  thaiDateText,
  clockText,
  isAdminAuthenticated,
  isTestModeUnlocked,
  currentView,
  adminSelectedDate,
  pendingCount,
  pendingLeaveRequestsCount,
  onOpenAdminLogin,
  onLogoutAdmin,
  onSwitchView,
  onToggleTestMode,
  onChangeAdminDate,
  onResetAdminDateToday,
  onOpenSupabaseModal,
  onOpenWeeklySchedule,
  onOpenAdvanceLeave,
}: TopBarProps) {
  const { lang, setLang } = useLanguage();
  const isEn = lang === 'en';

  return (
    <>
      <header className="bg-white/95 backdrop-blur-sm border-b border-rose-100 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onSwitchView('staff');
            }}
            className="font-heading font-bold text-base sm:text-lg tracking-tight text-slate-900 hover:text-rose-700 transition-colors whitespace-nowrap shrink-0"
          >
            Barnhem Nanny 2027
          </a>

          {/* Zone 2: Live Date/Time & Schedule Link */}
          <div className="hidden lg:flex items-center gap-3 text-sm text-slate-600 whitespace-nowrap shrink-0">
            <Clock className="w-4 h-4 text-rose-500 shrink-0" />
            <span className="font-medium text-slate-700">{thaiDateText}</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span
              className={`font-mono-num font-bold ${
                isTestModeUnlocked ? 'text-violet-700' : 'text-rose-600'
              }`}
            >
              {clockText}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <button
              type="button"
              onClick={onOpenWeeklySchedule}
              className="inline-flex items-center gap-1.5 text-slate-700 hover:text-rose-700 font-heading font-semibold text-xs sm:text-sm underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              <CalendarDays className="w-4 h-4 text-rose-500 shrink-0" />
              <span>
                {isEn ? 'Shifts & Night Watch' : 'ตารางทำงาน & ไนท์วอช'}
              </span>
            </button>
          </div>

          {/* Zone 3: Language Switcher, Advance Leave & Admin Action */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              role="group"
              aria-label={isEn ? 'Select Language' : 'เลือกภาษา'}
              className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-1 hidden sm:block shrink-0" />
              <button
                type="button"
                onClick={() => setLang('th')}
                className={`px-2 py-1 rounded-lg text-[11px] font-heading font-bold transition-colors whitespace-nowrap shrink-0 ${
                  lang === 'th'
                    ? 'bg-white text-rose-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                TH
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 rounded-lg text-[11px] font-heading font-bold transition-colors whitespace-nowrap shrink-0 ${
                  lang === 'en'
                    ? 'bg-white text-rose-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenAdvanceLeave}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-heading font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0"
            >
              <CalendarPlus className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">
                {isEn ? 'Request Leave' : 'แจ้งลาล่วงหน้า'}
              </span>
              <span className="sm:hidden">
                {isEn ? 'Leave' : 'แจ้งลา'}
              </span>
            </button>

            {isAdminAuthenticated ? (
              <button
                type="button"
                onClick={onLogoutAdmin}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-heading font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="hidden sm:inline">
                  {isEn ? 'Exit Admin' : 'ออกจากโหมดแอดมิน'}
                </span>
                <span className="sm:hidden">{isEn ? 'Exit' : 'ออก'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAdminLogin}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-heading font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Admin' : 'แอดมิน'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Compact Mobile/Tablet Date/Time & Schedule Strip */}
        <div className="lg:hidden border-t border-rose-100/80 bg-rose-50/40 px-4 py-1.5 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-700 min-w-0 truncate">
            <Clock className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span className="truncate">{thaiDateText}</span>
            <span
              className={`font-mono-num font-bold shrink-0 ${
                isTestModeUnlocked ? 'text-violet-700' : 'text-rose-600'
              }`}
            >
              {clockText}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenWeeklySchedule}
            className="inline-flex items-center gap-1 text-rose-700 font-heading font-semibold whitespace-nowrap shrink-0"
          >
            <CalendarDays className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Shifts' : 'ตารางทำงาน'}</span>
          </button>
        </div>
      </header>

      {/* Admin Workspace Toolbar (below header, outside top-bar contract) */}
      {isAdminAuthenticated && (
        <div className="bg-rose-50/70 border-b border-rose-200/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-heading font-semibold text-rose-800 whitespace-nowrap shrink-0">
                <ShieldCheck className="w-4 h-4 text-rose-600 shrink-0" />
                {isEn ? 'Admin Mode Active' : 'สิทธิ์แอดมินทำงานอยู่'}
              </span>

              <button
                type="button"
                onClick={onToggleTestMode}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-heading font-semibold text-xs border transition-colors whitespace-nowrap shrink-0 ${
                  isTestModeUnlocked
                    ? 'bg-violet-600 text-white border-violet-700 hover:bg-violet-700'
                    : 'bg-white text-violet-700 border-violet-300 hover:bg-violet-50'
                }`}
              >
                {isTestModeUnlocked ? (
                  <FlaskConical className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                ) : (
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>
                  {isTestModeUnlocked
                    ? isEn
                      ? 'Test Mode: Active'
                      : 'โหมดทดสอบ: เปิดใช้งานอยู่'
                    : isEn
                    ? 'Unlock Test Mode'
                    : 'ปลดล็อกโหมดทดสอบ'}
                </span>
              </button>

              <div className="inline-flex items-center gap-2 bg-white border border-rose-200 rounded-lg px-3 py-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-xs text-slate-500 whitespace-nowrap">
                  {isEn ? 'Inspect Date:' : 'วันที่ตรวจสอบ:'}
                </span>
                <input
                  type="date"
                  value={adminSelectedDate}
                  onChange={(e) => onChangeAdminDate(e.target.value)}
                  className="text-xs font-mono-num font-semibold text-slate-800 focus:outline-none bg-transparent"
                />
                <button
                  type="button"
                  onClick={onResetAdminDateToday}
                  className="text-xs bg-rose-100 hover:bg-rose-200 text-rose-700 font-semibold px-2 py-0.5 rounded transition-colors whitespace-nowrap shrink-0"
                >
                  {isEn ? 'Today' : 'วันนี้'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex bg-white p-1 rounded-lg border border-rose-200">
                <button
                  type="button"
                  onClick={() => onSwitchView('staff')}
                  className={`px-3 py-1.5 rounded-md font-heading font-semibold text-xs transition-colors whitespace-nowrap shrink-0 ${
                    currentView === 'staff'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isEn ? 'Staff Calendar' : 'มุมมองหน้าปุ่มกด'}
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchView('admin')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-heading font-semibold text-xs transition-colors whitespace-nowrap shrink-0 ${
                    currentView === 'admin'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{isEn ? 'Admin & Leave' : 'จัดการ & สรุปวันลา'}</span>
                  {(pendingCount > 0 || pendingLeaveRequestsCount > 0) && (
                    <span className="font-mono-num font-bold text-[11px] opacity-90">
                      (
                      {pendingLeaveRequestsCount > 0
                        ? isEn
                          ? `${pendingLeaveRequestsCount} Pending`
                          : `รออนุมัติ ${pendingLeaveRequestsCount}`
                        : pendingCount}
                      )
                    </span>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenSupabaseModal}
                className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-heading font-semibold text-xs px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Database className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{isEn ? 'Supabase & PIN' : 'ตั้งค่า Supabase & PIN'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
