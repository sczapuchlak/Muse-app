import type { Book, ReadingSession } from '@/lib/whimsy/models';
import type { ReadingTimer } from '@/lib/whimsy/books';
import { todayInTimeZone } from '@/lib/dates';
import { activitySnapshot, emptySnapshot, nextReadingMidnight, readingSnapshot, type ReadingSnapshot, type ReadingActivitySnapshot } from './model';

export type ActivityHandle = { id: string; update: (p: ReadingActivitySnapshot, stale: Date) => Promise<void>; end: () => Promise<void> };
export type SurfacePort = {
  widget: (entries: { date: Date; props: ReadingSnapshot }[]) => void;
  cover: (book: Book | undefined) => Promise<string>;
  activities: () => ActivityHandle[];
  start: (p: ReadingActivitySnapshot, stale: Date) => ActivityHandle;
  record: (scope: string) => Promise<{sessionId: string; activityId: string} | null>;
  remember: (scope: string, record: {sessionId: string; activityId: string} | null) => Promise<void>;
  clearCovers: () => Promise<void>;
};
export type SurfaceInput = { books: Book[]; sessions: ReadingSession[]; timer: ReadingTimer | null; preferred: string | null; timeZone: string; scope: string; scheme: string; foreground: boolean; now?: number; appearance?: WidgetAppearance };
export type WidgetAppearance = 'dark' | 'light' | 'system';

/** Serialized display side effects; a sign-out invalidates every pending download/update. */
export class ReadingSurfaceDriver {
  private generation = 0;
  private scope = '';
  private queue = Promise.resolve();
  constructor(private port: SurfacePort) {}
  publish(input: SurfaceInput) {
    const version = ++this.generation;
    this.scope=input.scope;
    const work = async () => {
      if (version !== this.generation) return;
      const now = input.now ?? Date.now(), today = todayInTimeZone(input.timeZone, new Date(now));
      const snapshot = readingSnapshot(input.books,input.sessions,input.timer,input.preferred,today,input.scheme);
      const book = input.books.find(b => b.id === snapshot.bookId);
      snapshot.cover = await this.port.cover(book).catch(() => '');
      if (version !== this.generation) return;
      const dates = [now];
      dates.push(nextReadingMidnight(input.timeZone, now));
      dates.push(nextReadingMidnight(input.timeZone, dates[1]+1000));
      this.port.widget(dates.map(date => ({date:new Date(date),props:{...readingSnapshot(input.books,input.sessions,input.timer,input.preferred,todayInTimeZone(input.timeZone,new Date(date)),input.scheme),cover:snapshot.cover,appearance:input.appearance??'dark'}})));
      const previous = await this.port.record(input.scope);
      if (version !== this.generation) return;
      const instances = this.port.activities();
      const t = input.timer;
      if (!t || snapshot.empty || !['running','paused'].includes(t.phase)) {
        await Promise.all(instances.map(a => a.end()));
        await this.port.remember(input.scope,null);
        return;
      }
      const active = previous?.sessionId === t.sessionId ? instances.find(a => a.id===previous.activityId) : undefined;
      await Promise.all(instances.filter(a => a!==active).map(a => a.end()));
      if (version !== this.generation) return;
      const props = activitySnapshot(snapshot,t,now,input.scheme);
      // A long unconfirmed stretch becomes stale even while JS is suspended. iOS owns display/expiry.
      const stale = new Date(t.phase==='running' && t.runningSince ? Date.parse(t.runningSince)+3*3600_000 : now+8*3600_000);
      if (active) await active.update(props,stale);
      else if (input.foreground && previous?.sessionId!==t.sessionId) {
        const a = this.port.start(props,stale);
        await this.port.remember(input.scope,{sessionId:t.sessionId,activityId:a.id});
      }
    };
    const result = this.queue.then(work);
    this.queue = result.catch(() => undefined);
    return result;
  }
  clear(scheme: string) {
    ++this.generation;
    const scope=this.scope;this.scope='';
    this.port.widget([{date:new Date(),props:emptySnapshot(scheme)}]);
    const work = async () => { await Promise.all(this.port.activities().map(a => a.end())); await this.port.clearCovers(); if(scope)await this.port.remember(scope,null); };
    const result = this.queue.then(work);
    this.queue = result.catch(() => undefined);
    return result;
  }
}
