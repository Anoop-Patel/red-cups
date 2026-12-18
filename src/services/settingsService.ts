import { APP_CONFIG, STORAGE_KEYS } from '@/config/constants';
import type { AppSettings } from '@/types';
import { http, USE_API } from './http';
import { delay, mockDb } from './storage';

export const DEFAULT_SETTINGS: AppSettings = {
  organizationName: APP_CONFIG.brandName,
  contactPhone: '+91 98765 00000',
  contactEmail: 'hello@redcups.in',
  defaultCountryCode: '+91',
  receiptFooterNote: 'Please keep your digital receipt and QR code for event verification.',
  themeMode: 'light',
};

/** Synchronous read of the local copy – used at boot for the theme to avoid a flash. */
export const getSettingsSync = (): AppSettings => ({
  ...DEFAULT_SETTINGS,
  ...mockDb.read<Partial<AppSettings>>(STORAGE_KEYS.settings, {}),
});

const saveLocal = (patch: Partial<AppSettings>): AppSettings => {
  const next = { ...getSettingsSync(), ...patch };
  mockDb.write(STORAGE_KEYS.settings, next);
  return next;
};

/** Organisation settings live on the server; the theme is a per-device preference. */
const SERVER_KEYS = ['organizationName', 'contactPhone', 'contactEmail', 'defaultCountryCode', 'receiptFooterNote'] as const;
type ServerSettings = Pick<AppSettings, (typeof SERVER_KEYS)[number]>;

export const settingsService = {
  /** GET /settings */
  async get(): Promise<AppSettings> {
    if (!USE_API) return delay(getSettingsSync(), 0);
    return saveLocal(await http.get<ServerSettings>('/settings'));
  },
  /** PATCH /settings */
  async update(patch: Partial<AppSettings>): Promise<AppSettings> {
    if (!USE_API) return delay(saveLocal(patch), 0);
    const { themeMode, ...rest } = patch;
    const current = getSettingsSync();
    const changed = Object.fromEntries(
      SERVER_KEYS.filter((k) => k in rest && rest[k] !== current[k]).map((k) => [k, rest[k]]),
    ) as Partial<ServerSettings>;
    const server = Object.keys(changed).length ? await http.patch<ServerSettings>('/settings', changed) : {};
    return saveLocal({ ...server, ...(themeMode ? { themeMode } : {}) });
  },
};
