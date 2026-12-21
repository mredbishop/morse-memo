import { localDay } from '../learning/dates';
import { parseSave } from './persistence';
import type { SaveData } from './schema';
import { APP_NAME } from '../appName';

export const MAX_BACKUP_BYTES = 2 * 1024 * 1024;
const APP = 'morse-memo';
const FORMAT = 1;

export const makeBackup = (save: SaveData, now: Date) =>
  JSON.stringify({ app: APP, format: FORMAT, exportedAt: now.toISOString(), data: save }, null, 2);

export const backupName = (now: Date) => `morse-memo-backup-${localDay(now)}.json`;

export type BackupResult = { ok: true; save: SaveData; exportedAt: string } | { ok: false; message: string };

const NOT_BACKUP = `This isn't a backup from ${APP_NAME}. Choose a file named morse-memo-backup.`;
const NEWER = `This backup came from a newer version of ${APP_NAME}. Update the app, then try again.`;
const DAMAGED =
  'This backup is damaged or incomplete, so it can’t be restored. Your current progress is unchanged.';

export function readBackup(text: string): BackupResult {
  if (text.length > MAX_BACKUP_BYTES)
    return { ok: false, message: `That file is too big to be a backup from ${APP_NAME}.` };
  let value: unknown;
  try {
    value = JSON.parse(text.trim());
  } catch {
    return { ok: false, message: text.includes(APP) ? DAMAGED : NOT_BACKUP };
  }
  if (typeof value !== 'object' || value === null) return { ok: false, message: NOT_BACKUP };
  const { app, format, exportedAt, data } = value as Record<string, unknown>;
  if (app !== APP) return { ok: false, message: NOT_BACKUP };
  if (typeof format === 'number' && format > FORMAT) return { ok: false, message: NEWER };
  const parsed = parseSave(data);
  if (!parsed.ok) return { ok: false, message: parsed.reason === 'newer' ? NEWER : DAMAGED };
  const date =
    typeof exportedAt === 'string' && !Number.isNaN(Date.parse(exportedAt))
      ? exportedAt
      : parsed.save.createdAt;
  return { ok: true, save: parsed.save, exportedAt: date };
}
