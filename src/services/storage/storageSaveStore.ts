import { createDefaultSave, migrateSave, type SaveData, type SaveStore } from '../../core/save';
import type { KeyValueStorage } from './keyValue';

export const SAVE_KEY = 'mozaik.save';
const BACKUP_KEY = 'mozaik.save.backup';

export class StorageSaveStore implements SaveStore {
  constructor(private readonly storage: KeyValueStorage) {}

  load(): SaveData {
    for (const key of [SAVE_KEY, BACKUP_KEY]) {
      const raw = this.storage.getItem(key);
      if (!raw) continue;
      try {
        return migrateSave(JSON.parse(raw));
      } catch {
        // A torn write leaves invalid JSON; the backup from the previous save covers it.
      }
    }
    return createDefaultSave();
  }

  save(data: SaveData): void {
    const previous = this.storage.getItem(SAVE_KEY);
    if (previous) this.storage.setItem(BACKUP_KEY, previous);
    this.storage.setItem(SAVE_KEY, JSON.stringify(data));
  }
}
