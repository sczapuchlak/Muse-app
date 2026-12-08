// Development preview only (EXPO_PUBLIC_MUSE_PREVIEW=1): an in-memory journal so native Journal screens render
// without an account. Never used by a signed-in build.
import type { JournalState } from '@/lib/journal/persistence';
import { defaultPreferences, type Tag } from '@/lib/journal/model';

const at = '2026-11-01T12:00:00.000Z';
const tag = (id: string, kind: Tag['kind'], name: string, aliases: string[] = []): Tag => ({ id, kind, name, normalized: name.toLowerCase(), aliases, note: '', revision: 1, suppressed: false } as unknown as Tag);
export function previewJournal(): JournalState {
  return {
    prefs: { ...defaultPreferences, defaultJournalId: 'j1' },
    journals: [
      { id: 'j1', name: 'Daily journal', description: 'Everyday thoughts', icon: 'journal', tone: 5, cover: 'dusk', defaultCompanionId: 'c1', defaultGuideId: null, guided: false, instructions: '', morningInstructions: '', eveningInstructions: '', memoryScope: 'shared', presetKey: 'daily', position: 0, archivedAt: null, revision: 1, createdAt: at },
      { id: 'j2', name: 'Dream log', description: 'What the night said', icon: 'moon', tone: 7, cover: 'dusk', defaultCompanionId: null, defaultGuideId: null, guided: false, instructions: '', morningInstructions: '', eveningInstructions: '', memoryScope: 'journal', presetKey: null, position: 1, archivedAt: null, revision: 1, createdAt: at },
    ],
    companions: [{ id: 'c1', name: 'Luna', description: 'Warm, curious, never in a hurry', icon: 'moon', tone: 6, instructions: 'Be warm and curious. Ask one question at a time.', conversationPrefs: 'Short replies.', openingStyle: '', presetKey: null, preferredJournalId: 'j1', version: 2, position: 0, archivedAt: null, revision: 2, createdAt: at, updatedAt: at }],
    conversations: [],
    tags: [tag('t1', 'person', 'Jamie', ['Jay']), tag('t2', 'person', 'Sun'), tag('t3', 'custom', 'gratitude'), tag('t4', 'topic', 'Work')],
    entryTags: [],
    bookmarks: [],
    memories: [
      { id: 'm1', body: 'Sun is my director.', kind: 'fact' as never, pinned: true, status: 'confirmed', source: 'user', journalId: null, sourceConversationId: null, revision: 1, createdAt: at, updatedAt: at },
      { id: 'm2', body: 'Prefers morning runs by the water.', kind: 'fact' as never, status: 'suggested', source: 'ai', journalId: null, sourceConversationId: null, revision: 1, createdAt: at, updatedAt: at },
    ],
    links: [], highlightTags: [], corrections: [], guides: [],
  };
}
