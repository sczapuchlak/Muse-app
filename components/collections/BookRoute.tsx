'use client';
import {MusePageHeader} from '@/components/MusePageHeader';
import {MuseCanvas} from '@/components/design/MuseCanvas';
import {BooksNav} from '@/components/books/BooksNav';
import {Bookshelf} from '@/components/whimsy/Bookshelf';
import '@/components/whimsy/BookPage.css';
import './Collections.css';

/** The book page shell: the shared reading engine on its `book` surface. */
export function BookRoute({bookId}:{bookId:string}){
 return <main className="muse-page muse-book-route"><Bookshelf key={bookId} surface="book" initialBookId={bookId} embedded/></main>;
}
/** Reading Atlas lives with Books in Collections; the engine supplies its data and goal editors. */
export function ReadingAtlasRoute(){
 return <main className="muse-page muse-collections muse-atlas-route">
  <MusePageHeader title="Books" description="Where your reading has taken you."/>
  <MuseCanvas nav={<BooksNav current="atlas"/>}><Bookshelf surface="atlas" embedded/></MuseCanvas>
 </main>;
}

/** Reading Plans: where plans are made (Nov 26). The Dashboard shows only Up Next, which reads from here. */
export function ReadingPlansRoute(){
 return <main className="muse-page muse-collections muse-plans-route">
  <MusePageHeader title="Books" description="What I'm reading, and what I hope to finish."/>
  <MuseCanvas nav={<BooksNav current="plans"/>}><Bookshelf surface="plans" embedded/></MuseCanvas>
 </main>;
}
