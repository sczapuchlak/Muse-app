import React, { useState } from 'react';
import { Text } from '@native/components/Text';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { useCompass } from '../store';
import { QuietBox } from '../parts';
import { useStories } from './store';
import { Chapters } from './Chapters';
import { ChapterPage } from './ChapterPage';
import { Experiences } from './Experiences';
import { ExperiencePage } from './ExperiencePage';
import { Quiet } from './parts';

export type StoryPlace = { chapter?: string | null; experience?: string | null; collection?: string | null; area?: string | null };
type Held = StoryPlace & { realm?: 'chapters' | 'experiences' };

/**
 * My Chapters and My Experiences (InnerCompass.tsx realms): the landing pages, one Chapter, one Experience or one
 * Collection. The place is held here the way the web holds it in ?chapter= / ?experience= / ?collection=.
 */
export function Stories({ realm, today, initial, onRealm }: { realm: 'chapters' | 'experiences'; today: string; initial?: StoryPlace; onRealm: (r: 'chapters' | 'experiences') => void }) {
  const s = useStories(), compass = useCompass();
  const { theme } = useTheme();
  const [held, setHeld] = useState<Held>({ ...initial, realm });
  // Choosing the other realm from the switcher starts at its landing page, like the web's toRealm.
  const place: StoryPlace = held.realm === realm ? held : {};
  const openChapter = (id: string) => { onRealm('chapters'); setHeld({ realm: 'chapters', chapter: id }); };
  const openExperience = (id: string) => { onRealm('experiences'); setHeld({ realm: 'experiences', experience: id }); };
  const openCollection = (id: string | null) => { onRealm('experiences'); setHeld({ realm: 'experiences', collection: id }); };
  const back = () => setHeld({ realm });
  if (!s.loaded || !compass.loaded) return <Quiet>Opening your story…</Quiet>;
  if (s.error && !s.chapters.length && !s.experiences.length) return <QuietBox>{s.error}</QuietBox>;
  const gone = (what: string, label: string) => <Text style={{ fontSize: 13.5, color: theme.c.text }}>That {what} is no longer here. <Text accessibilityRole="button" onPress={back} style={{ fontFamily: fonts.uiSemibold, color: theme.c.link }}>{label}</Text></Text>;
  if (realm === 'chapters') {
    if (place.chapter) { const c = s.chapters.find((x) => x.id === place.chapter); return c ? <ChapterPage key={c.id} c={c} today={today} onBack={back} onOpenChapter={openChapter} onOpenExperience={openExperience} /> : gone('chapter', 'All chapters'); }
    return <Chapters today={today} onOpen={openChapter} />;
  }
  if (place.experience) { const e = s.experiences.find((x) => x.id === place.experience); return e ? <ExperiencePage key={e.id} e={e} today={today} onBack={back} onOpenChapter={openChapter} onOpenCollection={(id) => openCollection(id)} /> : gone('experience', 'All experiences'); }
  return <Experiences today={today} collectionId={place.collection ?? null} initialArea={place.area ?? null} onOpen={openExperience} onCollection={openCollection} />;
}
