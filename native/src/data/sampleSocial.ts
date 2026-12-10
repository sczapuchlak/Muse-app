/**
 * Sample-mode social world for Stream, My Profile and Friends: you, a few sample friends, their posts, comments,
 * notifications, profiles and Showcases. It lives only in this local dataset (createSampleBackend): nothing here is
 * ever sent anywhere, and the same functions the hosted database provides (stream_*, social_*, profile_*) are answered
 * from these rows with the same rules (audiences, one reaction per person, comments on/off, author removal).
 * Sample people use "sample." usernames so they can never be mistaken for real friends.
 */
type Row = Record<string, unknown>;
type Result = { data: unknown; error: null | { message: string; code: string } };
type Card = { id: string; username: string; displayName: string; avatarId: string; creator?: boolean; relationship?: string; since?: string };
type Post = Row & { id: string; authorId: string; kind: 'status' | 'activity'; body: string; createdAt: string; audience: 'private' | 'friends' | 'selected'; members: string[]; reactors: string[]; commentsEnabled: boolean; primaryReaction: string };
type Comment = { id: string; postId: string; authorId: string; body: string; createdAt: string; editedAt: string | null };
type Note = { id: string; kind: string; actorId: string; postId: string | null; reaction: string | null; excerpt: string | null; createdAt: string; read: boolean };

const ME = 'sample-you';
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString();
const bad = (message: string, code = '22023'): Result => ({ data: null, error: { code, message } });

/** Tables the owner reads directly (identity, profile, Showcases, tags). */
export function sampleSocialTables(firstName: string): Record<string, Row[]> {
  const now = ago(60 * 24 * 40);
  const display = (title: string, extra: Row = {}) => ({ title, ...extra });
  const item = (id: string, showcase: string, kind: string, sourceId: string | null, d: Row, position: number, note = '') => ({ id, user_id: 'preview', showcase_id: showcase, source_kind: kind, source_id: sourceId, display: d, approved: ['title'], note, position, source_state: 'ok', snapshot_at: now, created_at: now });
  return {
    social_identities: [{ user_id: 'preview', public_id: ME, username: 'stephanie', display_name: firstName || 'Stephanie', avatar_id: 'moon-witch', discoverable: true, participation: 'active', username_changed_at: now, creator: true }],
    muse_profiles: [{ user_id: 'preview', tagline: 'Collector of small magic and very long TBR lists.', bio: 'Sample · Reader of romantasy, keeper of rituals, and firm believer that every week needs one tiny adventure. This is a sample profile: it lives only on this device.', banner_gradient: 'midnight-prism', profile_theme: 'nightbloom', sections: [{ id: 'about', hidden: false }, { id: 'badges', hidden: false }, { id: 'showcases', hidden: false }], badges: ['one-more-chapter', 'romantasy-addict', 'tbr-hoarder'], visibility: 'friends' }],
    showcases: [
      { id: 'sample-showcase-favorites', user_id: 'preview', title: 'All-Time Favorites', description: 'The ones you would save from a fire.', icon: 'favorite', gradient: 'vampire-velvet', layout: 'gallery', visibility: 'friends', position: 0, published_at: now, created_at: now },
      { id: 'sample-showcase-victories', user_id: 'preview', title: 'Little Victories', description: 'Small wins worth a tiny parade.', icon: 'sparkle', gradient: 'golden-hour', layout: 'cards', visibility: 'draft', position: 1, published_at: null, created_at: now },
    ],
    showcase_items: [
      item('sample-item-1', 'sample-showcase-favorites', 'book', 'sample-book-3', display('Sample · Anne of Green Gables', { kind: 'book', subtitle: 'L. M. Montgomery', rating: 5, status: 'Finished' }), 0, 'Kindred spirits forever.'),
      item('sample-item-2', 'sample-showcase-favorites', 'book', 'sample-book-1', display('Sample · The Secret Garden', { kind: 'book', subtitle: 'Frances Hodgson Burnett', status: 'Reading', progress: 42 }), 1),
      item('sample-item-3', 'sample-showcase-favorites', 'book', 'sample-book-2', display('Sample · A Room of One’s Own', { kind: 'book', subtitle: 'Virginia Woolf', status: 'Reading' }), 2),
      item('sample-item-4', 'sample-showcase-victories', 'victory', null, display('Sample · Finished my first 5K', { kind: 'victory', glyph: 'sparkle', date: now.slice(0, 10) }), 0, 'Slowly, but I finished.'),
      item('sample-item-5', 'sample-showcase-victories', 'victory', null, display('Sample · Seven mornings of pages', { kind: 'victory', glyph: 'journal' }), 1),
    ],
    stream_tags: [{ id: 'sample-tag-1', user_id: 'preview', name: 'Cozy era', icon: '☕', paint: null, position: 0, revision: 1, created_at: now }],
  };
}

/** The RPC side of the sample social world. Returns undefined for names it doesn't answer. */
export function createSampleSocial(tables: Record<string, Row[]>) {
  const people: Card[] = [
    { id: 'sample-juniper', username: 'sample.juniper', displayName: 'Juniper', avatarId: 'library-fairy' },
    { id: 'sample-rosalind', username: 'sample.rosalind', displayName: 'Rosalind', avatarId: 'tarot-reader' },
    { id: 'sample-wren', username: 'sample.wren', displayName: 'Wren', avatarId: 'woodland-elf' },
    { id: 'sample-ophelia', username: 'sample.ophelia', displayName: 'Ophelia', avatarId: 'sea-sprite' },
    { id: 'sample-marigold', username: 'sample.marigold', displayName: 'Marigold', avatarId: 'sun-queen' },
  ];
  const rel: Record<string, { relationship: string; since?: string }> = {
    'sample-juniper': { relationship: 'friends', since: ago(60 * 24 * 90) }, 'sample-rosalind': { relationship: 'friends', since: ago(60 * 24 * 60) }, 'sample-wren': { relationship: 'friends', since: ago(60 * 24 * 20) },
    'sample-ophelia': { relationship: 'incoming' }, 'sample-marigold': { relationship: 'none' },
  };
  const meRow = () => (tables.social_identities ?? [])[0];
  const meCard = (): Card | null => { const r = meRow(); return r ? { id: String(r.public_id), username: String(r.username), displayName: String(r.display_name), avatarId: String(r.avatar_id), creator: r.creator === true } : null; };
  const card = (id: string): Card => { if (id === ME) return meCard()!; const p = people.find(x => x.id === id)!; return { ...p, ...(rel[id] ? { relationship: rel[id].relationship, ...(rel[id].since ? { since: rel[id].since } : {}) } : {}) }; };
  const friends = () => people.filter(p => rel[p.id]?.relationship === 'friends').map(p => card(p.id));

  const posts: Post[] = [
    { id: 'sample-post-1', authorId: 'sample-juniper', kind: 'activity', category: 'reading', sourceKind: 'book', body: 'The garden chapter made me want to plant something immediately.', decoration: null, display: { kind: 'book', title: 'The Secret Garden', subtitle: 'Frances Hodgson Burnett', status: 'Reading', progress: 64, meta: ['Started Nov 28'] }, spoiler: false, createdAt: ago(35), editedAt: null, audience: 'friends', members: [], reactors: ['sample-rosalind'], commentsEnabled: true, primaryReaction: 'react' },
    { id: 'sample-post-2', authorId: ME, kind: 'status', category: null, sourceKind: null, body: 'reading three books and finishing none.', decoration: 'hermit-era', display: null, spoiler: false, createdAt: ago(60 * 3), editedAt: null, audience: 'friends', members: [], reactors: ['sample-juniper', 'sample-wren'], commentsEnabled: true, primaryReaction: 'react' },
    { id: 'sample-post-3', authorId: 'sample-rosalind', kind: 'activity', category: 'tarot', sourceKind: 'tarot-reading', body: 'Taking this one as a sign to rest.', decoration: null, display: { kind: 'tarot-card', title: 'The Star', subtitle: 'Hope · renewal · calm after the storm', glyph: 'tarot', excerpt: 'Let the quiet do some of the work.' }, spoiler: false, createdAt: ago(60 * 26), editedAt: null, audience: 'friends', members: [], reactors: [ME], commentsEnabled: true, primaryReaction: 'react' },
    { id: 'sample-post-4', authorId: 'sample-wren', kind: 'activity', category: 'rituals', sourceKind: 'ritual', body: '', decoration: null, display: { kind: 'ritual', title: 'Morning pages', subtitle: '12-day streak', glyph: 'journal' }, spoiler: false, createdAt: ago(60 * 50), editedAt: null, audience: 'friends', members: [], reactors: [], commentsEnabled: true, primaryReaction: 'cheer' },
    { id: 'sample-post-5', authorId: ME, kind: 'status', category: null, sourceKind: null, body: 'making a tiny altar for the new moon.', decoration: 'magical', display: null, spoiler: false, createdAt: ago(60 * 24 * 4), editedAt: null, audience: 'private', members: [], reactors: [], commentsEnabled: true, primaryReaction: 'react' },
    { id: 'sample-post-6', authorId: 'sample-juniper', kind: 'activity', category: 'watching', sourceKind: 'media', body: 'No spoilers but the finale!!', decoration: null, display: { kind: 'tv', title: 'The Great British Bake Off', subtitle: 'Series 15', status: 'Watching' }, spoiler: true, createdAt: ago(60 * 24 * 6), editedAt: null, audience: 'friends', members: [], reactors: [], commentsEnabled: true, primaryReaction: 'react' },
  ].map(p => ({ tag: null, ...p })) as unknown as Post[];
  const comments: Comment[] = [
    { id: 'sample-comment-1', postId: 'sample-post-2', authorId: 'sample-juniper', body: 'This is the most relatable thing I have ever read.', createdAt: ago(60 * 2), editedAt: null },
    { id: 'sample-comment-2', postId: 'sample-post-2', authorId: 'sample-wren', body: 'Which three? I need to know.', createdAt: ago(90), editedAt: null },
    { id: 'sample-comment-3', postId: 'sample-post-1', authorId: 'sample-rosalind', body: 'Mary and Dickon forever.', createdAt: ago(20), editedAt: null },
  ];
  const notes: Note[] = [
    { id: 'sample-note-1', kind: 'comment', actorId: 'sample-wren', postId: 'sample-post-2', reaction: null, excerpt: 'Which three? I need to know.', createdAt: ago(90), read: false },
    { id: 'sample-note-2', kind: 'reaction', actorId: 'sample-juniper', postId: 'sample-post-2', reaction: 'react', excerpt: null, createdAt: ago(150), read: false },
    { id: 'sample-note-3', kind: 'friend-request', actorId: 'sample-ophelia', postId: null, reaction: null, excerpt: null, createdAt: ago(60 * 30), read: true },
  ];
  let prefs = { showInNavigation: true, reactions: true, comments: true, friendRequests: true, friendAccepted: true };
  const friendProfiles: Record<string, Row> = {
    'sample-juniper': { tagline: 'Plant mom. Book goblin.', bio: 'Sample · Mostly here for the reading updates and the cozy mysteries.', bannerGradient: 'emerald-city', theme: 'iridescent', badges: ['bookworm', 'one-more-chapter'], showcases: [{ id: 'sample-j-1', title: 'Currently Reading & Watching', description: 'What is on the nightstand and the screen.', icon: 'bookshelf', gradient: 'midnight-prism', layout: 'shelf', items: [{ id: 'sample-j-i1', kind: 'book', note: '', display: { kind: 'book', title: 'The Secret Garden', subtitle: 'Frances Hodgson Burnett', status: 'Reading', progress: 64 } }] }] },
    'sample-rosalind': { tagline: 'Pulling cards since 2009.', bio: 'Sample · Tarot, tea and terrible puns.', bannerGradient: 'nebula-kiss', theme: 'nightbloom', badges: [], showcases: [] },
    'sample-wren': { tagline: '', bio: '', bannerGradient: 'golden-hour', theme: 'iridescent', badges: [], showcases: [] },
  };

  const canSee = (p: Post) => p.authorId === ME || (p.audience === 'friends' && rel[p.authorId]?.relationship === 'friends') || (p.audience === 'selected' && p.members.includes(ME));
  const view = (p: Post) => {
    const mine = p.authorId === ME, n = comments.filter(c => c.postId === p.id).length;
    return { id: p.id, author: card(p.authorId), mine, kind: p.kind, body: p.body, decoration: p.decoration ?? null, tag: p.tag ?? null, category: p.category ?? null, sourceKind: p.sourceKind ?? null, display: p.display ?? null, sourceMissing: false, spoiler: !!p.spoiler, createdAt: p.createdAt, editedAt: p.editedAt ?? null, ...(mine ? { audience: p.audience, members: p.audience === 'selected' ? p.members.map(card) : null } : {}), primaryReaction: p.primaryReaction, commentsEnabled: p.commentsEnabled, reactionCount: p.reactors.length, reacted: p.reactors.includes(ME), commentCount: n };
  };
  const commentView = (c: Comment) => { const post = posts.find(p => p.id === c.postId)!; return { id: c.id, author: card(c.authorId), body: c.body, createdAt: c.createdAt, editedAt: c.editedAt, mine: c.authorId === ME, canRemove: c.authorId === ME || post.authorId === ME }; };
  const inFilter = (p: Post, f: unknown) => !f || (f === 'reading-watching' && ['reading', 'watching'].includes(String(p.category))) || (f === 'life' && (p.kind === 'status' || p.category === 'feeling')) || (f === 'whimsy' && ['dreaming', 'tarot', 'side-quests', 'fortunes', 'astrology'].includes(String(p.category))) || (f === 'celebrations' && ['celebrating', 'rituals', 'money'].includes(String(p.category)));
  const ownPost = (id: unknown) => { const p = posts.find(x => x.id === id); return p && p.authorId === ME ? p : null; };
  const members = (v: unknown) => ((v as string[]) ?? []).filter(id => rel[id]?.relationship === 'friends');
  const setRel = (id: unknown, r: string | null) => { const k = String(id); if (!people.some(p => p.id === k)) return bad('That person isn’t available.'); if (r) rel[k] = { relationship: r, ...(r === 'friends' ? { since: new Date().toISOString() } : {}) }; else rel[k] = { relationship: 'none' }; return { data: null, error: null }; };
  const showcasesOf = () => (tables.showcases ?? []).filter(s => s.visibility === 'friends').sort((a, b) => Number(a.position) - Number(b.position)).map(s => ({ id: s.id, title: s.title, description: s.description, icon: s.icon, gradient: s.gradient, layout: s.layout, items: (tables.showcase_items ?? []).filter(i => i.showcase_id === s.id && i.source_state === 'ok').sort((a, b) => Number(a.position) - Number(b.position)).map(i => ({ id: i.id, kind: i.source_kind, display: i.display, note: i.note })) }));

  return function rpc(name: string, a: Row): Result | undefined {
    const me = meCard();
    if (name === 'social_username_status') { const u = String(a.p_username ?? ''); return { data: people.some(p => p.username === u) || meRow()?.username === u ? 'taken' : 'available', error: null }; }
    if (name === 'social_create_identity') { if (meRow()) return bad('You already have a profile.'); tables.social_identities = [{ user_id: 'preview', public_id: ME, username: a.p_username, display_name: a.p_display_name, avatar_id: 'moon-witch', discoverable: true, participation: 'active', username_changed_at: new Date().toISOString(), creator: false }]; return { data: ME, error: null }; }
    if (name === 'social_set_username') { const r = meRow(); if (!r) return bad('Create your profile first.'); r.username = a.p_username; r.username_changed_at = new Date().toISOString(); return { data: null, error: null }; }
    if (!name.startsWith('social_') && !name.startsWith('stream_') && !name.startsWith('profile_') && name !== 'set_stream_preferences') return undefined;
    if (!me) return bad('Create your profile first.');
    switch (name) {
      case 'social_overview': return { data: { friends: friends(), incoming: people.filter(p => rel[p.id]?.relationship === 'incoming').map(p => card(p.id)), outgoing: people.filter(p => rel[p.id]?.relationship === 'outgoing').map(p => card(p.id)), blocked: people.filter(p => rel[p.id]?.relationship === 'blocked').map(p => card(p.id)) }, error: null };
      case 'social_search': { const q = String(a.p_query ?? '').trim().toLowerCase().replace(/^@/, ''); return { data: q.length < 2 ? [] : people.filter(p => rel[p.id]?.relationship !== 'blocked' && (p.username.includes(q) || p.displayName.toLowerCase().includes(q))).map(p => card(p.id)), error: null }; }
      case 'social_send_request': return setRel(a.p_target, 'outgoing');
      case 'social_accept': return setRel(a.p_target, 'friends');
      case 'social_decline': case 'social_cancel_request': case 'social_remove_friend': case 'social_unblock': return setRel(a.p_target, null);
      case 'social_block': return setRel(a.p_target, 'blocked');
      case 'profile_lookup': { const u = String(a.p_username ?? ''); return { data: u === me.username ? ME : people.find(p => p.username === u)?.id ?? null, error: null }; }
      case 'profile_view': {
        const id = String(a.p_profile);
        if (id === ME) { const p = (tables.muse_profiles ?? [])[0]; if (!p || p.visibility !== 'friends') return { data: null, error: null }; return { data: { identity: me, visibility: 'friends', profile: { tagline: p.tagline, bio: p.bio, bannerGradient: p.banner_gradient, theme: p.profile_theme, sections: p.sections, badges: p.badges }, showcases: showcasesOf() }, error: null }; }
        const f = friendProfiles[id]; if (!f || rel[id]?.relationship !== 'friends') return { data: null, error: null };
        return { data: { identity: card(id), visibility: 'friends', profile: { tagline: f.tagline, bio: f.bio, bannerGradient: f.bannerGradient, theme: f.theme, sections: [{ id: 'about', hidden: false }, { id: 'badges', hidden: false }, { id: 'showcases', hidden: false }], badges: f.badges }, showcases: clone(f.showcases) }, error: null };
      }
      case 'stream_feed': {
        let list = posts.filter(p => canSee(p) && inFilter(p, a.p_category) && (!a.p_author || p.authorId === a.p_author)).sort((x, y) => y.createdAt.localeCompare(x.createdAt) || y.id.localeCompare(x.id));
        if (a.p_before) list = list.filter(p => p.createdAt < String(a.p_before) || (p.createdAt === a.p_before && p.id < String(a.p_before_id)));
        return { data: list.slice(0, Number(a.p_limit ?? 20)).map(view), error: null };
      }
      case 'stream_post': { const p = posts.find(x => x.id === a.p_id); return { data: p && canSee(p) ? view(p) : null, error: null }; }
      case 'stream_publish': {
        const body = String(a.p_body ?? '').trim(); if (!a.p_source_kind && !body) return bad('A status needs a few words.');
        if (a.p_audience === 'selected' && !members(a.p_members).length) return bad('Choose at least one friend.');
        const p = { id: String(a.p_id), authorId: ME, kind: a.p_source_kind ? 'activity' : 'status', category: a.p_category ?? null, sourceKind: a.p_source_kind ?? null, body, decoration: a.p_decoration ?? null, display: a.p_display ?? null, spoiler: !!a.p_spoiler, createdAt: new Date().toISOString(), editedAt: null, audience: a.p_audience, members: members(a.p_members), reactors: [], commentsEnabled: a.p_comments_enabled !== false, primaryReaction: String(a.p_primary_reaction ?? 'react'), tag: null } as unknown as Post;
        const i = posts.findIndex(x => x.id === p.id); if (i >= 0) return { data: view(posts[i]), error: null }; posts.push(p); return { data: view(p), error: null };
      }
      case 'stream_edit': { const p = ownPost(a.p_id); if (!p) return bad('That post isn’t available.'); if (p.kind === 'status' && !String(a.p_body ?? '').trim()) return bad('A status needs a few words.');
        Object.assign(p, { body: String(a.p_body ?? '').trim(), decoration: a.p_decoration ?? null, spoiler: !!a.p_spoiler, editedAt: new Date().toISOString() }); if (a.p_audience) { p.audience = a.p_audience as Post['audience']; p.members = a.p_audience === 'selected' ? members(a.p_members) : []; } if (a.p_comments_enabled != null) p.commentsEnabled = !!a.p_comments_enabled; return { data: view(p), error: null }; }
      case 'stream_delete': { const p = ownPost(a.p_id); if (!p) return bad('That post isn’t available.'); posts.splice(posts.indexOf(p), 1); for (let i = comments.length - 1; i >= 0; i--) if (comments[i].postId === p.id) comments.splice(i, 1); return { data: null, error: null }; }
      case 'stream_set_tag': { const p = ownPost(a.p_id); if (!p) return bad('That post isn’t available.'); p.tag = a.p_tag ?? null; return { data: null, error: null }; }
      case 'stream_react': { const p = posts.find(x => x.id === a.p_post); if (!p || !canSee(p)) return bad('That post isn’t available.'); p.reactors = p.reactors.filter(x => x !== ME); if (a.p_on) p.reactors.push(ME); return { data: view(p), error: null }; }
      case 'stream_report': return { data: null, error: null };
      case 'stream_comments': { const p = posts.find(x => x.id === a.p_post); if (!p || !canSee(p)) return bad('That post isn’t available.'); return { data: comments.filter(c => c.postId === p.id).sort((x, y) => x.createdAt.localeCompare(y.createdAt)).map(commentView), error: null }; }
      case 'stream_comment': { const p = posts.find(x => x.id === a.p_post); if (!p || !canSee(p)) return bad('That post isn’t available.'); if (!p.commentsEnabled) return bad('Comments are off for this post.'); const existing = comments.find(c => c.id === a.p_id); if (existing) return { data: commentView(existing), error: null }; const c = { id: String(a.p_id), postId: p.id, authorId: ME, body: String(a.p_body ?? '').trim(), createdAt: new Date().toISOString(), editedAt: null }; comments.push(c); return { data: commentView(c), error: null }; }
      case 'stream_edit_comment': { const c = comments.find(x => x.id === a.p_id && x.authorId === ME); if (!c) return bad('That comment isn’t available.'); c.body = String(a.p_body ?? '').trim(); c.editedAt = new Date().toISOString(); return { data: commentView(c), error: null }; }
      case 'stream_delete_comment': { const c = comments.find(x => x.id === a.p_id); if (!c || !(c.authorId === ME || posts.find(p => p.id === c.postId)?.authorId === ME)) return bad('That comment isn’t available.'); comments.splice(comments.indexOf(c), 1); return { data: null, error: null }; }
      case 'stream_notifications': return { data: notes.filter(n => (n.kind === 'reaction' && prefs.reactions) || (n.kind === 'comment' && prefs.comments) || (n.kind === 'friend-request' && prefs.friendRequests) || (n.kind === 'friend-accepted' && prefs.friendAccepted)).map(n => ({ id: n.id, kind: n.kind, actor: card(n.actorId), postId: n.postId, reaction: n.reaction, excerpt: n.excerpt, createdAt: n.createdAt, read: n.read })), error: null };
      case 'stream_mark_notifications_read': for (const n of notes) n.read = true; return { data: null, error: null };
      case 'stream_preferences': return { data: { ...prefs }, error: null };
      case 'set_stream_preferences': prefs = { showInNavigation: !!a.p_show_in_navigation, reactions: !!a.p_reactions, comments: !!a.p_comments, friendRequests: !!a.p_friend_requests, friendAccepted: !!a.p_friend_accepted }; return { data: { ...prefs }, error: null };
    }
    return undefined;
  };
}
