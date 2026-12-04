import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { CheckCircle2 } from 'lucide-react';
import {
  SUPABASE_SQL_SCRIPT,
  TEST_DAY_2027_DATES,
  getLeaveTypeText,
  upgradeLegacyPolicyBanner,
} from './constants';
import type {
  AppConfig,
  AppDataState,
  CheckInRecord,
  EditableLeaveCategory,
  LeaveRecord,
  LeaveRequest,
  LeaveTypeId,
  PolicyBannerContent,
  ScheduleEvent,
  StaffId,
  StaffMember,
} from './types';
import {
  enumerateDateRange,
  evaluateStaffStatus,
  exportAttendanceToCSV,
  formatThaiDate,
  formatTimeUnit,
  generateRandomDailyCode,
  getActiveStaffList,
  getCheckInWindowStatus,
  getDailyEarlyLeaveCode,
  getDayNameByLang,
  getDaysBetween,
  getEffectivePolicyBanner,
  getRealCurrentTimeStr,
  getRealTodayStr,
  getStaffDisplayName,
  getStaffEffectiveShift,
  getStaffLeaveLogCount,
  getStaffLeaveStatCount,
  getStaffPin,
  getStaffShiftForDate,
  isShiftLate,
} from './utils/dateUtils';
import { useLanguage } from './utils/i18n';
import {
  CONFIG_STORAGE_KEY,
  LIVE_DATA_KEY,
  LIVE_HISTORY_BACKUP_KEY,
  TEST_DATA_KEY,
  TEST_HISTORY_BACKUP_KEY,
  type HistoryBackupSnapshot,
  createDefaultDataObj,
  loadConfig,
  loadHistoryBackup,
  loadStorageData,
  saveConfig,
  saveHistoryBackup,
  saveStorageData,
} from './utils/storage';
import { TopBar } from './components/TopBar';
import { TestModeBar } from './components/TestModeBar';
import { StaffView } from './components/StaffView';
import { AdminView } from './components/AdminView';
import {
  AdminEditModal,
  AdminLoginModal,
  AdvanceLeaveRequestModal,
  CalendarDayPinModal,
  PromptDialog,
  ScheduleEventModal,
  StaffPinModal,
  SupabaseModal,
  WeeklyScheduleModal,
} from './components/Modals';
import {
  HistoryResetModal,
  PolicyBannerModal,
  StaffChangePinModal,
  StaffMemberModal,
} from './components/StaffPolicyModals';

export default function App() {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const isEnRef = useRef(isEn);
  isEnRef.current = isEn;

  const [config, setConfig] = useState<AppConfig>(() => loadConfig());
  const [liveData, setLiveData] = useState<AppDataState>(() =>
    loadStorageData(LIVE_DATA_KEY)
  );
  const [testData, setTestData] = useState<AppDataState>(() =>
    loadStorageData(TEST_DATA_KEY)
  );

  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [isTestModeUnlocked, setIsTestModeUnlocked] = useState(false);
  const [currentView, setCurrentView] = useState<'staff' | 'admin'>('staff');

  // Real-time clock tick
  const [nowDate, setNowDate] = useState<Date>(() => new Date());

  // Simulation controls (Test Mode only)
  const [simDate, setSimDate] = useState<string>(() => getRealTodayStr());
  const [simTime, setSimTime] = useState<string>(() => getRealCurrentTimeStr());

  // Admin date selector
  const [adminSelectedDate, setAdminSelectedDate] = useState<string>(() =>
    getRealTodayStr()
  );

  // Supabase connection
  const supabaseRef = useRef<SupabaseClient | null>(null);
  const [isSupabaseConnected, setIsSupabaseConnected] = useState(false);

  // Modals & Toast
  const [pinCheckInStaffId, setPinCheckInStaffId] = useState<StaffId | null>(null);
  const [calendarModalDate, setCalendarModalDate] = useState<string | null>(null);
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<{
    staffId: StaffId;
    dateStr: string;
  } | null>(null);
  const [promptDialog, setPromptDialog] = useState<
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
    | null
  >(null);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [isWeeklyScheduleOpen, setIsWeeklyScheduleOpen] = useState(false);
  const [isAdvanceLeaveOpen, setIsAdvanceLeaveOpen] = useState(false);
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [editingStaffMember, setEditingStaffMember] =
    useState<StaffMember | null>(null);
  const [isPolicyBannerModalOpen, setIsPolicyBannerModalOpen] = useState(false);
  const [editingScheduleEvent, setEditingScheduleEvent] =
    useState<ScheduleEvent | null>(null);
  const [scheduleDefaultDate, setScheduleDefaultDate] = useState<string | null>(
    null
  );
  const [changePinModalState, setChangePinModalState] = useState<{
    isOpen: boolean;
    initialStaffId: StaffId | null;
  }>({ isOpen: false, initialStaffId: null });
  const [isHistoryResetModalOpen, setIsHistoryResetModalOpen] = useState(false);
  const [liveBackup, setLiveBackup] = useState<HistoryBackupSnapshot | null>(
    () => loadHistoryBackup(LIVE_HISTORY_BACKUP_KEY)
  );
  const [testBackup, setTestBackup] = useState<HistoryBackupSnapshot | null>(
    () => loadHistoryBackup(TEST_HISTORY_BACKUP_KEY)
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 3200);
  }, []);

  // 1-second live clock
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowDate(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const realTodayStr = useMemo(() => {
    const y = nowDate.getFullYear();
    const m = String(nowDate.getMonth() + 1).padStart(2, '0');
    const d = String(nowDate.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [nowDate]);

  const realTimeStr = useMemo(() => {
    const h = String(nowDate.getHours()).padStart(2, '0');
    const m = String(nowDate.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }, [nowDate]);

  const liveSeconds = String(nowDate.getSeconds()).padStart(2, '0');

  const effectiveDate = isTestModeUnlocked ? simDate : realTodayStr;
  const effectiveTime = isTestModeUnlocked ? simTime : realTimeStr;
  const activeData = isTestModeUnlocked ? testData : liveData;
  const activeStaff = useMemo(() => getActiveStaffList(activeData), [activeData]);

  const updateActiveData = useCallback(
    (updater: (prev: AppDataState) => AppDataState) => {
      if (isTestModeUnlocked) {
        setTestData((prev) => {
          const next = updater(prev);
          saveStorageData(TEST_DATA_KEY, next);
          return next;
        });
      } else {
        setLiveData((prev) => {
          const next = updater(prev);
          saveStorageData(LIVE_DATA_KEY, next);
          return next;
        });
      }
    },
    [isTestModeUnlocked]
  );

  // Supabase initialization & realtime sync
  const fetchAllFromSupabase = useCallback(async (client: SupabaseClient) => {
    const [qRes, cRes, lRes, sRes, lrRes, settingsRes] = await Promise.all([
      client.from('staff_quotas').select('*'),
      client.from('attendance_logs').select('*'),
      client.from('leave_records').select('*'),
      client.from('schedule_events').select('*'),
      client.from('leave_requests').select('*'),
      client.from('app_settings').select('*'),
    ]);

    if (qRes.error || cRes.error || lRes.error) {
      throw new Error('Failed to fetch from Supabase');
    }

    setLiveData((prev) => {
      const nextQuotas = { ...prev.quotas };
      const nextPins = { ...prev.staffPins };
      const nextAdjustments = { ...(prev.leaveAdjustments || {}) };
      if (qRes.data && qRes.data.length > 0) {
        qRes.data.forEach(
          (row: {
            staff_id: StaffId;
            quota_days: number;
            staff_pin?: string;
            leave_adjustments?: Partial<Record<EditableLeaveCategory, number>>;
          }) => {
            nextQuotas[row.staff_id] = row.quota_days;
            if (row.staff_pin) {
              nextPins[row.staff_id] = row.staff_pin;
            }
            if (row.leave_adjustments) {
              nextAdjustments[row.staff_id] = row.leave_adjustments;
            }
          }
        );
      }

      const nextCheckIns: Record<string, CheckInRecord> = {};
      if (cRes.data) {
        cRes.data.forEach((row: CheckInRecord) => {
          nextCheckIns[`${row.work_date}_${row.staff_id}`] = {
            id: row.id,
            work_date: row.work_date,
            staff_id: row.staff_id,
            shift_code: row.shift_code,
            checkin_time: row.checkin_time,
            status: row.status,
            early_checkin_approved: row.early_checkin_approved || undefined,
            checkout_time: row.checkout_time || undefined,
            checkout_type: row.checkout_type || undefined,
            checkout_note: row.checkout_note || undefined,
          };
        });
      }

      const nextLogs: LeaveRecord[] = (lRes.data || []).map(
        (row: LeaveRecord) => ({
          id: row.id,
          work_date: row.work_date,
          staff_id: row.staff_id,
          shift_code: row.shift_code,
          leave_type: row.leave_type,
          note: row.note || '',
        })
      );

      const nextEvents: ScheduleEvent[] =
        !sRes.error && sRes.data
          ? sRes.data.map((row: ScheduleEvent) => ({
              id: row.id,
              title: row.title,
              start_date: row.start_date,
              end_date: row.end_date,
              category: row.category,
              note: row.note || '',
            }))
          : prev.scheduleEvents || [];

      const nextLeaveRequests: LeaveRequest[] =
        !lrRes.error && lrRes.data
          ? lrRes.data.map((row: LeaveRequest) => ({
              id: row.id,
              staff_id: row.staff_id,
              start_date: row.start_date,
              end_date: row.end_date,
              leave_type: row.leave_type,
              note: row.note || '',
              status: row.status,
              created_at: row.created_at,
              reviewed_at: row.reviewed_at || undefined,
              admin_note: row.admin_note || undefined,
            }))
          : prev.leaveRequests || [];

      let nextStaffMembers = prev.staffMembers;
      let nextPolicyBanner = prev.policyBanner;
      let nextDailyEarlyCodes = prev.dailyEarlyCodes || {};
      if (!settingsRes.error && settingsRes.data) {
        settingsRes.data.forEach(
          (row: { key: string; value: unknown }) => {
            if (
              row.key === 'staff_members' &&
              Array.isArray(row.value) &&
              row.value.length > 0
            ) {
              nextStaffMembers = row.value as StaffMember[];
            } else if (
              row.key === 'policy_banner' &&
              row.value &&
              typeof row.value === 'object'
            ) {
              const b = row.value as Partial<PolicyBannerContent>;
              if (typeof b.th === 'string' && typeof b.en === 'string') {
                nextPolicyBanner = upgradeLegacyPolicyBanner(b);
              }
            } else if (
              row.key === 'daily_early_codes' &&
              row.value &&
              typeof row.value === 'object' &&
              !Array.isArray(row.value)
            ) {
              nextDailyEarlyCodes = row.value as Record<string, string>;
            } else if (
              row.key === 'daily_checkouts' &&
              row.value &&
              typeof row.value === 'object' &&
              !Array.isArray(row.value)
            ) {
              const backups = row.value as Record<
                string,
                {
                  early_checkin_approved?: boolean;
                  checkout_time?: string;
                  checkout_type?: 'REGULAR' | 'EARLY_APPROVED';
                  checkout_note?: string;
                }
              >;
              Object.entries(backups).forEach(([k, b]) => {
                if (nextCheckIns[k]) {
                  nextCheckIns[k] = {
                    ...nextCheckIns[k],
                    early_checkin_approved:
                      nextCheckIns[k].early_checkin_approved ||
                      b.early_checkin_approved ||
                      undefined,
                    checkout_time:
                      nextCheckIns[k].checkout_time || b.checkout_time,
                    checkout_type:
                      nextCheckIns[k].checkout_type || b.checkout_type,
                    checkout_note:
                      nextCheckIns[k].checkout_note || b.checkout_note,
                  };
                }
              });
            }
          }
        );
      }

      const merged: AppDataState = {
        quotas: nextQuotas,
        staffPins: nextPins,
        checkIns: nextCheckIns,
        adminLogs: nextLogs,
        leaveAdjustments: nextAdjustments,
        scheduleEvents: nextEvents,
        leaveRequests: nextLeaveRequests,
        staffMembers: nextStaffMembers,
        policyBanner: nextPolicyBanner,
        dailyEarlyCodes: nextDailyEarlyCodes,
      };
      saveStorageData(LIVE_DATA_KEY, merged);
      return merged;
    });
  }, []);

  useEffect(() => {
    let channel: ReturnType<SupabaseClient['channel']> | null = null;
    let active = true;

    async function connect() {
      if (!config.supabaseUrl || !config.supabaseKey) {
        supabaseRef.current = null;
        if (active) setIsSupabaseConnected(false);
        return;
      }

      try {
        const client = createClient(config.supabaseUrl, config.supabaseKey);
        supabaseRef.current = client;
        await fetchAllFromSupabase(client);
        if (!active) return;
        setIsSupabaseConnected(true);

        channel = client
          .channel('barnhem-realtime-v4')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'attendance_logs' },
            () => fetchAllFromSupabase(client)
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'leave_records' },
            () => fetchAllFromSupabase(client)
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'staff_quotas' },
            () => fetchAllFromSupabase(client)
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'schedule_events' },
            () => fetchAllFromSupabase(client)
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'leave_requests' },
            () => fetchAllFromSupabase(client)
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'app_settings' },
            () => fetchAllFromSupabase(client)
          )
          .subscribe();
      } catch {
        supabaseRef.current = null;
        if (active) {
          setIsSupabaseConnected(false);
          showToast(
            isEnRef.current
              ? 'Failed to connect to Supabase. Switched to Local Storage.'
              : 'เชื่อมต่อ Supabase ไม่สำเร็จ สลับใช้ Local Storage ชั่วคราว'
          );
        }
      }
    }

    connect();

    return () => {
      active = false;
      if (channel && supabaseRef.current) {
        supabaseRef.current.removeChannel(channel);
      }
    };
  }, [config.supabaseUrl, config.supabaseKey, fetchAllFromSupabase, showToast]);

  // Pending alert badge count for admin toolbar
  const pendingCount = useMemo(() => {
    return activeStaff.filter((staff) => {
      const res = evaluateStaffStatus(
        staff,
        adminSelectedDate,
        effectiveTime,
        effectiveDate,
        activeData
      );
      return res.state === 'MISSING_ALERT' || res.state === 'WAITING_CHECKIN';
    }).length;
  }, [activeStaff, adminSelectedDate, effectiveTime, effectiveDate, activeData]);

  const pendingLeaveRequestsCount = useMemo(
    () =>
      (activeData.leaveRequests || []).filter((r) => r.status === 'PENDING')
        .length,
    [activeData.leaveRequests]
  );

  // Supabase attendance_logs sync helper (with fallback if checkout columns haven't been migrated yet)
  const syncAttendanceRecordToSupabase = async (
    record: CheckInRecord,
    nextCheckInsMap: Record<string, CheckInRecord>
  ) => {
    if (isTestModeUnlocked || !supabaseRef.current) return;
    const { error } = await supabaseRef.current
      .from('attendance_logs')
      .upsert(record);
    if (error) {
      await supabaseRef.current.from('attendance_logs').upsert({
        id: record.id,
        work_date: record.work_date,
        staff_id: record.staff_id,
        shift_code: record.shift_code,
        checkin_time: record.checkin_time,
        status: record.status,
      });
      const checkoutBackup: Record<
        string,
        {
          early_checkin_approved?: boolean;
          checkout_time?: string;
          checkout_type?: 'REGULAR' | 'EARLY_APPROVED';
          checkout_note?: string;
        }
      > = {};
      Object.entries(nextCheckInsMap).forEach(([k, rec]) => {
        if (rec.checkout_time || rec.early_checkin_approved) {
          checkoutBackup[k] = {
            early_checkin_approved: rec.early_checkin_approved,
            checkout_time: rec.checkout_time,
            checkout_type: rec.checkout_type,
            checkout_note: rec.checkout_note,
          };
        }
      });
      await syncAppSettingToSupabase('daily_checkouts', checkoutBackup);
    }
  };

  // Staff check-in & check-out handlers
  const handleOpenStaffPinModal = (staffId: StaffId) => {
    const key = `${effectiveDate}_${staffId}`;
    const existingCheckIn = activeData.checkIns[key];
    if (
      existingCheckIn?.checkout_time ||
      activeData.adminLogs.some(
        (l) => l.work_date === effectiveDate && l.staff_id === staffId
      )
    ) {
      showToast(
        isEn
          ? 'Already checked in and checked out today.'
          : 'ลงเวลาเข้า-ออกงานของวันนี้เรียบร้อยแล้ว'
      );
      return;
    }

    setPinCheckInStaffId(staffId);
  };

  const handleConfirmStaffCheckInForId = async (
    staffId: StaffId,
    keepModalOpen = false,
    earlyApproved = false
  ) => {
    const key = `${effectiveDate}_${staffId}`;

    if (
      activeData.checkIns[key] ||
      activeData.adminLogs.some(
        (l) => l.work_date === effectiveDate && l.staff_id === staffId
      )
    ) {
      setPinCheckInStaffId(null);
      if (!keepModalOpen) setCalendarModalDate(null);
      showToast(
        isEn
          ? 'Already checked in today. Locked to prevent duplicate entries.'
          : 'ลงเวลาของวันนี้ไปแล้ว ถูกล็อกสิทธิ์ไม่สามารถกดซ้ำได้'
      );
      return;
    }

    const staff = activeStaff.find((s) => s.id === staffId);
    if (!staff) return;
    const shift = getStaffShiftForDate(staff, effectiveDate, activeData);
    if (shift.code === 'OFF') return;

    const checkInWin = getCheckInWindowStatus(shift.start, effectiveTime);
    if (!checkInWin.isOpen && !earlyApproved && checkInWin.opensAt) {
      showToast(
        isEn
          ? `Check-in opens 15 mins before shift start (${checkInWin.opensAt}). Enter today’s Admin code to unlock early check-in.`
          : `ระบบเปิดให้ลงเวลาเข้างานก่อนเริ่มกะ 15 นาที (เปิดเวลา ${checkInWin.opensAt} น.) หากฉุกเฉินกรุณาใส่รหัสผ่านรายวันจากแอดมิน`
      );
      return;
    }

    const late = isShiftLate(shift.start, effectiveTime);
    const record: CheckInRecord = {
      id: key,
      work_date: effectiveDate,
      staff_id: staffId,
      shift_code: shift.code,
      checkin_time: effectiveTime,
      status: late ? 'LATE' : 'ON_TIME',
      early_checkin_approved: earlyApproved ? true : undefined,
    };

    const nextCheckIns = { ...activeData.checkIns, [key]: record };
    updateActiveData((prev) => ({
      ...prev,
      checkIns: { ...prev.checkIns, [key]: record },
    }));
    setPinCheckInStaffId(null);
    if (!keepModalOpen) setCalendarModalDate(null);

    await syncAttendanceRecordToSupabase(record, nextCheckIns);

    const staffName = getStaffDisplayName(staff, lang);
    const timeFormatted = formatTimeUnit(effectiveTime, lang);
    const suffix = isTestModeUnlocked
      ? isEn
        ? ' [Test Mode]'
        : ' [โหมดทดสอบ]'
      : '';
    showToast(
      isEn
        ? `${staffName} checked in ${
            earlyApproved
              ? '(emergency early approved)'
              : late
              ? 'late'
              : 'on time'
          } (${timeFormatted}). Counting 8 hrs to Check Out.${suffix}`
        : earlyApproved
        ? `${staffName} ปลดล็อกเข้างานก่อนเวลาฉุกเฉินแล้ว (${timeFormatted}) เริ่มนับ 8 ชม.${suffix}`
        : late
        ? `${staffName} ลงเวลาเข้างานสาย (${timeFormatted}) เริ่มนับ 8 ชม. แล้ว${suffix}`
        : `${staffName} ลงเวลาเข้างานปกติ (${timeFormatted}) เริ่มนับ 8 ชม. แล้ว${suffix}`
    );
  };

  const handleConfirmStaffCheckOut = async (
    staffId: StaffId,
    checkoutType: 'REGULAR' | 'EARLY_APPROVED',
    keepModalOpen = false,
    checkoutNote?: string
  ) => {
    const key = `${effectiveDate}_${staffId}`;
    const existing = activeData.checkIns[key];
    if (!existing || existing.checkout_time) {
      setPinCheckInStaffId(null);
      if (!keepModalOpen) setCalendarModalDate(null);
      return;
    }

    const staff = activeStaff.find((s) => s.id === staffId);
    if (!staff) return;

    const updatedRecord: CheckInRecord = {
      ...existing,
      checkout_time: effectiveTime,
      checkout_type: checkoutType,
      checkout_note: checkoutNote?.trim() || undefined,
    };

    const nextCheckIns = { ...activeData.checkIns, [key]: updatedRecord };
    updateActiveData((prev) => ({
      ...prev,
      checkIns: { ...prev.checkIns, [key]: updatedRecord },
    }));
    setPinCheckInStaffId(null);
    if (!keepModalOpen) setCalendarModalDate(null);

    await syncAttendanceRecordToSupabase(updatedRecord, nextCheckIns);

    const staffName = getStaffDisplayName(staff, lang);
    const timeFormatted = formatTimeUnit(effectiveTime, lang);
    const suffix = isTestModeUnlocked
      ? isEn
        ? ' [Test Mode]'
        : ' [โหมดทดสอบ]'
      : '';
    showToast(
      isEn
        ? `${staffName} checked out (${timeFormatted})${
            checkoutType === 'EARLY_APPROVED' ? ' · Early Approved' : ''
          }.${suffix}`
        : `${staffName} ลงเวลาออกงานแล้ว (${timeFormatted})${
            checkoutType === 'EARLY_APPROVED' ? ' · ออกก่อนเวลา (อนุมัติแล้ว)' : ''
          }${suffix}`
    );
  };

  const handleConfirmStaffCheckIn = async (earlyApproved = false) => {
    if (!pinCheckInStaffId) return;
    await handleConfirmStaffCheckInForId(
      pinCheckInStaffId,
      false,
      earlyApproved
    );
  };

  // Admin auth & Test mode handlers
  const handleAdminLoginSuccess = () => {
    setIsAdminAuthenticated(true);
    setIsAdminLoginOpen(false);
    setCurrentView('admin');
    showToast(
      isEn ? 'Signed in to Admin mode.' : 'เข้าสู่โหมดแอดมินเรียบร้อยแล้ว'
    );
  };

  const handleLogoutAdmin = () => {
    setIsAdminAuthenticated(false);
    setIsTestModeUnlocked(false);
    setAdminSelectedDate(realTodayStr);
    setCurrentView('staff');
    showToast(isEn ? 'Signed out of Admin mode.' : 'ออกจากโหมดแอดมินแล้ว');
  };

  const handleToggleTestMode = (forceState?: boolean) => {
    if (!isAdminAuthenticated) return;
    const next =
      typeof forceState === 'boolean' ? forceState : !isTestModeUnlocked;
    setIsTestModeUnlocked(next);

    if (next) {
      const nextSimDate = simDate || realTodayStr;
      const nextSimTime = simTime || realTimeStr;
      setSimDate(nextSimDate);
      setSimTime(nextSimTime);
      setAdminSelectedDate(nextSimDate);
      showToast(
        isEn
          ? 'Test Mode unlocked (isolated from live data).'
          : 'ปลดล็อกโหมดทดสอบแล้ว (ข้อมูลแยกจากระบบจริง)'
      );
    } else {
      setAdminSelectedDate(realTodayStr);
      showToast(
        isEn
          ? 'Test Mode locked. Switched back to live data.'
          : 'ล็อกปิดโหมดทดสอบแล้ว กลับสู่โหมดใช้งานจริง'
      );
    }
  };

  const handleSelectTestDayOfWeek = (dayIdx: number) => {
    if (!isTestModeUnlocked) return;
    const chosenDate = TEST_DAY_2027_DATES[dayIdx];
    setSimDate(chosenDate);
    setAdminSelectedDate(chosenDate);
    showToast(
      isEn
        ? `Switched test date to ${getDayNameByLang(dayIdx, 'en')} (${formatThaiDate(
            chosenDate,
            'en'
          )})`
        : `เปลี่ยนวันทดสอบเป็น${getDayNameByLang(dayIdx, 'th')} (${formatThaiDate(
            chosenDate,
            'th'
          )})`
    );
  };

  // Supabase app_settings sync helper (safe if table not yet created)
  const syncAppSettingToSupabase = async (key: string, value: unknown) => {
    if (isTestModeUnlocked || !supabaseRef.current) return;
    try {
      await supabaseRef.current.from('app_settings').upsert({
        key,
        value,
        updated_at: new Date().toISOString(),
      });
    } catch {
      // Safe fallback when user hasn't created app_settings table yet
    }
  };

  // Admin daily edit handlers
  const handleSaveWorkTime = async (
    timeVal: string,
    statusVal: 'ON_TIME' | 'LATE',
    checkoutTime?: string,
    checkoutType?: 'REGULAR' | 'EARLY_APPROVED',
    checkoutNote?: string
  ) => {
    if (!editTarget) return;
    const { staffId, dateStr } = editTarget;
    const staff = activeStaff.find((s) => s.id === staffId);
    if (!staff) return;
    const shift = getStaffShiftForDate(staff, dateStr, activeData);
    const key = `${dateStr}_${staffId}`;

    const record: CheckInRecord = {
      id: key,
      work_date: dateStr,
      staff_id: staffId,
      shift_code: shift.code,
      checkin_time: timeVal,
      status: statusVal,
      checkout_time: checkoutTime || undefined,
      checkout_type: checkoutTime ? checkoutType || 'REGULAR' : undefined,
      checkout_note: checkoutTime ? checkoutNote?.trim() || undefined : undefined,
    };

    const nextCheckIns = { ...activeData.checkIns, [key]: record };
    updateActiveData((prev) => ({
      ...prev,
      adminLogs: prev.adminLogs.filter(
        (l) => !(l.work_date === dateStr && l.staff_id === staffId)
      ),
      checkIns: { ...prev.checkIns, [key]: record },
    }));
    setEditTarget(null);

    if (!isTestModeUnlocked && supabaseRef.current) {
      await supabaseRef.current
        .from('leave_records')
        .delete()
        .match({ work_date: dateStr, staff_id: staffId });
      await syncAttendanceRecordToSupabase(record, nextCheckIns);
    }

    const staffName = getStaffDisplayName(staff, lang);
    showToast(
      isEn
        ? `Saved work time for ${staffName}.`
        : `บันทึกเวลาเข้า-ออกงานของ ${staffName} เรียบร้อยแล้ว`
    );
  };

  const handleRegenerateDailyCode = async (dateStr: string) => {
    const currentCode = getDailyEarlyLeaveCode(dateStr, activeData);
    const newCode = generateRandomDailyCode(currentCode);
    const nextDailyCodes = {
      ...(activeData.dailyEarlyCodes || {}),
      [dateStr]: newCode,
    };
    updateActiveData((prev) => ({
      ...prev,
      dailyEarlyCodes: {
        ...(prev.dailyEarlyCodes || {}),
        [dateStr]: newCode,
      },
    }));
    await syncAppSettingToSupabase('daily_early_codes', nextDailyCodes);
    showToast(
      isEn
        ? `Generated new daily early check-out code: ${newCode}`
        : `สุ่มรหัสผ่านรายวันใหม่เรียบร้อย: ${newCode}`
    );
  };

  const handleSaveLeaveRecord = async (
    leaveType: LeaveTypeId,
    note: string
  ) => {
    if (!editTarget) return;
    const { staffId, dateStr } = editTarget;
    const staff = activeStaff.find((s) => s.id === staffId);
    if (!staff) return;
    const shift = getStaffShiftForDate(staff, dateStr, activeData);
    const key = `${dateStr}_${staffId}`;

    const leaveRecord: LeaveRecord = {
      id: key,
      work_date: dateStr,
      staff_id: staffId,
      shift_code: shift.code,
      leave_type: leaveType,
      note,
    };

    updateActiveData((prev) => {
      const nextCheckIns = { ...prev.checkIns };
      delete nextCheckIns[key];
      return {
        ...prev,
        checkIns: nextCheckIns,
        adminLogs: [
          ...prev.adminLogs.filter(
            (l) => !(l.work_date === dateStr && l.staff_id === staffId)
          ),
          leaveRecord,
        ],
      };
    });
    setEditTarget(null);

    if (!isTestModeUnlocked && supabaseRef.current) {
      await supabaseRef.current
        .from('attendance_logs')
        .delete()
        .match({ work_date: dateStr, staff_id: staffId });
      await supabaseRef.current.from('leave_records').upsert(leaveRecord);
    }

    const staffName = getStaffDisplayName(staff, lang);
    showToast(
      isEn
        ? `Saved leave log for ${staffName}.`
        : `บันทึกสรุปวันหยุดของ ${staffName} เรียบร้อยแล้ว`
    );
  };

  const handleDeleteDayRecord = async () => {
    if (!editTarget) return;
    const { staffId, dateStr } = editTarget;
    const staff = activeStaff.find((s) => s.id === staffId);
    if (!staff) return;
    const key = `${dateStr}_${staffId}`;

    updateActiveData((prev) => {
      const nextCheckIns = { ...prev.checkIns };
      delete nextCheckIns[key];
      return {
        ...prev,
        checkIns: nextCheckIns,
        adminLogs: prev.adminLogs.filter(
          (l) => !(l.work_date === dateStr && l.staff_id === staffId)
        ),
      };
    });
    setEditTarget(null);

    if (!isTestModeUnlocked && supabaseRef.current) {
      await supabaseRef.current
        .from('attendance_logs')
        .delete()
        .match({ work_date: dateStr, staff_id: staffId });
      await supabaseRef.current
        .from('leave_records')
        .delete()
        .match({ work_date: dateStr, staff_id: staffId });
    }

    const staffName = getStaffDisplayName(staff, lang);
    showToast(
      isEn
        ? `Unlocked & cleared record for ${staffName}.`
        : `ปลดล็อกและล้างข้อมูลวันที่เลือกของ ${staffName} เรียบร้อยแล้ว`
    );
  };

  const syncStaffQuotaRowToSupabase = async (
    staffId: StaffId,
    quotaDays: number,
    staffPin: string,
    leaveAdjustments?: Partial<Record<EditableLeaveCategory, number>>
  ) => {
    if (isTestModeUnlocked || !supabaseRef.current) return;
    const { error } = await supabaseRef.current.from('staff_quotas').upsert({
      staff_id: staffId,
      quota_days: quotaDays,
      staff_pin: staffPin,
      leave_adjustments: leaveAdjustments || {},
    });
    if (error) {
      await supabaseRef.current.from('staff_quotas').upsert({
        staff_id: staffId,
        quota_days: quotaDays,
        staff_pin: staffPin,
      });
    }
  };

  // Policy Banner & Staff Management handlers
  const handleSavePolicyBanner = async (banner: PolicyBannerContent) => {
    updateActiveData((prev) => ({
      ...prev,
      policyBanner: banner,
    }));
    setIsPolicyBannerModalOpen(false);
    await syncAppSettingToSupabase('policy_banner', banner);
    showToast(
      isEn
        ? 'Updated home policy banner.'
        : 'บันทึกข้อความรายละเอียดหน้าแรกเรียบร้อยแล้ว'
    );
  };

  const handleSaveStaffMember = async (
    member: StaffMember,
    pin: string,
    quota: number,
    isEdit: boolean
  ) => {
    const currentList = getActiveStaffList(activeData);
    const nextList = isEdit
      ? currentList.map((s) => (s.id === member.id ? member : s))
      : [...currentList, member];

    updateActiveData((prev) => ({
      ...prev,
      staffMembers: nextList,
      quotas: { ...prev.quotas, [member.id]: quota },
      staffPins: { ...prev.staffPins, [member.id]: pin },
    }));

    setIsStaffModalOpen(false);
    setEditingStaffMember(null);

    await syncStaffQuotaRowToSupabase(
      member.id,
      quota,
      pin,
      activeData.leaveAdjustments?.[member.id]
    );
    await syncAppSettingToSupabase('staff_members', nextList);

    const displayName = getStaffDisplayName(member, lang);
    showToast(
      isEdit
        ? isEn
          ? `Updated staff profile for ${displayName}.`
          : `อัปเดตข้อมูลพนักงาน ${displayName} เรียบร้อยแล้ว`
        : isEn
        ? `Added new staff member: ${displayName}.`
        : `เพิ่มพนักงานใหม่ "${displayName}" เรียบร้อยแล้ว`
    );
  };

  const handleConfirmDeleteStaff = async (staffId: StaffId) => {
    const currentList = getActiveStaffList(activeData);
    if (currentList.length <= 1) {
      setPromptDialog(null);
      showToast(
        isEn
          ? 'Cannot delete the last remaining staff member.'
          : 'ไม่สามารถลบพนักงานคนสุดท้ายในระบบได้'
      );
      return;
    }

    const removed = currentList.find((s) => s.id === staffId);
    const nextList = currentList.filter((s) => s.id !== staffId);

    updateActiveData((prev) => ({
      ...prev,
      staffMembers: nextList,
    }));
    setPromptDialog(null);

    await syncAppSettingToSupabase('staff_members', nextList);

    const displayName = removed ? getStaffDisplayName(removed, lang) : staffId;
    showToast(
      isEn
        ? `Removed ${displayName} from staff roster.`
        : `ลบรายชื่อ ${displayName} ออกจากระบบแล้ว`
    );
  };

  // Quota & Staff PIN & Leave Stat prompts
  const handleConfirmQuota = async (staffId: StaffId, newQuota: number) => {
    const staff = activeStaff.find((s) => s.id === staffId);
    updateActiveData((prev) => ({
      ...prev,
      quotas: { ...prev.quotas, [staffId]: newQuota },
    }));
    setPromptDialog(null);

    await syncStaffQuotaRowToSupabase(
      staffId,
      newQuota,
      getStaffPin(activeData, staffId),
      activeData.leaveAdjustments?.[staffId]
    );
    if (staff) {
      const staffName = getStaffDisplayName(staff, lang);
      showToast(
        isEn
          ? `Updated ${staffName}'s annual quota to ${newQuota} days.`
          : `อัปเดตโควตาของ ${staffName} เป็น ${newQuota} วันแล้ว`
      );
    }
  };

  const handleConfirmStaffPin = async (
    staffId: StaffId,
    newPin: string,
    hidePinInToast = false
  ) => {
    if (newPin.length < 4 || !/^\d+$/.test(newPin)) {
      showToast(
        isEn
          ? 'PIN must be at least 4 digits (numbers only).'
          : 'กรุณากรอกรหัส PIN เป็นตัวเลขอย่างน้อย 4 หลัก'
      );
      return;
    }
    const staff = activeStaff.find((s) => s.id === staffId);
    updateActiveData((prev) => ({
      ...prev,
      staffPins: { ...prev.staffPins, [staffId]: newPin },
    }));
    setPromptDialog(null);
    setChangePinModalState({ isOpen: false, initialStaffId: null });

    await syncStaffQuotaRowToSupabase(
      staffId,
      activeData.quotas[staffId] ?? (staff?.defaultQuota || 30),
      newPin,
      activeData.leaveAdjustments?.[staffId]
    );
    if (staff) {
      const staffName = getStaffDisplayName(staff, lang);
      showToast(
        hidePinInToast
          ? isEn
            ? `Updated 4-digit PIN for ${staffName}.`
            : `เปลี่ยนรหัสผ่าน 4 หลักของ ${staffName} เรียบร้อยแล้ว`
          : isEn
          ? `Updated personal PIN for ${staffName} to ${newPin}.`
          : `เปลี่ยนรหัส PIN ส่วนตัวของ ${staffName} เป็น ${newPin} แล้ว`
      );
    }
  };

  const handleConfirmLeaveStat = async (
    staffId: StaffId,
    category: EditableLeaveCategory,
    targetTotal: number
  ) => {
    const staff = activeStaff.find((s) => s.id === staffId);
    const logCount = getStaffLeaveLogCount(activeData, staffId, category, 2027);
    const adjustment = targetTotal - logCount;
    const nextStaffAdjustments = {
      ...(activeData.leaveAdjustments?.[staffId] || {}),
      [category]: adjustment,
    };

    updateActiveData((prev) => ({
      ...prev,
      leaveAdjustments: {
        ...(prev.leaveAdjustments || {}),
        [staffId]: {
          ...(prev.leaveAdjustments?.[staffId] || {}),
          [category]: adjustment,
        },
      },
    }));
    setPromptDialog(null);

    await syncStaffQuotaRowToSupabase(
      staffId,
      activeData.quotas[staffId] ?? (staff?.defaultQuota || 30),
      getStaffPin(activeData, staffId),
      nextStaffAdjustments
    );
    if (staff) {
      const staffName = getStaffDisplayName(staff, lang);
      const catLabel = getLeaveTypeText(category, lang).shortLabel;
      showToast(
        isEn
          ? `Updated ${catLabel} for ${staffName} to ${targetTotal} days.`
          : `อัปเดต${catLabel} ของ ${staffName} เป็น ${targetTotal} วันแล้ว`
      );
    }
  };

  const handleSaveScheduleEvent = async (
    eventData: Omit<ScheduleEvent, 'id'>,
    existingId?: string
  ) => {
    const id = existingId || `ev_${Date.now()}`;
    const savedEvent: ScheduleEvent = { id, ...eventData };

    updateActiveData((prev) => {
      const list = prev.scheduleEvents || [];
      const exists = list.some((item) => item.id === id);
      const nextList = exists
        ? list.map((item) => (item.id === id ? savedEvent : item))
        : [...list, savedEvent];
      return { ...prev, scheduleEvents: nextList };
    });

    setIsScheduleModalOpen(false);
    setEditingScheduleEvent(null);

    if (!isTestModeUnlocked && supabaseRef.current) {
      await supabaseRef.current.from('schedule_events').upsert(savedEvent);
    }

    showToast(
      existingId
        ? isEn
          ? `Updated schedule "${savedEvent.title}".`
          : `อัปเดตกำหนดการ "${savedEvent.title}" แล้ว`
        : isEn
        ? `Added schedule "${savedEvent.title}".`
        : `เพิ่มกำหนดการ "${savedEvent.title}" แล้ว`
    );
  };

  const handleDeleteScheduleEvent = async (id: string) => {
    updateActiveData((prev) => ({
      ...prev,
      scheduleEvents: (prev.scheduleEvents || []).filter(
        (item) => item.id !== id
      ),
    }));

    setIsScheduleModalOpen(false);
    setEditingScheduleEvent(null);

    if (!isTestModeUnlocked && supabaseRef.current) {
      await supabaseRef.current
        .from('schedule_events')
        .delete()
        .match({ id });
    }

    showToast(
      isEn
        ? 'Deleted advance schedule item.'
        : 'ลบกำหนดการล่วงหน้าเรียบร้อยแล้ว'
    );
  };

  // Advance Leave Request handlers
  const handleSubmitAdvanceLeaveRequests = async (
    payloads: Array<Omit<LeaveRequest, 'id' | 'status' | 'created_at'>>
  ) => {
    if (payloads.length === 0) return;
    const baseTime = Date.now();
    const createdAt = `${effectiveDate}T${effectiveTime}:00`;
    const newReqs: LeaveRequest[] = payloads.map((payload, idx) => ({
      id: `req_${baseTime}_${idx}`,
      ...payload,
      status: 'PENDING',
      created_at: createdAt,
    }));

    updateActiveData((prev) => ({
      ...prev,
      leaveRequests: [...newReqs, ...(prev.leaveRequests || [])],
    }));
    setIsAdvanceLeaveOpen(false);

    if (!isTestModeUnlocked && supabaseRef.current) {
      await supabaseRef.current.from('leave_requests').upsert(newReqs);
    }

    const staff = activeStaff.find((s) => s.id === payloads[0].staff_id);
    const totalDays = staff
      ? payloads.reduce(
          (sum, p) =>
            sum +
            enumerateDateRange(p.start_date, p.end_date).filter(
              (d) => getStaffShiftForDate(staff, d, activeData).code !== 'OFF'
            ).length,
          0
        )
      : payloads.length;
    const leadDays = getDaysBetween(effectiveDate, payloads[0].start_date);
    const staffName = staff
      ? getStaffDisplayName(staff, lang)
      : payloads[0].staff_id;
    showToast(
      isEn
        ? `Submitted advance leave for ${staffName} (${totalDays} work days, ${leadDays} days notice). Awaiting Admin approval.`
        : `ส่งคำขอแจ้งลาล่วงหน้าของ ${staffName} จำนวน ${totalDays} วัน (แจ้งล่วงหน้า ${leadDays} วัน) เรียบร้อยแล้ว (รอแอดมินอนุมัติ)`
    );
  };

  const handleApproveLeaveRequest = async (req: LeaveRequest) => {
    const staff = activeStaff.find((s) => s.id === req.staff_id);
    if (!staff) return;

    const allDates = enumerateDateRange(req.start_date, req.end_date);
    const createdLeaveRecords: LeaveRecord[] = [];
    const checkInKeysToRemove: string[] = [];

    allDates.forEach((dateStr) => {
      const shift = getStaffShiftForDate(staff, dateStr, activeData);
      if (shift.code === 'OFF') return; // Weekly off days do not deduct or require leave record
      const key = `${dateStr}_${staff.id}`;
      checkInKeysToRemove.push(key);
      createdLeaveRecords.push({
        id: key,
        work_date: dateStr,
        staff_id: staff.id,
        shift_code: shift.code,
        leave_type: req.leave_type,
        note: req.note
          ? isEn
            ? `Advance leave (Approved): ${req.note}`
            : `ลาล่วงหน้า (อนุมัติ): ${req.note}`
          : isEn
          ? 'Advance leave (Approved)'
          : 'แจ้งลาล่วงหน้า (อนุมัติแล้ว)',
      });
    });

    const reviewedAt = new Date().toISOString();
    const updatedReq: LeaveRequest = {
      ...req,
      status: 'APPROVED',
      reviewed_at: reviewedAt,
    };

    updateActiveData((prev) => {
      const nextCheckIns = { ...prev.checkIns };
      checkInKeysToRemove.forEach((k) => {
        delete nextCheckIns[k];
      });
      const coveredDates = new Set(createdLeaveRecords.map((r) => r.work_date));
      const remainingLogs = prev.adminLogs.filter(
        (l) => !(l.staff_id === staff.id && coveredDates.has(l.work_date))
      );
      return {
        ...prev,
        checkIns: nextCheckIns,
        adminLogs: [...remainingLogs, ...createdLeaveRecords],
        leaveRequests: (prev.leaveRequests || []).map((item) =>
          item.id === req.id ? updatedReq : item
        ),
      };
    });

    if (!isTestModeUnlocked && supabaseRef.current) {
      await supabaseRef.current.from('leave_requests').upsert(updatedReq);
      if (createdLeaveRecords.length > 0) {
        await supabaseRef.current
          .from('attendance_logs')
          .delete()
          .in(
            'id',
            createdLeaveRecords.map((r) => r.id)
          );
        await supabaseRef.current
          .from('leave_records')
          .upsert(createdLeaveRecords);
      }
    }

    const staffName = getStaffDisplayName(staff, lang);
    showToast(
      isEn
        ? `Approved leave request for ${staffName} (${createdLeaveRecords.length} work days).`
        : `อนุมัติคำขอลาของ ${staffName} แล้ว (${createdLeaveRecords.length} วันทำงาน)`
    );
  };

  const handleRejectLeaveRequest = async (req: LeaveRequest) => {
    const staff = activeStaff.find((s) => s.id === req.staff_id);
    const updatedReq: LeaveRequest = {
      ...req,
      status: 'REJECTED',
      reviewed_at: new Date().toISOString(),
    };

    updateActiveData((prev) => ({
      ...prev,
      leaveRequests: (prev.leaveRequests || []).map((item) =>
        item.id === req.id ? updatedReq : item
      ),
    }));

    if (!isTestModeUnlocked && supabaseRef.current) {
      await supabaseRef.current.from('leave_requests').upsert(updatedReq);
    }

    const staffName = staff ? getStaffDisplayName(staff, lang) : req.staff_id;
    showToast(
      isEn
        ? `Rejected leave request for ${staffName}.`
        : `ไม่อนุมัติคำขอลาของ ${staffName} แล้ว`
    );
  };

  const handleDeleteLeaveRequest = async (id: string) => {
    updateActiveData((prev) => ({
      ...prev,
      leaveRequests: (prev.leaveRequests || []).filter(
        (item) => item.id !== id
      ),
    }));

    if (!isTestModeUnlocked && supabaseRef.current) {
      await supabaseRef.current
        .from('leave_requests')
        .delete()
        .match({ id });
    }

    showToast(
      isEn
        ? 'Deleted advance leave request.'
        : 'ลบรายการคำขอลาล่วงหน้าเรียบร้อยแล้ว'
    );
  };

  const handleConfirmResetTest = () => {
    const empty = createDefaultDataObj();
    setTestData(empty);
    saveStorageData(TEST_DATA_KEY, empty);
    setPromptDialog(null);
    showToast(
      isEn
        ? 'Cleared all Test Mode data.'
        : 'ล้างข้อมูลในโหมดทดสอบทั้งหมดเรียบร้อยแล้ว'
    );
  };

  // History Backup, Clear & Restore handlers
  const activeBackup = isTestModeUnlocked ? testBackup : liveBackup;

  const syncFullHistoryStateToSupabase = async (
    nextData: AppDataState,
    syncRosterAndEvents: boolean
  ) => {
    if (isTestModeUnlocked || !supabaseRef.current) return;
    const client = supabaseRef.current;
    try {
      await client.from('attendance_logs').delete().neq('id', '__none__');
      const checkInList = Object.values(nextData.checkIns || {});
      if (checkInList.length > 0) {
        const { error } = await client
          .from('attendance_logs')
          .upsert(checkInList);
        if (error) {
          await client.from('attendance_logs').upsert(
            checkInList.map((r) => ({
              id: r.id,
              work_date: r.work_date,
              staff_id: r.staff_id,
              shift_code: r.shift_code,
              checkin_time: r.checkin_time,
              status: r.status,
            }))
          );
        }
        const checkoutBackup: Record<
          string,
          {
            early_checkin_approved?: boolean;
            checkout_time?: string;
            checkout_type?: 'REGULAR' | 'EARLY_APPROVED';
            checkout_note?: string;
          }
        > = {};
        Object.entries(nextData.checkIns || {}).forEach(([k, rec]) => {
          if (rec.checkout_time || rec.early_checkin_approved) {
            checkoutBackup[k] = {
              early_checkin_approved: rec.early_checkin_approved,
              checkout_time: rec.checkout_time,
              checkout_type: rec.checkout_type,
              checkout_note: rec.checkout_note,
            };
          }
        });
        await syncAppSettingToSupabase('daily_checkouts', checkoutBackup);
      } else {
        await syncAppSettingToSupabase('daily_checkouts', {});
      }

      await client.from('leave_records').delete().neq('id', '__none__');
      if (nextData.adminLogs && nextData.adminLogs.length > 0) {
        await client.from('leave_records').upsert(nextData.adminLogs);
      }

      await client.from('leave_requests').delete().neq('id', '__none__');
      if (nextData.leaveRequests && nextData.leaveRequests.length > 0) {
        await client.from('leave_requests').upsert(nextData.leaveRequests);
      }

      if (syncRosterAndEvents) {
        await client.from('staff_quotas').delete().neq('staff_id', '__none__');
      }
      const staffList = getActiveStaffList(nextData);
      await Promise.all(
        staffList.map((s) =>
          syncStaffQuotaRowToSupabase(
            s.id,
            nextData.quotas[s.id] ?? s.defaultQuota ?? 30,
            getStaffPin(nextData, s.id),
            nextData.leaveAdjustments?.[s.id]
          )
        )
      );

      await syncAppSettingToSupabase(
        'daily_early_codes',
        nextData.dailyEarlyCodes || {}
      );

      if (syncRosterAndEvents) {
        await client.from('schedule_events').delete().neq('id', '__none__');
        if (nextData.scheduleEvents && nextData.scheduleEvents.length > 0) {
          await client.from('schedule_events').upsert(nextData.scheduleEvents);
        }
        await syncAppSettingToSupabase(
          'staff_members',
          nextData.staffMembers || staffList
        );
        if (nextData.policyBanner) {
          await syncAppSettingToSupabase('policy_banner', nextData.policyBanner);
        }
      }
    } catch {
      // Local state already updated safely
    }
  };

  const handleSaveHistoryBackupNow = () => {
    const backupKey = isTestModeUnlocked
      ? TEST_HISTORY_BACKUP_KEY
      : LIVE_HISTORY_BACKUP_KEY;
    const snapshot = saveHistoryBackup(backupKey, activeData);
    if (isTestModeUnlocked) {
      setTestBackup(snapshot);
    } else {
      setLiveBackup(snapshot);
    }
    showToast(
      isEn
        ? 'Saved history backup snapshot.'
        : 'สำรองประวัติข้อมูลเรียบร้อยแล้ว'
    );
  };

  const handleClearHistory = async (includeRosterAndEvents: boolean) => {
    const backupKey = isTestModeUnlocked
      ? TEST_HISTORY_BACKUP_KEY
      : LIVE_HISTORY_BACKUP_KEY;
    const snapshot = saveHistoryBackup(backupKey, activeData);
    if (isTestModeUnlocked) {
      setTestBackup(snapshot);
    } else {
      setLiveBackup(snapshot);
    }

    let nextData: AppDataState;
    if (includeRosterAndEvents) {
      nextData = createDefaultDataObj();
    } else {
      const currentStaff = getActiveStaffList(activeData);
      const resetQuotas: Record<string, number> = {};
      currentStaff.forEach((s) => {
        resetQuotas[s.id] = s.defaultQuota || 30;
      });
      nextData = {
        ...activeData,
        quotas: resetQuotas,
        checkIns: {},
        adminLogs: [],
        leaveAdjustments: {},
        leaveRequests: [],
        dailyEarlyCodes: {},
      };
    }

    if (isTestModeUnlocked) {
      setTestData(nextData);
      saveStorageData(TEST_DATA_KEY, nextData);
    } else {
      setLiveData(nextData);
      saveStorageData(LIVE_DATA_KEY, nextData);
    }

    setIsHistoryResetModalOpen(false);
    await syncFullHistoryStateToSupabase(nextData, includeRosterAndEvents);

    showToast(
      isEn
        ? 'Cleared history & reset quotas (backup saved automatically).'
        : 'ล้างค่าประวัติและคืนค่าโควตาเรียบร้อยแล้ว (สำรองข้อมูลเดิมไว้ให้แล้ว)'
    );
  };

  const handleRestoreHistory = async () => {
    if (!activeBackup) return;
    const restored = JSON.parse(
      JSON.stringify(activeBackup.data)
    ) as AppDataState;

    if (isTestModeUnlocked) {
      setTestData(restored);
      saveStorageData(TEST_DATA_KEY, restored);
    } else {
      setLiveData(restored);
      saveStorageData(LIVE_DATA_KEY, restored);
    }

    setIsHistoryResetModalOpen(false);
    await syncFullHistoryStateToSupabase(restored, true);

    showToast(
      isEn
        ? 'Restored history from saved backup.'
        : 'คืนค่าประวัติจากข้อมูลสำรองเรียบร้อยแล้ว'
    );
  };

  // Supabase & Admin PIN config
  const handleSaveSupabase = (url: string, key: string) => {
    if (!url || !key) {
      showToast(
        isEn
          ? 'Please enter both Supabase URL and Anon Key.'
          : 'กรุณากรอกทั้ง Supabase URL และ Anon Key'
      );
      return;
    }
    const nextConfig: AppConfig = { ...config, supabaseUrl: url, supabaseKey: key };
    setConfig(nextConfig);
    saveConfig(nextConfig);
    setIsSupabaseModalOpen(false);
    showToast(
      isEn
        ? 'Saved configuration and connecting to Supabase...'
        : 'บันทึกค่าและกำลังเชื่อมต่อ Supabase...'
    );
  };

  const handleDisconnectSupabase = () => {
    const nextConfig: AppConfig = { ...config, supabaseUrl: '', supabaseKey: '' };
    setConfig(nextConfig);
    saveConfig(nextConfig);
    setIsSupabaseModalOpen(false);
    showToast(
      isEn
        ? 'Disconnected from Supabase (using Local Storage).'
        : 'ตัดการเชื่อมต่อ Supabase แล้ว (ใช้งานแบบ Local Storage)'
    );
  };

  const handleUpdateAdminPin = (newPin: string) => {
    if (newPin.length < 4) {
      showToast(
        isEn
          ? 'PIN must be at least 4 characters.'
          : 'กรุณากำหนดรหัส PIN อย่างน้อย 4 หลัก'
      );
      return;
    }
    const nextConfig: AppConfig = { ...config, adminPin: newPin };
    setConfig(nextConfig);
    saveConfig(nextConfig);
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(nextConfig));
    showToast(
      isEn
        ? 'Updated Admin PIN.'
        : 'เปลี่ยนรหัสผ่าน PIN แอดมินเรียบร้อยแล้ว'
    );
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SQL_SCRIPT);
      showToast(
        isEn
          ? 'Copied SQL script to clipboard.'
          : 'คัดลอกโค้ด SQL เรียบร้อย นำไปวางใน Supabase ได้เลย'
      );
    } catch {
      showToast(
        isEn
          ? 'Unable to copy automatically. Please copy from the code box.'
          : 'ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาคัดลอกจากกล่องโค้ด'
      );
    }
  };

  // Modal targets
  const pinModalStaff = pinCheckInStaffId
    ? activeStaff.find((s) => s.id === pinCheckInStaffId) || null
    : null;
  const pinModalEffective = pinModalStaff
    ? getStaffEffectiveShift(pinModalStaff, effectiveDate, activeData)
    : null;
  const pinModalShift = pinModalEffective?.shift || null;

  const editModalStaff = editTarget
    ? activeStaff.find((s) => s.id === editTarget.staffId) || null
    : null;
  const editModalShift =
    editModalStaff && editTarget
      ? getStaffShiftForDate(editModalStaff, editTarget.dateStr, activeData)
      : null;

  const thaiDateText = formatThaiDate(effectiveDate, lang);
  const clockText = isTestModeUnlocked
    ? formatTimeUnit(effectiveTime, lang)
    : formatTimeUnit(`${effectiveTime}:${liveSeconds}`, lang);

  return (
    <div id="top" className="min-h-screen flex flex-col bg-gradient-to-b from-[#FFF8FB] via-[#FCF9FE] to-[#F7FBFF] text-slate-900 pb-14">
      {isAdminAuthenticated && isTestModeUnlocked && (
        <TestModeBar
          simDate={simDate}
          simTime={simTime}
          onSelectDayOfWeek={handleSelectTestDayOfWeek}
          onChangeSimDate={(val) => {
            if (val) {
              setSimDate(val);
              setAdminSelectedDate(val);
            }
          }}
          onChangeSimTime={(val) => {
            if (val) setSimTime(val);
          }}
          onApplyPresetTime={(timeStr) => {
            setSimTime(timeStr);
            showToast(
              isEn
                ? `Set test time to ${timeStr}.`
                : `ตั้งเวลาทดสอบเป็น ${timeStr} น.`
            );
          }}
          onResetTestData={() => setPromptDialog({ type: 'RESET_TEST' })}
          onLockTestMode={() => handleToggleTestMode(false)}
        />
      )}

      <TopBar
        thaiDateText={thaiDateText}
        clockText={clockText}
        isAdminAuthenticated={isAdminAuthenticated}
        isTestModeUnlocked={isTestModeUnlocked}
        currentView={currentView}
        adminSelectedDate={adminSelectedDate}
        pendingCount={pendingCount}
        pendingLeaveRequestsCount={pendingLeaveRequestsCount}
        onOpenAdminLogin={() => setIsAdminLoginOpen(true)}
        onLogoutAdmin={handleLogoutAdmin}
        onSwitchView={(view) => setCurrentView(view)}
        onToggleTestMode={() => handleToggleTestMode()}
        onChangeAdminDate={(dateStr) => {
          if (dateStr) setAdminSelectedDate(dateStr);
        }}
        onResetAdminDateToday={() => setAdminSelectedDate(effectiveDate)}
        onOpenSupabaseModal={() => setIsSupabaseModalOpen(true)}
        onOpenWeeklySchedule={() => setIsWeeklyScheduleOpen(true)}
        onOpenAdvanceLeave={() => setIsAdvanceLeaveOpen(true)}
        onOpenAddStaffModal={() => {
          setEditingStaffMember(null);
          setIsStaffModalOpen(true);
        }}
        onEditPolicyBanner={() => setIsPolicyBannerModalOpen(true)}
        onOpenChangeStaffPin={() =>
          setChangePinModalState({ isOpen: true, initialStaffId: null })
        }
        onOpenHistoryResetModal={() => setIsHistoryResetModalOpen(true)}
      />

      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-5 sm:pt-7 flex-1">
        {currentView === 'staff' || !isAdminAuthenticated ? (
          <StaffView
            effectiveDate={effectiveDate}
            effectiveTime={effectiveTime}
            isAdminAuthenticated={isAdminAuthenticated}
            data={activeData}
            onOpenStaffPinModal={handleOpenStaffPinModal}
            onPressCalendarDate={(dateStr) => setCalendarModalDate(dateStr)}
            onQuickAddScheduleForDate={(dateStr) => {
              setEditingScheduleEvent(null);
              setScheduleDefaultDate(dateStr);
              setIsScheduleModalOpen(true);
            }}
            onEditPolicyBanner={() => setIsPolicyBannerModalOpen(true)}
            onOpenChangeStaffPin={() =>
              setChangePinModalState({ isOpen: true, initialStaffId: null })
            }
            onOpenAddStaffModal={() => {
              setEditingStaffMember(null);
              setIsStaffModalOpen(true);
            }}
          />
        ) : (
          <AdminView
            adminDate={adminSelectedDate}
            effectiveTodayDate={effectiveDate}
            effectiveTime={effectiveTime}
            isTestModeUnlocked={isTestModeUnlocked}
            data={activeData}
            onOpenAdminEditModal={(staffId, dateStr) =>
              setEditTarget({ staffId, dateStr })
            }
            onPromptEditQuota={(staffId) => {
              const staff = activeStaff.find((s) => s.id === staffId);
              if (!staff) return;
              setPromptDialog({
                type: 'QUOTA',
                staff,
                currentQuota: activeData.quotas[staffId] ?? staff.defaultQuota,
              });
            }}
            onPromptEditStaffPin={(staffId) => {
              const staff = activeStaff.find((s) => s.id === staffId);
              if (!staff) return;
              setPromptDialog({
                type: 'STAFF_PIN',
                staff,
                currentPin: getStaffPin(activeData, staffId),
              });
            }}
            onPromptEditLeaveStat={(staffId, category) => {
              const staff = activeStaff.find((s) => s.id === staffId);
              if (!staff) return;
              setPromptDialog({
                type: 'LEAVE_STAT',
                staff,
                category,
                currentTotal: getStaffLeaveStatCount(
                  activeData,
                  staffId,
                  category,
                  2027
                ),
                logCount: getStaffLeaveLogCount(activeData, staffId, category, 2027),
              });
            }}
            onOpenAddScheduleEvent={() => {
              setEditingScheduleEvent(null);
              setScheduleDefaultDate(adminSelectedDate || effectiveDate);
              setIsScheduleModalOpen(true);
            }}
            onOpenEditScheduleEvent={(ev) => {
              setEditingScheduleEvent(ev);
              setIsScheduleModalOpen(true);
            }}
            onDeleteScheduleEvent={handleDeleteScheduleEvent}
            onApproveLeaveRequest={handleApproveLeaveRequest}
            onRejectLeaveRequest={handleRejectLeaveRequest}
            onDeleteLeaveRequest={handleDeleteLeaveRequest}
            onSavePolicyBanner={handleSavePolicyBanner}
            onOpenAddStaffModal={() => {
              setEditingStaffMember(null);
              setIsStaffModalOpen(true);
            }}
            onOpenEditStaffModal={(staff) => {
              setEditingStaffMember(staff);
              setIsStaffModalOpen(true);
            }}
            onPromptDeleteStaff={(staff) =>
              setPromptDialog({ type: 'DELETE_STAFF', staff })
            }
            onRegenerateDailyCode={handleRegenerateDailyCode}
            onOpenHistoryResetModal={() => setIsHistoryResetModalOpen(true)}
            onExportCSV={() => {
              exportAttendanceToCSV(
                activeData,
                isTestModeUnlocked,
                effectiveDate,
                2027,
                lang
              );
              showToast(
                isEn
                  ? 'Downloaded Excel (CSV) report.'
                  : 'ดาวน์โหลดไฟล์ Excel (CSV) สำเร็จ'
              );
            }}
          />
        )}
      </main>

      {/* Modals */}
      <StaffPinModal
        staff={pinModalStaff}
        shift={pinModalShift}
        replacedForStaff={pinModalEffective?.replacedForStaff || null}
        originalShift={pinModalEffective?.originalShift || null}
        existingCheckIn={
          pinModalStaff
            ? activeData.checkIns[`${effectiveDate}_${pinModalStaff.id}`]
            : undefined
        }
        effectiveDate={effectiveDate}
        currentTime={effectiveTime}
        expectedPin={
          pinModalStaff ? getStaffPin(activeData, pinModalStaff.id) : ''
        }
        expectedDailyEarlyCode={getDailyEarlyLeaveCode(effectiveDate, activeData)}
        isTestModeUnlocked={isTestModeUnlocked}
        onClose={() => setPinCheckInStaffId(null)}
        onConfirmCheckIn={handleConfirmStaffCheckIn}
        onConfirmCheckOut={(checkoutType, checkoutNote) => {
          if (pinCheckInStaffId) {
            void handleConfirmStaffCheckOut(
              pinCheckInStaffId,
              checkoutType,
              false,
              checkoutNote
            );
          }
        }}
      />

      <AdminLoginModal
        isOpen={isAdminLoginOpen}
        expectedPin={config.adminPin}
        onClose={() => setIsAdminLoginOpen(false)}
        onSuccess={handleAdminLoginSuccess}
      />

      <AdminEditModal
        staff={editModalStaff}
        dateStr={editTarget?.dateStr || null}
        shift={editModalShift}
        existingCheckIn={
          editTarget
            ? activeData.checkIns[`${editTarget.dateStr}_${editTarget.staffId}`]
            : undefined
        }
        existingLeave={
          editTarget
            ? activeData.adminLogs.find(
                (l) =>
                  l.work_date === editTarget.dateStr &&
                  l.staff_id === editTarget.staffId
              )
            : undefined
        }
        onClose={() => setEditTarget(null)}
        onSaveWorkTime={handleSaveWorkTime}
        onSaveLeaveRecord={handleSaveLeaveRecord}
        onDeleteDayRecord={handleDeleteDayRecord}
      />

      <SupabaseModal
        isOpen={isSupabaseModalOpen}
        config={config}
        onClose={() => setIsSupabaseModalOpen(false)}
        onSaveSupabase={handleSaveSupabase}
        onDisconnectSupabase={handleDisconnectSupabase}
        onUpdateAdminPin={handleUpdateAdminPin}
        onCopySql={handleCopySql}
      />

      <PromptDialog
        dialog={promptDialog}
        onClose={() => setPromptDialog(null)}
        onConfirmQuota={handleConfirmQuota}
        onConfirmStaffPin={handleConfirmStaffPin}
        onConfirmLeaveStat={handleConfirmLeaveStat}
        onConfirmDeleteStaff={handleConfirmDeleteStaff}
        onConfirmResetTest={handleConfirmResetTest}
      />

      <ScheduleEventModal
        isOpen={isScheduleModalOpen}
        editingEvent={editingScheduleEvent}
        defaultDate={scheduleDefaultDate || adminSelectedDate || effectiveDate}
        onClose={() => {
          setIsScheduleModalOpen(false);
          setEditingScheduleEvent(null);
          setScheduleDefaultDate(null);
        }}
        onSave={handleSaveScheduleEvent}
        onDelete={handleDeleteScheduleEvent}
      />

      <CalendarDayPinModal
        dateStr={calendarModalDate}
        effectiveDate={effectiveDate}
        effectiveTime={effectiveTime}
        isTestModeUnlocked={isTestModeUnlocked}
        isAdminAuthenticated={isAdminAuthenticated}
        data={activeData}
        onClose={() => setCalendarModalDate(null)}
        onSwitchToToday={() => setCalendarModalDate(effectiveDate)}
        onConfirmStaffCheckIn={handleConfirmStaffCheckInForId}
        onConfirmStaffCheckOut={(staffId, checkoutType, checkoutNote) => {
          void handleConfirmStaffCheckOut(
            staffId,
            checkoutType,
            true,
            checkoutNote
          );
        }}
        onAdminAddSchedule={(dateStr) => {
          setEditingScheduleEvent(null);
          setScheduleDefaultDate(dateStr);
          setIsScheduleModalOpen(true);
        }}
        onOpenChangeStaffPin={(staffId) =>
          setChangePinModalState({
            isOpen: true,
            initialStaffId: staffId || null,
          })
        }
      />

      <WeeklyScheduleModal
        isOpen={isWeeklyScheduleOpen}
        effectiveDate={effectiveDate}
        data={activeData}
        onClose={() => setIsWeeklyScheduleOpen(false)}
      />

      <AdvanceLeaveRequestModal
        isOpen={isAdvanceLeaveOpen}
        effectiveDate={effectiveDate}
        isTestModeUnlocked={isTestModeUnlocked}
        data={activeData}
        onClose={() => setIsAdvanceLeaveOpen(false)}
        onSubmitRequests={handleSubmitAdvanceLeaveRequests}
      />

      <StaffMemberModal
        isOpen={isStaffModalOpen}
        editingStaff={editingStaffMember}
        currentPin={
          editingStaffMember
            ? getStaffPin(activeData, editingStaffMember.id)
            : undefined
        }
        currentQuota={
          editingStaffMember
            ? activeData.quotas[editingStaffMember.id] ??
              editingStaffMember.defaultQuota
            : undefined
        }
        onClose={() => {
          setIsStaffModalOpen(false);
          setEditingStaffMember(null);
        }}
        onSave={handleSaveStaffMember}
      />

      <PolicyBannerModal
        isOpen={isPolicyBannerModalOpen}
        policyBanner={getEffectivePolicyBanner(activeData)}
        onClose={() => setIsPolicyBannerModalOpen(false)}
        onSave={handleSavePolicyBanner}
      />

      <StaffChangePinModal
        isOpen={changePinModalState.isOpen}
        data={activeData}
        initialStaffId={changePinModalState.initialStaffId}
        onClose={() =>
          setChangePinModalState({ isOpen: false, initialStaffId: null })
        }
        onConfirmChangePin={(staffId, newPin) =>
          void handleConfirmStaffPin(staffId, newPin, true)
        }
      />

      <HistoryResetModal
        isOpen={isHistoryResetModalOpen}
        isTestModeUnlocked={isTestModeUnlocked}
        data={activeData}
        backupSnapshot={activeBackup}
        onClose={() => setIsHistoryResetModalOpen(false)}
        onSaveBackupNow={handleSaveHistoryBackupNow}
        onConfirmClearHistory={(includeRoster) =>
          void handleClearHistory(includeRoster)
        }
        onConfirmRestoreBackup={() => void handleRestoreHistory()}
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg border border-slate-700 flex items-center gap-2.5 max-w-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-xs sm:text-sm font-medium">{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
