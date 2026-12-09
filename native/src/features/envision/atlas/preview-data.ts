import {sampleRecords} from '@native/data/samples';
import type { Aspiration, AspirationUpdate } from '@/lib/aspirations/models';
import type { AtlasData } from '@/lib/aspirations/atlas-persistence';

/** In-memory Life Atlas for the react-native-web preview (EXPO_PUBLIC_MUSE_PREVIEW=1). */
export function previewAtlas(): AtlasData & { aspirations: Aspiration[]; updates: AspirationUpdate[] } {
  const t = '2026-01-02T00:00:00Z';
  const labels = ['Health & Fitness', 'Career', 'Finances', 'Family', 'Friends', 'Romance', 'Personal Growth', 'Fun & Recreation', 'Home & Environment', 'Spirituality'];
  const canonicalAreas=sampleRecords().tables.life_areas;
  const areas = labels.map((label, i) => ({ id: String(canonicalAreas.find(a=>Number(a.position)===i)?.id??`area${i}`), label:String(canonicalAreas.find(a=>Number(a.position)===i)?.label??label), color: '#8a5cf6', position: i, archived: false, revision: 1 }));
  const a = (id: string, title: string, x: Partial<Aspiration> = {}): Aspiration => ({ id, title, description: null, motivation: null, category: 'Personal', icon: null, accent: null, startDate: '2026-01-01', targetDate: '2026-12-31', timeframe: 'year', status: 'active',
    progressKind: 'milestones', target: null, unit: null, connection: null, milestones: [], ritualIds: [], taskIds: [], reflection: null, completedOn: null, celebrated: [], position: 1, renewedFrom: null, revision: 1, createdAt: t, updatedAt: t, ...x });
  const aspirations = [
    a('a1', 'Run my first 10k', { icon: '🏃‍♀️', motivation: 'To feel strong in my body again.', milestones: [{ id: 'm1', title: 'Run 5k without stopping', completedOn: '2026-04-02' }, { id: 'm2', title: 'Run 8k' }, { id: 'm3', title: 'Race day' }] }),
    a('a2', 'Save a three-month cushion', { progressKind: 'numeric', target: 9000, unit: 'dollars', celebrated: ['p25'] }),
    a('a3', 'Learn to sew a skirt', { status: 'completed', completedOn: '2026-06-12', completion: { meaningful: 'I made something I wear every week.' } }),
    a('a4', 'See the northern lights', { status: 'planned', targetDate: null, timeframe: 'someday' }),
    a('a5', 'Host a monthly game night', { progressKind: 'binary' }),
  ];
  return {
    areas, aspirations,
    updates: [{ id: 'u1', aspirationId: 'a2', recordedOn: '2026-11-01', value: 4200, note: 'Bonus went straight in', milestoneId: null, createdAt: t }],
    links: [{ aspiration_id: 'a1', area_id: areas[0].id, is_primary: true }, { aspiration_id: 'a2', area_id: areas[2].id, is_primary: true }, { aspiration_id: 'a3', area_id: areas[6].id, is_primary: true }, { aspiration_id: 'a4', area_id: areas[7].id, is_primary: true }, { aspiration_id: 'a5', area_id: areas[4].id, is_primary: true }],
    plans: [{ user_id: 'p', year: 2026, theme: 'Soft strength, wild joy', vision_board_id: null, vision_board_name: null, feelings: ['Brave', 'Rested', 'Playful'], focus: 'my body and my people', extraordinary: '', proud: '', letting_go: '', ritual_step: null, ritual_started_at: t, ritual_completed_at: t, established_at: t, revision: 1, created_at: t, updated_at: t }],
    priorities: ['a1', 'a2', 'a3', 'a5'].map((id, i) => ({ id: `p${i}`, user_id: 'p', year: 2026, aspiration_id: id, aspiration_name: aspirations.find((x) => x.id === id)!.title, area_id: null, area_name: null, note: '', revision: 1, created_at: t, updated_at: t, removed_at: null })),
    visions: [{ user_id: 'p', year: 2026, area_id: areas[0].id, vision: 'Moving every day because it feels good', revision: 1, created_at: t, updated_at: t }],
    related: [],
  };
}
