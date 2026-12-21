import React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { comicRoleLabel, type ComicPanel } from '@/lib/books/comics';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { STATUS_COLOR } from './Library';

const typeTitle = { issue: 'Single issue', collected: 'Collected edition', omnibus: 'Omnibus' } as const;

/**
 * Book page: what a comic edition contains and how much of that story has been read (Dec 2026).
 * Issues read through any edition count once; this panel never adds pages, time or streak days.
 */
export function ComicPanelCard({ panel, publisherCollection, onEdit }: { panel: ComicPanel; publisherCollection?: string | null; onEdit: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const collection = panel.type !== 'issue';
  const done = STATUS_COLOR.finished.tone;
  const percent = panel.total ? Math.round((panel.read / panel.total) * 100) : 0;
  const heading = collection
    ? panel.total ? `Contains ${panel.total} comic ${panel.total === 1 ? 'issue' : 'issues'}` : 'Contents not linked yet'
    : panel.runsText || 'Single issue';
  const readThrough = !collection && panel.runs[0]?.tiles[0]?.via.length ? panel.runs[0].tiles[0].via : [];
  return (
    <Card>
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <Text style={{ fontFamily: fonts.ui, fontSize: 11.52, lineHeight: 17.28, color: c.cardMuted }}>{typeTitle[panel.type]}</Text>
          {panel.status && (panel.editionFinished || panel.allRead || !collection || !panel.total) ? (
            <Text style={{ paddingVertical: 2, paddingHorizontal: 9, borderRadius: 999, overflow: 'hidden', backgroundColor: panel.editionFinished || panel.allRead ? withAlpha(done, 0.16) : withAlpha(c.primary, 0.14), fontFamily: fonts.uiSemibold, fontSize: 11.5, color: c.cardInk }}>
              {panel.editionFinished || panel.allRead ? '✓ ' : ''}{panel.status}
            </Text>
          ) : null}
        </View>
        <Text style={{ fontFamily: fonts.editorial, fontSize: 20.8, lineHeight: 27, color: c.cardInk }}>{heading}</Text>
        {collection && panel.runsText ? <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.6, lineHeight: 20, color: c.cardInk }}>{panel.runsText}</Text> : null}
        {collection && panel.total ? (
          <View style={{ gap: 6 }}>
            <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: panel.total, now: panel.read }} style={{ height: 6, borderRadius: 3, backgroundColor: mixColor(c.surfaceControl, 0.8), overflow: 'hidden' }}>
              <View style={{ width: `${percent}%`, height: 6, backgroundColor: c.primary }} />
            </View>
            <Text style={{ fontFamily: fonts.ui, fontSize: 12.48, lineHeight: 18.72, color: c.cardMuted }}>
              <Text style={{ fontFamily: fonts.uiBold, color: c.cardInk }}>{panel.read}</Text> of {panel.total} issues read
              {panel.editionFinished && !panel.allRead ? ' · this edition is finished' : ''}
              {panel.allRead && !panel.editionFinished ? ' · through other editions' : ''}
            </Text>
          </View>
        ) : null}
        {panel.runs.map((run) => (
          <View key={`${run.series}${run.label ?? ''}${run.from}`} style={{ gap: 6 }}>
            {collection ? (
              <Text style={{ fontFamily: fonts.ui, fontSize: 12.48, lineHeight: 18, color: c.cardMuted }}>
                Original series: <Text style={{ fontFamily: fonts.uiSemibold, color: c.cardInk }}>{run.series}{run.label ? ` ${run.label}` : ''}</Text> · read in order
              </Text>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {run.tiles.map((tile) => (
                <View key={tile.key} accessibilityLabel={`Issue ${tile.label}${tile.read ? ', read' : ''}`} style={{ minWidth: 42, height: 34, paddingHorizontal: 8, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 3, borderWidth: 1, borderColor: tile.read ? withAlpha(done, 0.55) : c.border, backgroundColor: tile.read ? withAlpha(done, 0.14) : mixColor(c.surfaceControl, 0.6) }}>
                  {tile.read ? <Icon name="check" size={11} color={done} /> : null}
                  <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.5, color: c.cardInk }}>{tile.label}</Text>
                </View>
              ))}
            </View>
          </View>
        ))}
        {panel.truncated ? <Text variant="meta" tone="muted">Showing the first 60 issues.</Text> : null}
        {readThrough.length ? (
          <Text style={{ fontFamily: fonts.ui, fontSize: 12.48, lineHeight: 18.72, color: c.cardMuted }}>
            Read through <Text style={{ fontFamily: fonts.uiSemibold, color: c.cardInk }}>{readThrough.map((v) => v.title).join(', ')}</Text>
          </Text>
        ) : null}
        {panel.related.length ? (
          <View style={{ gap: 6 }}>
            <Text variant="eyebrow" tone="muted">Also in your library</Text>
            {panel.related.map((r) => (
              <Pressable key={r.id} accessibilityRole="link" onPress={() => router.push({ pathname: '/books/[id]', params: { id: r.id } })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, opacity: pressed ? 0.7 : 1 })}>
                <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.uiSemibold, fontSize: 13.6, color: c.link }}>{r.title}</Text>
                <Text style={{ fontFamily: fonts.ui, fontSize: 12, color: c.cardMuted }}>{typeTitle[r.type]}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        {panel.contributors.length ? (
          <View style={{ gap: 4 }}>
            <Text variant="eyebrow" tone="muted">Creators</Text>
            {panel.contributors.map((p) => (
              <Text key={`${p.name}${p.role}`} style={{ fontFamily: fonts.ui, fontSize: 13.6, lineHeight: 20, color: c.cardMuted }}>
                <Text style={{ fontFamily: fonts.uiSemibold, color: c.cardInk }}>{p.name}</Text> · {comicRoleLabel[p.role]}
              </Text>
            ))}
          </View>
        ) : null}
        {publisherCollection ? (
          <View style={{ gap: 4 }}>
            <Text variant="eyebrow" tone="muted">Other publication relationships</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: 13.6, lineHeight: 20, color: c.cardMuted }}>
              <Text style={{ fontFamily: fonts.uiSemibold, color: c.cardInk }}>{publisherCollection}</Text> · Publisher collection · No required reading order
            </Text>
          </View>
        ) : null}
        <Text variant="meta" tone="link" onPress={onEdit}>{panel.unlinked || !panel.total ? 'Add or correct contents' : 'Correct contents or creators'}</Text>
      </View>
    </Card>
  );
}
