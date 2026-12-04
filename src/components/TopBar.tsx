import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  Clock,
  Database,
  FileText,
  FlaskConical,
  Globe,
  History,
  KeyRound,
  Lock,
  LogOut,
  Settings,
  UserPlus,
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
  onOpenAddStaffModal?: () => void;
  onEditPolicyBanner?: () => void;
  onOpenChangeStaffPin?: () => void;
  onOpenHistoryResetModal?: () => void;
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
  onOpenAddStaffModal,
  onEditPolicyBanner,
  onOpenChangeStaffPin,
  onOpenHistoryResetModal,
}: TopBarProps) {
  const { lang, setLang } = useLanguage();
  const isEn = lang === 'en';
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isSettingsOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        settingsRef.current &&
        !settingsRef.current.contains(e.target as Node)
      ) {
        setIsSettingsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSettingsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSettingsOpen]);

  return (
    <>
      <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/90 sticky top-0 z-30">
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
            Barnhem Nanny <span className="text-rose-600">2027</span>
          </a>

          {/* Zone 2: Live Date/Time & Schedule Link */}
          <div className="hidden lg:flex items-center gap-3 text-sm text-slate-600 whitespace-nowrap shrink-0">
            <Clock className="w-4 h-4 text-rose-600 shrink-0" />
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
              <CalendarDays className="w-4 h-4 text-rose-600 shrink-0" />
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
              className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 shrink-0"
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
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-heading font-semibold text-xs sm:text-sm shadow-xs transition-colors whitespace-nowrap shrink-0"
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
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 font-heading font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="hidden sm:inline">
                  {isEn ? 'Exit Admin' : 'ออกจากโหมดแอดมิน'}
                </span>
                <span className="sm:hidden">{isEn ? 'Exit' : 'ออก'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAdminLogin}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-800 font-heading font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <Lock className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                <span>{isEn ? 'Admin' : 'แอดมิน'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Compact Mobile/Tablet Date/Time & Schedule Strip */}
        <div className="lg:hidden border-t border-slate-200/80 bg-slate-50/90 px-4 py-1.5 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-700 min-w-0 truncate">
            <Clock className="w-3.5 h-3.5 text-rose-600 shrink-0" />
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

      {/* Compact Single-Row Admin Workspace Toolbar */}
      {isAdminAuthenticated && (
        <div className="bg-gradient-to-r from-rose-50/90 via-white to-violet-50/80 border-b border-rose-200/75">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
            {/* Left Zone: View Switcher + Date Inspector */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
              <div className="inline-flex bg-white p-1 rounded-xl border border-rose-200/80 shadow-2xs shrink-0">
                <button
                  type="button"
                  onClick={() => onSwitchView('staff')}
                  className={`px-3 py-1.5 rounded-lg font-heading font-semibold text-xs transition-colors whitespace-nowrap shrink-0 ${
                    currentView === 'staff'
                      ? 'bg-rose-500 text-white shadow-2xs'
                      : 'text-slate-700 hover:text-rose-700'
                  }`}
                >
                  {isEn ? 'Staff Calendar' : 'หน้าปฏิทิน'}
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchView('admin')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-heading font-semibold text-xs transition-colors whitespace-nowrap shrink-0 ${
                    currentView === 'admin'
                      ? 'bg-rose-500 text-white shadow-2xs'
                      : 'text-slate-700 hover:text-rose-700'
                  }`}
                >
                  <span>{isEn ? 'Admin & Leave' : 'จัดการ & สรุปวันลา'}</span>
                  {(pendingCount > 0 || pendingLeaveRequestsCount > 0) && (
                    <span className="font-mono-num font-bold text-[11px] opacity-95">
                      (
                      {pendingLeaveRequestsCount > 0
                        ? pendingLeaveRequestsCount
                        : pendingCount}
                      )
                    </span>
                  )}
                </button>
              </div>

              <div className="inline-flex items-center gap-1.5 bg-white border border-rose-200/80 rounded-xl px-2.5 py-1.5 shrink-0">
                <Calendar className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span className="hidden xl:inline text-xs text-slate-600 whitespace-nowrap">
                  {isEn ? 'Date:' : 'วันที่ตรวจ:'}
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
                  className="text-[11px] bg-rose-50 hover:bg-rose-100 text-rose-700 font-heading font-semibold px-2 py-0.5 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  {isEn ? 'Today' : 'วันนี้'}
                </button>
              </div>
            </div>

            {/* Right Zone: Add Staff + Unified Settings Menu */}
            <div className="flex items-center gap-2 shrink-0 ml-auto lg:ml-0">
              {onOpenAddStaffModal && (
                <button
                  type="button"
                  onClick={onOpenAddStaffModal}
                  className="inline-flex items-center gap-1.5 bg-rose-500 hover:bg-rose-600 text-white font-heading font-semibold text-xs px-3.5 py-2 rounded-xl shadow-2xs transition-colors whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Add Staff' : 'เพิ่มพนักงาน'}</span>
                </button>
              )}

              <div className="relative" ref={settingsRef}>
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen((prev) => !prev)}
                  aria-expanded={isSettingsOpen}
                  aria-haspopup="menu"
                  className={`inline-flex items-center gap-1.5 font-heading font-semibold text-xs px-3.5 py-2 rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    isTestModeUnlocked
                      ? 'bg-violet-100 hover:bg-violet-200/80 text-violet-900 border-violet-300'
                      : isSettingsOpen
                      ? 'bg-sky-100 text-sky-900 border-sky-300'
                      : 'bg-white hover:bg-sky-50 text-slate-800 border-sky-200'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span>
                    {isEn ? 'Settings' : 'ตั้งค่า'}
                    {isTestModeUnlocked
                      ? isEn
                        ? ' · Test On'
                        : ' · ทดสอบ'
                      : ''}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 opacity-80 transition-transform duration-150 shrink-0 ${
                      isSettingsOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isSettingsOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-[0_12px_32px_-8px_rgba(23,21,18,0.16)] py-1.5 z-40"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsSettingsOpen(false);
                        onOpenSupabaseModal();
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-start gap-2.5 transition-colors"
                    >
                      <Database className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-heading font-semibold text-xs text-slate-900">
                          {isEn
                            ? 'Supabase Sync & Admin PIN'
                            : 'ฐานข้อมูล Supabase & PIN แอดมิน'}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {isEn
                            ? 'Database connection & admin passcode'
                            : 'เชื่อมต่อข้อมูลกลางและเปลี่ยนรหัสแอดมิน'}
                        </p>
                      </div>
                    </button>

                    {onOpenChangeStaffPin && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsSettingsOpen(false);
                          onOpenChangeStaffPin();
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-start gap-2.5 transition-colors"
                      >
                        <KeyRound className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-heading font-semibold text-xs text-slate-900">
                            {isEn
                              ? 'Change Staff 4-Digit PIN'
                              : 'เปลี่ยนรหัส PIN 4 หลักพนักงาน'}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {isEn
                              ? 'Update personal check-in PIN codes'
                              : 'ตั้งรหัสเข้า-ออกงานส่วนตัวของพี่เลี้ยง'}
                          </p>
                        </div>
                      </button>
                    )}

                    {onEditPolicyBanner && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsSettingsOpen(false);
                          onEditPolicyBanner();
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-start gap-2.5 transition-colors"
                      >
                        <FileText className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-heading font-semibold text-xs text-slate-900">
                            {isEn
                              ? 'Edit Home Policy Banner'
                              : 'แก้ไขข้อความระเบียบการลาหน้าแรก'}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {isEn
                              ? 'Customize quota rules & announcement text'
                              : 'ปรับข้อความกฎและโควตาวันหยุด (TH / EN)'}
                          </p>
                        </div>
                      </button>
                    )}

                    {onOpenHistoryResetModal && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsSettingsOpen(false);
                          onOpenHistoryResetModal();
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-rose-50/60 flex items-start gap-2.5 transition-colors"
                      >
                        <History className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-heading font-semibold text-xs text-slate-900">
                            {isEn
                              ? 'Clear & Restore History'
                              : 'ล้างค่า / คืนค่าประวัติ'}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {isEn
                              ? 'Reset logs or restore a saved backup'
                              : 'ล้างประวัติเริ่มต้นใหม่ หรือกู้คืนข้อมูลที่สำรองไว้'}
                          </p>
                        </div>
                      </button>
                    )}

                    <div className="my-1 border-t border-slate-100" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsSettingsOpen(false);
                        onToggleTestMode();
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-start justify-between gap-2 transition-colors"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {isTestModeUnlocked ? (
                          <FlaskConical className="w-4 h-4 text-violet-600 mt-0.5 shrink-0" />
                        ) : (
                          <Lock className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="font-heading font-semibold text-xs text-slate-900">
                            {isTestModeUnlocked
                              ? isEn
                                ? 'Lock Test Mode'
                                : 'ปิดโหมดทดสอบระบบ'
                              : isEn
                              ? 'Unlock Test Mode'
                              : 'ปลดล็อกโหมดทดสอบระบบ'}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {isEn
                              ? 'Simulate date & time separately'
                              : 'จำลองวัน-เวลาแยกจากข้อมูลจริง'}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-heading font-semibold shrink-0 mt-0.5 ${
                          isTestModeUnlocked
                            ? 'text-violet-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {isTestModeUnlocked
                          ? isEn
                            ? 'On'
                            : 'เปิดอยู่'
                          : isEn
                          ? 'Off'
                          : 'ปิดอยู่'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
