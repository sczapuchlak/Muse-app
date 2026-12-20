import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import type { Book } from '@/lib/whimsy/models';
import { bookPosition, featuredReadingBook, sittingClock, todayForReading, validCoverUrl } from '@/lib/whimsy/books';
import { bookshelfWidgetExtras, saveWhimsyRecord } from '@/lib/whimsy/persistence';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { Sheet } from '@native/components/Screen';
import { MuseButton, mixColor, rem } from '@native/components/MusePrimitives';
import { useProfile } from '@native/data/session';
import { supabase } from '@native/lib/supabase';
import { cardColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { loadBooks, useBooks } from '@native/features/books/shared';
import { pauseTimer, resumeTimer, closeTimer, startTimer, useReadingTimer } from '@native/features/books/ReadingTimer';
import { CardDescription, CardHeading, DailyCard, GhostButton } from '../DailyCard';

/** Bookshelf.tsx BookCover: the cover image at 2:3, or ✦ and the title on a quiet card when there is none. */
export function BookCover({ book, width }: { book: Pick<Book, 'title' | 'coverUrl'>; width: number }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const [failed, setFailed] = useState(false);
  const ok = !!book.coverUrl && validCoverUrl(book.coverUrl) && !failed;
  return (
    <View style={{ width, aspectRatio: 2 / 3, borderTopLeftRadius: 5, borderBottomLeftRadius: 5, borderTopRightRadius: 8, borderBottomRightRadius: 8, overflow: 'hidden', backgroundColor: c.surfaceControl, borderWidth: ok ? 0 : 1, borderColor: c.border }}>
      {ok ? <Image source={{ uri: book.coverUrl! }} onError={() => setFailed(true)} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityIgnoresInvertColors />
        : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 6, gap: 4 }}><Text style={{ color: c.secondary }}>✦</Text><Text numberOfLines={4} style={{ textAlign: 'center', fontFamily: fonts.editorial, fontSize: Math.max(9, width / 8), color: c.text }}>{book.title}</Text></View>}
    </View>
  );
}

/**
 * components/whimsy/BooksDayviewWidget.tsx: Bookshelf. The featured current read (cover with its glow, editorial title,
 * author, page n of N, the reading pool meter), Start reading / Open book; while a sitting is open, the card becomes
 * the shared reading timer's controller (state dot, clock, target pool, Pause / Resume / Finish / Check in). The
 * settings button chooses which current read is featured (saved on the bookshelf widget record).
 */
export function BookshelfCard({ date }: { date: string }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const profile = useProfile();
  const books = useBooks();
  const timerView = useReadingTimer();
  const [picker, setPicker] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [tick, setTick] = useState(Date.now());
  const timer = timerView.timer;
  useEffect(() => { if (timer?.phase !== 'running') return; const id = setInterval(() => setTick(Date.now()), 1000); return () => clearInterval(id); }, [timer?.phase]);
  const breathe = useRef(new Animated.Value(0)).current;
  useEffect(() => { const l = Animated.loop(Animated.sequence([Animated.timing(breathe, { toValue: 1, duration: 1200, useNativeDriver: true }), Animated.timing(breathe, { toValue: 0, duration: 1200, useNativeDriver: true })])); l.start(); return () => l.stop(); }, [breathe]);
  const records = books.records;
  if (!records) return null;
  const preference = records.widgets.find((w) => w.experience === 'bookshelf');
  if (!preference?.enabled) return null;
  const reading = records.books.filter((b) => b.status === 'reading');
  const book = featuredReadingBook(records.books, preference.featuredBookId);
  const today = todayForReading(profile.timeZone);
  const open = (id: string) => router.push({ pathname: '/books/[id]', params: { id } });
  const choose = async (featuredBookId: string) => {
    if (busy) return;
    if (featuredBookId === preference.featuredBookId) { setPicker(false); return; }
    setBusy(true); setError('');
    try {
      await saveWhimsyRecord(supabase() as never, 'widgets', { record: { id: preference.id, experience: 'bookshelf', enabled: true, ...bookshelfWidgetExtras(preference), featuredBookId }, expectedRevision: preference.revision, commandId: crypto.randomUUID() } as never);
      await loadBooks(true); setPicker(false);
    } catch (e) { setError(e instanceof Error ? e.message : 'Book choice was not saved. Retry your selection.'); } finally { setBusy(false); }
  };
  const control = async (fn: () => Promise<unknown>) => { if (busy) return; setBusy(true); setError(''); try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : 'The reading timer could not be updated. Open the book to continue.'); } finally { setBusy(false); } };
  const timerBook = timer ? records.books.find((b) => b.id === timer.bookId) ?? null : null;
  const clock = timer ? sittingClock(timer, tick) : null;
  const fill = timer?.targetMinutes && clock ? Math.min(100, Math.round((100 * clock.elapsed) / (timer.targetMinutes * 60))) : null;
  const water = [c.water1, c.water2, c.waterHighlight, c.water3] as const;
  const pill = (label: string, onPress: () => void, primary = false, icon?: string) => (
    <MuseButton key={label} selected={primary} disabled={busy} onPress={onPress} style={{ borderRadius: 999, minHeight: 42, height: 42, flexGrow: 1 }}>
      {icon ? <Icon name={icon} size={16} color={primary ? c.selectedText : c.text} /> : null}<Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: primary ? c.selectedText : c.text }}>{label}</Text>
    </MuseButton>
  );
  return (
    <DailyCard tone={5}>
      <CardHeading title="Bookshelf" actions={<Pressable accessibilityRole="button" accessibilityLabel="Choose featured book" onPress={() => { tap(); setPicker(true); }} style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: c.surfaceControl }}><Icon name="settings" size={16} color={c.text} /></Pressable>} />
      {timer && clock ? (
        <View accessibilityLabel="Reading session" style={{ padding: 14, gap: 8, borderRadius: 18, borderWidth: 1, borderColor: c.selectedBorder, overflow: 'hidden' }}>
          <LinearGradient colors={[mixColor(c.primary, 0.14), 'transparent']} start={{ x: 1, y: 0 }} end={{ x: 0.2, y: 0.9 }} style={{ position: 'absolute', inset: 0 }} />
          <View style={{ flexDirection: 'row', gap: 14 }}>
            {timerBook ? <View style={{ shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 6, height: 10 } }}><BookCover book={timerBook} width={52} /></View> : null}
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <Animated.View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: timer.phase === 'paused' ? c.warm : c.success, opacity: timer.phase === 'running' ? breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] }) : 1 }} />
                <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.66), letterSpacing: rem(0.66) * 0.13, textTransform: 'uppercase', color: c.muted }}>{timer.phase === 'running' ? 'Reading now' : timer.phase === 'paused' ? 'Paused' : 'Ready to check in'}</Text>
              </View>
              <Text numberOfLines={2} style={{ fontFamily: fonts.editorial, fontSize: rem(1), lineHeight: rem(1) * 1.25, color: c.text }}>{timerBook?.title ?? 'Reading session'}</Text>
              <Text accessibilityRole="timer" accessibilityLabel={`${Math.floor(clock.elapsed / 60)} minutes of active reading`} style={{ fontFamily: fonts.editorial, fontSize: rem(2.3), lineHeight: rem(2.3), letterSpacing: -1.4, color: c.text, opacity: timer.phase === 'paused' ? 0.6 : 1, fontVariant: ['tabular-nums'] }}>{clock.label}</Text>
              {fill !== null ? <View style={{ height: 12, marginTop: 4, borderRadius: 999, overflow: 'hidden', backgroundColor: c.washPrimary, borderWidth: 1, borderColor: c.aquaEdge }}><LinearGradient colors={water} locations={[0, 0.45, 0.65, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${Math.max(fill, 4)}%`, height: '100%', borderRadius: 999 }} /></View> : null}
              <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.76), color: c.muted }}>{timer.targetMinutes ? `${clock.overtime ? 'Past' : 'Toward'} your ${timer.targetMinutes}-minute sitting` : 'Open sitting · pauses don’t count'}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {timer.phase === 'running' ? pill('Pause', () => void control(pauseTimer), true, 'pause') : null}
            {timer.phase === 'paused' ? <>{pill('Resume', () => void control(resumeTimer), true, 'play')}{pill('Finish', () => void control(async () => { await closeTimer(); open(timer.bookId); }))}</> : null}
            {['finishing', 'saving'].includes(timer.phase) ? pill('Check in', () => open(timer.bookId), true) : null}
            {pill('Open book', () => open(timer.bookId))}
          </View>
        </View>
      ) : book ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 15 }}>
          <View style={{ shadowColor: c.secondary, shadowOpacity: book.coverUrl ? 0.45 : 0, shadowRadius: 18 }}><BookCover book={book} width={68} /></View>
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <Text style={{ fontFamily: fonts.editorial, fontSize: rem(1.2), lineHeight: rem(1.2) * 1.25, color: c.text }}>{book.title}</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.83), color: c.muted }}>{book.author || 'Author not recorded'}</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.83), color: c.muted }}>Page {bookPosition(book, records.sessions)}{book.totalPages ? ` of ${book.totalPages}` : ''}</Text>
            {book.totalPages ? (() => { const pos = Math.min(bookPosition(book, records.sessions), book.totalPages), pct = Math.round((100 * pos) / book.totalPages); return (
              <View accessibilityRole="progressbar" accessibilityLabel={`${book.title} reading progress`} accessibilityValue={{ min: 0, max: 100, now: pct }} style={{ height: 10, maxWidth: 280, borderRadius: 999, overflow: 'hidden', backgroundColor: c.washPrimary, borderWidth: 1, borderColor: c.aquaEdge }}>
                <LinearGradient colors={water} locations={[0, 0.45, 0.65, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${Math.max(pct, pos ? 3 : 0)}%`, height: '100%', borderRadius: 999 }} />
              </View>); })() : null}
          </View>
        </View>
      ) : <CardDescription>A story will find its place here when you mark a book Currently Reading.</CardDescription>}
      {error ? <Text accessibilityRole="alert" style={{ marginTop: 8, fontFamily: fonts.ui, fontSize: rem(0.8), color: c.urgency }}>{error}</Text> : null}
      {!timer ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {book && date === today && timerView.loaded ? pill('Start reading', () => void control(() => startTimer(book, records.sessions, today, profile.timeZone, () => void loadBooks(true))), true, 'play') : null}
          <GhostButton label={`${book ? 'Open book' : 'Open Bookshelf'} →`} onPress={() => (book ? open(book.id) : router.push('/books'))} />
        </View>
      ) : null}
      <Sheet popover visible={picker} title="Choose featured book" onClose={() => setPicker(false)}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.8), color: c.text }}>Feature a current read</Text>
        {reading.length ? reading.map((b) => <MuseButton key={b.id} label={b.title} selected={book?.id === b.id} disabled={busy} align="space-between" onPress={() => void choose(b.id)} />) : <Text variant="meta" tone="muted">No Currently Reading books yet.</Text>}
      </Sheet>
    </DailyCard>
  );
}
