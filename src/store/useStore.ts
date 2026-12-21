import { create } from 'zustand';
import { browserStorage, KEYS, load, parseSave, write, type LoadStatus } from './persistence';
import { newSave, type SaveData, type Settings } from './schema';

interface State {
  save: SaveData;
  /** Problem found while loading. Nothing is written until it's resolved. */
  loadStatus: LoadStatus;
  damagedRaw: string | null;
  /** False once a write fails, so the app can warn that progress isn't being kept. */
  saving: boolean;
  /** Another tab changed the progress while a lesson was open here. */
  changedElsewhere: boolean;
  inLesson: boolean;
  canUndoRestore: boolean;
  update: (change: (save: SaveData) => SaveData) => void;
  setSettings: (patch: Partial<Settings>) => void;
  setInLesson: (inLesson: boolean) => void;
  reloadFromStorage: () => void;
  restore: (save: SaveData) => boolean;
  undoRestore: () => boolean;
  reset: () => void;
}

const storage = browserStorage();
const loaded = load(storage, new Date());

const readKey = (key: string) => {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
};

export const useStore = create<State>()((set, get) => {
  const persist = (save: SaveData) => write(storage, KEYS.main, JSON.stringify(save));

  return {
    save: loaded.save,
    loadStatus: loaded.status,
    damagedRaw: loaded.raw,
    saving: loaded.status !== 'blocked',
    changedElsewhere: false,
    inLesson: false,
    canUndoRestore: readKey(KEYS.beforeRestore) !== null,

    update: (change) => {
      const { save: old, loadStatus, changedElsewhere } = get();
      const save = change(old);
      if (save === old) return;
      const frozen = loadStatus === 'damaged' || loadStatus === 'newer' || changedElsewhere;
      set({ save, saving: frozen ? get().saving : persist(save) });
    },

    setSettings: (patch) => get().update((save) => ({ ...save, settings: { ...save.settings, ...patch } })),

    setInLesson: (inLesson) => set({ inLesson }),

    reloadFromStorage: () => {
      const next = load(storage, new Date());
      set({ save: next.save, loadStatus: next.status, damagedRaw: next.raw, changedElsewhere: false });
    },

    restore: (save) => {
      const { loadStatus, damagedRaw, save: old } = get();
      const broken = loadStatus === 'damaged' || loadStatus === 'newer';
      const before = broken && damagedRaw ? damagedRaw : JSON.stringify(old);
      // Never replace progress we couldn't set aside first.
      if (storage && !write(storage, KEYS.beforeRestore, before)) return false;
      const saving = persist(save);
      set({
        save,
        saving,
        loadStatus: storage ? 'ok' : 'blocked',
        damagedRaw: null,
        changedElsewhere: false,
        canUndoRestore: storage !== null && !broken,
      });
      return true;
    },

    undoRestore: () => {
      const raw = readKey(KEYS.beforeRestore);
      if (!raw) return false;
      let data: unknown;
      try {
        data = JSON.parse(raw);
      } catch {
        return false;
      }
      const parsed = parseSave(data);
      if (!parsed.ok) return false;
      const saving = persist(parsed.save);
      try {
        storage?.removeItem(KEYS.beforeRestore);
      } catch {
        // The undo itself worked, so a leftover copy is harmless.
      }
      set({ save: parsed.save, saving, canUndoRestore: false });
      return true;
    },

    reset: () => {
      const save = newSave(new Date());
      set({
        save,
        saving: persist(save),
        loadStatus: storage ? 'ok' : 'blocked',
        damagedRaw: null,
        changedElsewhere: false,
      });
    },
  };
});

window.addEventListener('storage', (e) => {
  if (e.key !== KEYS.main && e.key !== null) return;
  if (useStore.getState().inLesson) useStore.setState({ changedElsewhere: true });
  else useStore.getState().reloadFromStorage();
});

export const useSave = () => useStore((s) => s.save);
export const useSettings = () => useStore((s) => s.save.settings);
