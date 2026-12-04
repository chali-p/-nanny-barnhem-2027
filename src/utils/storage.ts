import {
  DEFAULT_POLICY_BANNER,
  STAFF_LIST,
  upgradeLegacyPolicyBanner,
} from '../constants';
import type { AppConfig, AppDataState, AppLanguage, StaffMember } from '../types';

export const LIVE_DATA_KEY = 'barnhem_2027_live_data_v3';
export const TEST_DATA_KEY = 'barnhem_2027_test_data_v3';
export const LIVE_HISTORY_BACKUP_KEY = 'barnhem_2027_live_backup_v1';
export const TEST_HISTORY_BACKUP_KEY = 'barnhem_2027_test_backup_v1';
export const CONFIG_STORAGE_KEY = 'barnhem_2027_config_v3';
export const LANG_STORAGE_KEY = 'barnhem_2027_lang_v1';
const QUOTA_30_MIGRATION_PREFIX = 'barnhem_2027_quota_30_migrated_';

export interface HistoryBackupSnapshot {
  savedAt: string;
  data: AppDataState;
}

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
    quotas: { ek: 30, kade: 30, kik: 30, kuk: 30 },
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
    dailyEarlyCodes: {},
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
      const migrationKey = `${QUOTA_30_MIGRATION_PREFIX}${storageKey}`;
      const needsQuota30Migration = !localStorage.getItem(migrationKey);

      const rawQuotas: Record<string, number> = parsed.quotas || {
        ek: 30,
        kade: 30,
        kik: 30,
        kuk: 30,
      };
      const migratedQuotas = { ...rawQuotas };
      if (needsQuota30Migration) {
        Object.keys(migratedQuotas).forEach((k) => {
          if (migratedQuotas[k] === 25) {
            migratedQuotas[k] = 30;
          }
        });
      }

      const rawStaffMembers: StaffMember[] =
        Array.isArray(parsed.staffMembers) && parsed.staffMembers.length > 0
          ? parsed.staffMembers
          : STAFF_LIST.map((s) => ({
              ...s,
              schedule: { ...s.schedule },
              nightWatchDays: [...s.nightWatchDays],
            }));
      const migratedStaffMembers = needsQuota30Migration
        ? rawStaffMembers.map((m) =>
            m.defaultQuota === 25 ? { ...m, defaultQuota: 30 } : m
          )
        : rawStaffMembers;

      const nextBanner = upgradeLegacyPolicyBanner(parsed.policyBanner);

      const hydrated: AppDataState = {
        quotas: migratedQuotas,
        staffPins: parsed.staffPins || {
          ek: '1111',
          kade: '2222',
          kik: '3333',
          kuk: '4444',
        },
        checkIns: parsed.checkIns || {},
        adminLogs: Array.isArray(parsed.adminLogs) ? parsed.adminLogs : [],
        leaveAdjustments: parsed.leaveAdjustments || {},
        scheduleEvents: Array.isArray(parsed.scheduleEvents)
          ? parsed.scheduleEvents
          : [],
        leaveRequests: Array.isArray(parsed.leaveRequests)
          ? parsed.leaveRequests
          : [],
        staffMembers: migratedStaffMembers,
        policyBanner: nextBanner,
        dailyEarlyCodes:
          parsed.dailyEarlyCodes && typeof parsed.dailyEarlyCodes === 'object'
            ? parsed.dailyEarlyCodes
            : {},
      };

      if (needsQuota30Migration) {
        localStorage.setItem(migrationKey, '1');
        saveStorageData(storageKey, hydrated);
      }

      return hydrated;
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

export function loadHistoryBackup(
  backupKey: string
): HistoryBackupSnapshot | null {
  try {
    const saved = localStorage.getItem(backupKey);
    if (!saved) return null;
    const parsed = JSON.parse(saved) as Partial<HistoryBackupSnapshot>;
    if (!parsed?.savedAt || !parsed?.data) return null;
    return {
      savedAt: parsed.savedAt,
      data: parsed.data,
    };
  } catch {
    return null;
  }
}

export function saveHistoryBackup(
  backupKey: string,
  dataObj: AppDataState
): HistoryBackupSnapshot {
  const snapshot: HistoryBackupSnapshot = {
    savedAt: new Date().toISOString(),
    data: JSON.parse(JSON.stringify(dataObj)) as AppDataState,
  };
  try {
    localStorage.setItem(backupKey, JSON.stringify(snapshot));
  } catch {
    // ignore storage errors
  }
  return snapshot;
}
