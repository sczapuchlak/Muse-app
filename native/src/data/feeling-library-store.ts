import { cleanFeelingName, customAsEmotion, customId, customUuid, findFeelingByName, isCustomId, MAX_CUSTOM_FEELINGS, unifiedFeelings, type CustomFeeling } from '../../../lib/feelings.ts';
import type { Emotion, EmotionQuadrant } from '../../../lib/models';

type Draft = { name: string; quadrant: EmotionQuadrant };
export type FeelingRepository = {
  read(): Promise<{ custom: CustomFeeling[]; favorites: string[] }>;
  create(draft: Draft): Promise<CustomFeeling>;
  update(id: string, patch: Partial<Draft & { favorite: boolean }>): Promise<CustomFeeling>;
  remove(id: string): Promise<void>;
  favorite(id: string, on: boolean): Promise<void>;
};
type Snapshot = { phase: 'idle' | 'loading' | 'ready' | 'error'; custom: CustomFeeling[]; favorites: string[]; error: string; pending: number };
/** Owned by the signed-in registry; one library across native Mood surfaces. Writes serialize, never edit entry snapshots. */
export class FeelingLibraryStore {
  private state: Snapshot = { phase: 'idle', custom: [], favorites: [], error: '', pending: 0 };
  private listeners = new Set<() => void>();
  private queue: Promise<unknown> = Promise.resolve();
  private repository: FeelingRepository;
  private catalog: readonly Emotion[];
  constructor(repository: FeelingRepository, catalog: readonly Emotion[]) { this.repository = repository; this.catalog = catalog; }
  getSnapshot = () => this.state;
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  private publish(patch: Partial<Snapshot>) { this.state = { ...this.state, ...patch }; this.listeners.forEach(fn => fn()); }
  private run<T>(job: () => Promise<T>): Promise<T> {
    this.publish({ pending: this.state.pending + 1 });
    const result = this.queue.then(async () => { this.publish({ error: '' }); try { return await job(); } catch (e) { this.publish({ error: e instanceof Error ? e.message : 'That didn’t save. Please try again.' }); throw e; } finally { this.publish({ pending: this.state.pending - 1 }); } });
    this.queue = result.catch(() => undefined); return result;
  }
  load = async (force = false) => {
    if (!force && this.state.phase !== 'idle') return;
    this.publish({ phase: 'loading' });
    await this.run(async () => { try { const data = await this.repository.read(); this.publish({ phase: 'ready', ...data }); } catch (e) { this.publish({ phase: 'error' }); throw e; } }).catch(() => undefined);
  };
  hasPending = () => this.state.pending > 0;
  all = () => unifiedFeelings(this.catalog, this.state.custom);
  favoriteIds = () => [...this.state.favorites, ...this.state.custom.filter(c => c.favorite).map(c => customId(c.id))];
  private draft(draft: Draft, editingId?: string) {
    if (this.state.phase !== 'ready') throw Error('Your feelings library is not available yet. Please try again.');
    const name = cleanFeelingName(draft.name);
    if (!name) throw Error('A feeling needs a name.');
    if (findFeelingByName(name, this.catalog) || findFeelingByName(name, this.state.custom, c => c.id === editingId)) throw Error('That feeling is already in your library.');
    if (!editingId && this.state.custom.length >= MAX_CUSTOM_FEELINGS) throw Error('Your feelings library is full. Manage your feelings to make room.');
    return { ...draft, name };
  }
  create = (draft: Draft) => this.run(async () => {
    const custom = await this.repository.create(this.draft(draft));
    this.publish({ custom: [...this.state.custom, custom].sort((a,b) => a.name.localeCompare(b.name)) }); return customAsEmotion(custom);
  });
  update = (id: string, draft: Draft) => this.run(async () => {
    const custom = await this.repository.update(id, this.draft(draft, id));
    this.publish({ custom: this.state.custom.map(c => c.id === id ? custom : c).sort((a,b) => a.name.localeCompare(b.name)) });
  });
  remove = (id: string) => this.run(async () => { await this.repository.remove(id); this.publish({ custom: this.state.custom.filter(c => c.id !== id) }); });
  toggleFavorite = (id: string) => this.run(async () => {
    if (this.state.phase !== 'ready') throw Error('Your feelings library is not available yet.');
    const on = !this.favoriteIds().includes(id);
    if (isCustomId(id)) {
      const row = await this.repository.update(customUuid(id), { favorite: on });
      this.publish({ custom: this.state.custom.map(c => c.id === row.id ? row : c) });
    } else {
      await this.repository.favorite(id, on);
      this.publish({ favorites: on ? [...this.state.favorites, id] : this.state.favorites.filter(x => x !== id) });
    }
  });
}
