import { APP_CONFIG, STORAGE_KEYS } from '@/config/constants';
import type { AppSettings } from '@/types';
import { delay, mockDb } from './storage';

export const DEFAULT_SETTINGS: AppSettings = {
  organizationName: APP_CONFIG.brandName,
  contactPhone: '+91 98765 00000',
  contactEmail: 'hello@redcups.in',
  defaultCountryCode: '+91',
  receiptFooterNote: 'Please keep your digital receipt and QR code for event verification.',
  themeMode: 'light',
};

/** Synchronous read – used at boot for the theme to avoid a flash. */
export const getSettingsSync = (): AppSettings => ({
  ...DEFAULT_SETTINGS,
  ...mockDb.read<Partial<AppSettings>>(STORAGE_KEYS.settings, {}),
});

export const settingsService = {
  /** GET /settings */
  async get(): Promise<AppSettings> {
    return delay(getSettingsSync(), 0);
  },
  /** PATCH /settings */
  async update(patch: Partial<AppSettings>): Promise<AppSettings> {
    const next = { ...getSettingsSync(), ...patch };
    mockDb.write(STORAGE_KEYS.settings, next);
    return delay(next, 0);
  },
};
