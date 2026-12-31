"use client";
import { useEffect, useMemo, useState } from "react";
import { pageTree, pageSubtree, isDone, type MuseList } from "@/lib/lists/model";
import { shareSnapshot } from "@/lib/lists/share";
import { readThemePreference } from "@/lib/theme-preference";
import { allThemes, shownThemes } from "@/lib/themes";
import { MuseChoiceMenu } from "../MuseChoiceMenu";
import { MuseIcon } from "../MuseIcon";
import { MuseModal } from "../MuseModal";
import { updatePage, useLists } from "./ListsStore";

type Link = { id: string; pageId: string | null; includeSubpages: boolean; theme: string | null; showCosts: boolean; createdAt: string; lastViewedAt: string | null; url: string | null };
const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const call = async (path: string, init?: RequestInit) => { const r = await fetch(`/api/spaces/share${path}`, { ...init, cache: "no-store" }).catch(() => null), body = await r?.json().catch(() => null); if (!r?.ok) throw Error(body?.error ?? "Muse couldn’t reach your links. Please try again."); return body; };

/** Share a space or one page with a read-only link. Shows what stays private before anything is shared. */
export function ShareDialog({ list, pageId, today, onClose }: { list: MuseList; pageId: string | null; today: string; onClose: () => void }) {
  const s = useLists(), tree = useMemo(() => pageTree(s.pages, list.id), [s.pages, list.id]), page = pageId ? s.pages.find((p) => p.id === pageId) : undefined;
  const under = useMemo(() => { const ids = pageId ? pageSubtree(s.pages, pageId) : null, top = tree.find((x) => x.page.id === pageId)?.depth ?? 0; return ids ? tree.filter((x) => x.page.id !== pageId && ids.has(x.page.id)).map((x) => ({ ...x, depth: x.depth - top })) : []; }, [s.pages, tree, pageId]);
  const [whole, setWhole] = useState(!page), [subpages, setSubpages] = useState(true), [costs, setCosts] = useState(false), [theme, setTheme] = useState<string>(() => readThemePreference());
  const [links, setLinks] = useState<Link[] | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(""), [copied, setCopied] = useState(""), [ending, setEnding] = useState<string | null>(null);
  useEffect(() => { let live = true; call(`?list=${list.id}`).then((r) => { if (live) setLinks(r.links); }, (e: Error) => { if (live) { setLinks([]); setError(e.message); } }); return () => { live = false; }; }, [list.id]);

  const choices = whole ? tree : under;

  // The very same filter the server uses, run here to say what a visitor would and wouldn't get.
  const preview = useMemo(() => shareSnapshot({ list, pages: s.pages.filter((p) => p.listId === list.id), sections: s.sections, blocks: s.blocks, items: s.items, done: (i) => isDone(i, s.events, today) },
    { pageId: whole ? null : pageId, includeSubpages: subpages, showCosts: costs }, { photo: (p) => p }), [list, s, whole, pageId, subpages, costs, today]);
  const kept = preview ? [
    preview.withheld.privateFields.length ? `Private details: ${preview.withheld.privateFields.slice(0, 6).join(", ")}${preview.withheld.privateFields.length > 6 ? "…" : ""}` : "",
    preview.withheld.costs ? "Costs and budgets" : "", preview.withheld.notes ? "Notes inside checklist items" : "",
    preview.withheld.mirrors ? `${preview.withheld.mirrors} ${preview.withheld.mirrors === 1 ? "card" : "cards"} mirrored from somewhere that isn’t shared` : "",
    whole && preview.withheld.pages.length ? `Pages left out: ${preview.withheld.pages.slice(0, 4).join(", ")}${preview.withheld.pages.length > 4 ? "…" : ""}` : "",
  ].filter(Boolean) : [];
  const copy = async (l: Link, asked = true) => { if (!l.url) return; try { await navigator.clipboard.writeText(l.url); setCopied(l.id); window.setTimeout(() => setCopied(""), 2200); } catch { if (asked) setError("Your browser didn’t allow copying. Select the link and copy it."); } };
  const make = async () => { setBusy(true); setError(""); try { const { link } = await call("", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ listId: list.id, pageId: whole ? null : pageId, includeSubpages: subpages, theme, showCosts: costs }) }); setLinks((x) => [link, ...(x ?? [])]); void copy(link, false); } catch (e) { setError((e as Error).message); } setBusy(false); };
  const end = async (id: string) => { setError(""); try { await call(`?id=${id}`, { method: "DELETE" }); setLinks((x) => (x ?? []).filter((l) => l.id !== id)); } catch (e) { setError((e as Error).message); } setEnding(null); };
  const nameOf = (l: Link) => l.pageId ? s.pages.find((p) => p.id === l.pageId)?.title ?? "A page" : `All of ${list.title}`;

  return <MuseModal id="space-share" label="Share" title="Share a read-only link" returnFocus={null} onClose={onClose}>
    <div className="muse-share">
      <p className="small-label">Anyone with the link can look, without an account. Nobody can change anything, and it always shows the current version.</p>
      {page && <div className="muse-segmented" role="group" aria-label="What to share">
        <button type="button" aria-pressed={!whole} onClick={() => setWhole(false)}>This page</button><button type="button" aria-pressed={whole} onClick={() => setWhole(true)}>All of {list.title}</button></div>}
      {choices.length > 0 && <label className="muse-check-row"><input type="checkbox" checked={subpages} onChange={(e) => setSubpages(e.target.checked)} />Include {whole ? "its pages" : "its subpages"}</label>}
      {subpages && choices.length > 0 && <fieldset className="muse-share-pages"><legend>Pages in every link to this space</legend>
        {choices.map(({ page: p, depth }) => <label key={p.id} className="muse-check-row" style={{ paddingInlineStart: `${(depth - 1) * 16}px` }}><input type="checkbox" checked={!p.shareHidden} onChange={(e) => void updatePage(p.id, { shareHidden: !e.target.checked })} />{p.title}</label>)}
        <small className="small-label">A page left out takes its subpages with it. Pages you add or move in later start left out until you tick them here.</small></fieldset>}
      <label className="muse-check-row"><input type="checkbox" checked={costs} onChange={(e) => setCosts(e.target.checked)} />Show costs and budgets</label>
      <div className="muse-share-theme"><span className="small-label">Theme visitors see</span><MuseChoiceMenu label="Theme" icon="themes" valueLabel={allThemes.find((t) => t.id === theme)?.name ?? "Muse"} options={shownThemes.map((t) => ({ id: t.id, label: t.name }))} selectedIds={[theme]} onSelect={setTheme} /></div>
      {!preview ? <p className="muse-share-kept" data-warn>This page is left out of shared links, or sits under one that is. Include it above (All of {list.title}) to share it.</p>
        : <div className="muse-share-kept"><strong><MuseIcon name="eye-off" size={14} />Stays private</strong>{kept.length ? <ul>{kept.map((k) => <li key={k}>{k}</li>)}</ul> : <p>Nothing here is marked private, so everything {whole ? "in this space" : "on this page"} will show.</p>}<small className="small-label">Muse can’t tell what’s private inside notes and free text, so give those a quick read.</small></div>}
      <button type="button" className="muse-button button-primary" disabled={busy || !preview} onClick={() => void make()}><MuseIcon name="share" size={15} />{busy ? "Making your link…" : "Make a link"}</button>
      {error && <p className="field-error" role="alert">{error}</p>}
      {links && links.length > 0 && <section className="muse-share-links" aria-label="Links that are on"><h3>Links that are on</h3><ul>{links.map((l) => <li key={l.id}>
        <div><strong>{nameOf(l)}</strong><small>Made {when(l.createdAt)} · {l.lastViewedAt ? `last opened ${when(l.lastViewedAt)}` : "not opened yet"}{l.showCosts ? " · shows costs" : ""}</small></div>
        {l.url ? <input readOnly value={l.url} aria-label={`Link to ${nameOf(l)}`} onFocus={(e) => e.target.select()} /> : <small>This link still works, but can’t be shown again. Turn it off and make a new one to copy it.</small>}
        {ending === l.id ? <span className="muse-share-row"><small>Anyone using it loses access now. It can’t be turned back on.</small><button type="button" className="muse-button" onClick={() => void end(l.id)}>Turn it off</button><button type="button" className="text-button" onClick={() => setEnding(null)}>Keep it on</button></span>
          : <span className="muse-share-row">{l.url && <><button type="button" className="muse-button" onClick={() => void copy(l)}><MuseIcon name={copied === l.id ? "check" : "link"} size={14} />{copied === l.id ? "Copied" : "Copy link"}</button><a className="text-button" href={l.url} target="_blank" rel="noopener noreferrer">See what they see</a></>}<button type="button" className="text-button" onClick={() => setEnding(l.id)}>Turn off…</button></span>}
      </li>)}</ul></section>}
    </div>
  </MuseModal>;
}
