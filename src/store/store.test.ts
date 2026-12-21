import { beforeEach, describe, expect, it, vi } from 'vitest';
import { introduce } from '../learning/progress';
import { backupName, makeBackup, readBackup } from './backup';
import { KEYS, load, parseSave } from './persistence';
import { newSave } from './schema';

const now = new Date(2026, 11, 21, 12);
const played = () => ({
  ...introduce(newSave(now), 'E', now),
  xp: { total: 120, byDay: { '2026-12-21': 120 } },
});

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('backup', () => {
  it('round trips exactly', () => {
    const save = played();
    expect(readBackup(makeBackup(save, now))).toEqual({ ok: true, save, exportedAt: now.toISOString() });
    expect(backupName(now)).toBe('morse-memo-backup-2026-12-21.json');
  });
  it.each([
    ['not json', /isn't a backup from Morse Memo/],
    ['{"app":"other"}', /isn't a backup from Morse Memo/],
    ['null', /isn't a backup from Morse Memo/],
    [JSON.stringify({ app: 'morse-memo', format: 1, data: { version: 1 } }), /damaged/],
    [JSON.stringify({ app: 'morse-memo', format: 9, data: {} }), /newer version/],
    [JSON.stringify({ app: 'morse-memo', format: 1, data: { version: 99 } }), /newer version/],
  ])('explains %s', (text, message) => {
    const r = readBackup(text);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(message);
  });
  it('rejects unknown characters and prototype tricks', () => {
    const bad = { ...played(), characters: { constructor: played().characters.E } };
    expect(readBackup(JSON.stringify({ app: 'morse-memo', format: 1, data: bad })).ok).toBe(false);
  });
});

describe('loading', () => {
  it('keeps damaged data untouched', () => {
    localStorage.setItem(KEYS.main, '{oops');
    expect(load(localStorage, now)).toMatchObject({ status: 'damaged', raw: '{oops' });
    expect(localStorage.getItem(KEYS.main)).toBe('{oops');
  });
  it('runs migrations in order', () => {
    const old = { ...played(), version: -1 };
    const steps = { [-1]: (d: object) => ({ ...d, version: 0 }), 0: (d: object) => ({ ...d, version: 1 }) };
    expect(parseSave(old, steps)).toMatchObject({ ok: true, migrated: true });
    expect(parseSave(old, {})).toMatchObject({ ok: false });
  });
  it('loads progress saved before the gap setting existed', () => {
    const { autoGaps: _, ...settings } = played().settings;
    localStorage.setItem(KEYS.main, JSON.stringify({ ...played(), settings }));
    const loaded = load(localStorage, now);
    expect(loaded.status).toBe('ok');
    expect(loaded.save).toEqual(played());
  });
  it('loads progress that still holds streak freezes, and drops them', () => {
    const old = { ...played(), streak: { ...played().streak, freezes: 2 } };
    localStorage.setItem(KEYS.main, JSON.stringify(old));
    const loaded = load(localStorage, now);
    expect(loaded.status).toBe('ok');
    expect(loaded.save).toEqual(played());
  });
  it('survives blocked storage', () => expect(load(null, now).status).toBe('blocked'));
});

describe('store', () => {
  const fresh = async () => (await import('./useStore')).useStore;
  it('saves, restores and undoes', async () => {
    const store = await fresh();
    store.getState().update((s) => ({ ...s, xp: { total: 5, byDay: {} } }));
    expect(JSON.parse(localStorage.getItem(KEYS.main) ?? '').xp.total).toBe(5);
    expect(store.getState().restore(played())).toBe(true);
    expect(store.getState().save.xp.total).toBe(120);
    expect(store.getState().undoRestore()).toBe(true);
    expect(store.getState().save.xp.total).toBe(5);
    expect(store.getState().canUndoRestore).toBe(false);
  });
  it('does not overwrite damaged data until told to', async () => {
    localStorage.setItem(KEYS.main, '{oops');
    const store = await fresh();
    store.getState().setSettings({ toneHz: 700 });
    expect(localStorage.getItem(KEYS.main)).toBe('{oops');
    store.getState().reset();
    expect(store.getState().loadStatus).toBe('ok');
    expect(localStorage.getItem(KEYS.main)).toContain('"version":1');
  });
  it('warns when storage is full, and refuses an unsafe restore', async () => {
    const store = await fresh();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    store.getState().setSettings({ toneHz: 700 });
    expect(store.getState().saving).toBe(false);
    expect(store.getState().save.settings.toneHz).toBe(700);
    expect(store.getState().restore(played())).toBe(false);
  });
  it('stops writing when another tab saves mid-lesson', async () => {
    const store = await fresh();
    store.getState().setInLesson(true);
    const other = JSON.stringify(played());
    localStorage.setItem(KEYS.main, other);
    window.dispatchEvent(new StorageEvent('storage', { key: KEYS.main }));
    store.getState().setSettings({ toneHz: 800 });
    expect(localStorage.getItem(KEYS.main)).toBe(other);
    store.getState().reloadFromStorage();
    expect(store.getState().save.xp.total).toBe(120);
  });
});
