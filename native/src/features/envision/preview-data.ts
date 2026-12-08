import type { BucketEntry, BucketList } from '@/lib/bucket-list/models';
import type { Aspiration } from '@/lib/aspirations/models';
import { defaultList } from '@/lib/bucket-list/logic';

/** In-memory Bucket List for the react-native-web preview (EXPO_PUBLIC_MUSE_PREVIEW=1). */
export function previewBucket(): { stored: BucketList; entries: BucketEntry[]; aspirations: Aspiration[] } {
  const now = '2026-01-01T00:00:00Z';
  const e = (n: number, title: string, x: Partial<BucketEntry> = {}): BucketEntry => ({ id: `b${n}`, number: n, position: n, title, notes: null, category: null, tags: [], icon: null, status: 'dreaming', targetYear: null, links: [], cover: null, aspirationId: null,
    completedOn: null, completion: {}, history: [], archivedAt: null, revision: 1, createdAt: now, updatedAt: now, ...x });
  return {
    stored: { ...defaultList('2026-12-07'), revision: 1 },
    aspirations: [],
    entries: [
      e(1, 'See the northern lights', { icon: '🌌', category: 'Travel', targetYear: 2027, tags: ['iceland'] }),
      e(2, 'Learn to surf', { status: 'completed', completedOn: '2026-07-14', completion: { location: 'Malibu', memory: 'Stood up on the third wave' }, category: 'Adventure' }),
      e(3, 'Write a novel', { status: 'in_progress', category: 'Creative' }),
      e(4, 'Ride a hot-air balloon', { status: 'completed', completedOn: '2025-05-02' }),
      e(5, 'Visit Kyoto in spring', { status: 'planned', targetYear: 2028, category: 'Travel' }),
      e(6, 'Bake sourdough') ,
    ],
  };
}
