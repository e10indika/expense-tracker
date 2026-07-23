import type { AppDatabase } from '@/storage/db';
import type { AppSettings, SettingsInput } from '@/models/settings';
import { DEFAULT_SETTINGS } from '@/models/settings';
import type { SettingsRepository } from '../SettingsRepository';
import { SETTINGS_ID } from '@/constants/app';

export class DexieSettingsRepository implements SettingsRepository {
  private readonly db: AppDatabase;

  constructor(database: AppDatabase) {
    this.db = database;
  }

  async get(): Promise<AppSettings> {
    const existing = await this.db.settings.get(SETTINGS_ID);
    if (existing) return existing;
    const created: AppSettings = { ...DEFAULT_SETTINGS, updatedAt: Date.now() };
    await this.db.settings.put(created);
    return created;
  }

  async update(patch: Partial<SettingsInput>): Promise<AppSettings> {
    return this.db.transaction('rw', this.db.settings, async () => {
      const current = await this.get();
      const updated: AppSettings = {
        ...current,
        ...patch,
        id: SETTINGS_ID,
        updatedAt: Date.now(),
      };
      await this.db.settings.put(updated);
      return updated;
    });
  }

  async reset(): Promise<AppSettings> {
    const created: AppSettings = { ...DEFAULT_SETTINGS, updatedAt: Date.now() };
    await this.db.settings.put(created);
    return created;
  }
}
