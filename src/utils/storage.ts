import { DEFAULT_POLICY_BANNER, STAFF_LIST } from '../constants';
import type { AppConfig, AppDataState, AppLanguage } from '../types';

export const LIVE_DATA_KEY = 'barnhem_2027_live_data_v3';
export const TEST_DATA_KEY = 'barnhem_2027_test_data_v3';
export const CONFIG_STORAGE_KEY = 'barnhem_2027_config_v3';
export const LANG_STORAGE_KEY = 'barnhem_2027_lang_v1';

export function loadLanguage(): AppLanguage {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'th') return saved;
  } catch {
    // ignore storage errors
  }
  return 'th';
}

export function saveLanguage(lang: AppLanguage): void {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export function createDefaultDataObj(): AppDataState {
  return {
    quotas: { ek: 25, kade: 25, kik: 25, kuk: 25 },
    staffPins: { ek: '1111', kade: '2222', kik: '3333', kuk: '4444' },
    checkIns: {},
    adminLogs: [],
    leaveAdjustments: {},
    scheduleEvents: [],
    leaveRequests: [],
    staffMembers: STAFF_LIST.map((s) => ({
      ...s,
      schedule: { ...s.schedule },
      nightWatchDays: [...s.nightWatchDays],
    })),
    policyBanner: { ...DEFAULT_POLICY_BANNER },
  };
}

export function loadConfig(): AppConfig {
  try {
    const saved = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        adminPin: parsed.adminPin || '1234',
        supabaseUrl: parsed.supabaseUrl || '',
        supabaseKey: parsed.supabaseKey || '',
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    adminPin: '1234',
    supabaseUrl: '',
    supabaseKey: '',
  };
}

export function saveConfig(config: AppConfig): void {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

export function loadStorageData(storageKey: string): AppDataState {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        quotas: parsed.quotas || { ek: 25, kade: 25, kik: 25, kuk: 25 },
        staffPins: parsed.staffPins || { ek: '1111', kade: '2222', kik: '3333', kuk: '4444' },
        checkIns: parsed.checkIns || {},
        adminLogs: Array.isArray(parsed.adminLogs) ? parsed.adminLogs : [],
        leaveAdjustments: parsed.leaveAdjustments || {},
        scheduleEvents: Array.isArray(parsed.scheduleEvents)
          ? parsed.scheduleEvents
          : [],
        leaveRequests: Array.isArray(parsed.leaveRequests)
          ? parsed.leaveRequests
          : [],
        staffMembers:
          Array.isArray(parsed.staffMembers) && parsed.staffMembers.length > 0
            ? parsed.staffMembers
            : STAFF_LIST.map((s) => ({
                ...s,
                schedule: { ...s.schedule },
                nightWatchDays: [...s.nightWatchDays],
              })),
        policyBanner: parsed.policyBanner?.th || parsed.policyBanner?.en
          ? {
              th:
                typeof parsed.policyBanner.th === 'string'
                  ? parsed.policyBanner.th
                  : DEFAULT_POLICY_BANNER.th,
              en:
                typeof parsed.policyBanner.en === 'string'
                  ? parsed.policyBanner.en
                  : DEFAULT_POLICY_BANNER.en,
            }
          : { ...DEFAULT_POLICY_BANNER },
      };
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultDataObj();
}

export function saveStorageData(storageKey: string, dataObj: AppDataState): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(dataObj));
  } catch {
    // ignore storage errors
  }
}
