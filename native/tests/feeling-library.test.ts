import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FeelingLibraryStore, type FeelingRepository } from '../src/data/feeling-library-store.ts';
import { selectFeeling, recordedFeeling } from '../../lib/feelings.ts';
import type { CustomFeeling } from '../../lib/feelings.ts';
const base = [{ id: 'calm', name: 'Calm', quadrant: 'green' as const, emoji: '😌' }];
function setup() {
  let next = 0, rows: CustomFeeling[] = [], favorites: string[] = [];
  const repo: FeelingRepository = {
    read: async () => ({ custom: rows, favorites }),
    create: async d => { const r = { ...d, id: String(++next), emoji: null, favorite: false }; rows = [...rows,r]; return r; },
    update: async (id,p) => { rows = rows.map(r => r.id === id ? { ...r,...p } : r); return rows.find(r => r.id === id)!; },
    remove: async id => { rows = rows.filter(r => r.id !== id); },
    favorite: async (id,on) => { favorites = on ? [...favorites,id] : favorites.filter(x => x !== id); },
  };
  return { store: new FeelingLibraryStore(repo,base), repo };
}
test('custom library edits and deletion never rewrite a recorded feeling snapshot', async () => {
  const { store } = setup(); await store.load();
  const e = await store.create({ name: '  A little   electric ', quadrant: 'yellow' });
  const saved = selectFeeling({ emotionIds: [] },e);
  await store.update('1',{ name: 'Something else', quadrant: 'blue' }); await store.remove('1');
  assert.equal(store.all().length,1);
  assert.equal(recordedFeeling(e.id,saved.feelings,store.all())?.name,'A little electric');
  assert.equal(recordedFeeling(e.id,saved.feelings,store.all())?.quadrant,'yellow');
});
test('rapid catalog and custom favorite toggles serialize against saved state', async () => {
  const { store } = setup(); await store.load(); const e = await store.create({ name: 'Electric', quadrant: 'yellow' });
  await Promise.all([store.toggleFavorite('calm'),store.toggleFavorite('calm'),store.toggleFavorite(e.id)]);
  assert.deepEqual(store.favoriteIds(),[e.id]); assert.equal(store.getSnapshot().pending,0);
  await store.load(true); assert.deepEqual(store.favoriteIds(),[e.id]);
});
test('duplicate submissions and failed writes never appear successfully saved', async () => {
  const { store,repo } = setup(); await store.load();
  const outcomes = await Promise.allSettled([store.create({ name: 'Electric',quadrant:'yellow' }),store.create({ name:'electric!',quadrant:'red' })]);
  assert.equal(outcomes.filter(x => x.status === 'fulfilled').length,1);
  repo.favorite = async () => { throw Error('Offline'); };
  await assert.rejects(store.toggleFavorite('calm'),/Offline/); assert.deepEqual(store.favoriteIds(),[]);
  assert.equal(store.getSnapshot().error,'Offline'); assert.equal(store.getSnapshot().pending,0);
  await assert.rejects(store.create({ name: 'Calm',quadrant:'green' }),/already/);
});
test('a new account library cannot receive the previous account pending read', async () => {
  const old = setup(); let finish!: (v: {custom:CustomFeeling[];favorites:string[]}) => void;
  old.repo.read = () => new Promise(resolve => { finish=resolve; });
  const loading = old.store.load(); await Promise.resolve();
  const current=setup(); await current.store.load(); finish({ custom:[{id:'private',name:'Private',quadrant:'blue',emoji:null,favorite:true}],favorites:[] }); await loading;
  assert.equal(current.store.getSnapshot().custom.length,0); assert.deepEqual(current.store.favoriteIds(),[]);
});
