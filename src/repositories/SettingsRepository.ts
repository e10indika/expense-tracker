import type { AppSettings, SettingsInput } from '@/models/settings';

export interface SettingsRepository {
  get(): Promise<AppSettings>;
  update(patch: Partial<SettingsInput>): Promise<AppSettings>;
  reset(): Promise<AppSettings>;
}
