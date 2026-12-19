import type { ReactNode } from 'react';
import { HStack, VStack, ZStack, Text, Image, Link, Spacer, RoundedRectangle, Circle, Rectangle, Capsule } from '@expo/ui/swift-ui';
import { font, foregroundStyle, frame, padding, lineLimit, background, containerBackground, widgetURL, monospacedDigit, accessibilityLabel, privacySensitive, strokeBorder, shadow, clipShape, kerning, minimumScaleFactor, offset, resizable, aspectRatio, widgetAccentedRenderingMode, activityBackgroundTint, multilineTextAlignment, layoutPriority } from '@expo/ui/swift-ui/modifiers';
import { createWidget, createLiveActivity, type WidgetEnvironment, type LiveActivityEnvironment } from 'expo-widgets';
import type { ReadingSnapshot, ReadingActivitySnapshot } from './model';

/*
 * Muse Reading surfaces, drawn from Stephanie's two references (2026-12-18): the square "Currently reading" card and
 * the "Reading · title" pill with the rainbow clock. Near-black, a prismatic rim with a soft glow, gold sparkles, a
 * pink-framed cover, Fraunces for titles and numbers, Plus Jakarta for labels (Muse's own fonts, bundled into the
 * extension by plugins/withReadingWidgetResources). The Lock Screen keeps the first plum-to-teal reading gradient.
 *
 * These functions are serialized into an isolated WidgetKit runtime: every constant and helper MUST live inside them.
 */
export function ReadingWidgetView(p: ReadingSnapshot, e: WidgetEnvironment) {
  'widget';
  const small = e.widgetFamily === 'systemSmall';
  // Same layout in light and dark. Dark sits on the Lock Screen's plum-to-teal gradient; light on its daytime twin.
  const dark = true; // Muse's reading widget is dark only (Stephanie, 2026-12-18).
  const ink = dark ? '#fbf1ea' : '#2a1d3a', muted = dark ? '#d6cbe0' : '#6b5a7c', faint = dark ? '#8f84a0' : '#b7a9c6', gold = dark ? '#ffc94d' : '#e5a213', lavender = dark ? '#d9a6ff' : '#9b4fe0';
  const track = dark ? '#3a3346' : '#e7ddef', rule = dark ? '#ffffff30' : '#2a1d3a22', panel = dark ? '#0d0b13' : '#fffaff', coverBlank = dark ? '#2a2034' : '#efe4f5';
  const pinkStar = dark ? '#ffc6d9' : '#ff6fb0', lilacStar = dark ? '#e7a6ff' : '#b56cf0', tinyStar = dark ? '#f3d9a6' : '#e5a213';
  const rim = { type: 'angularGradient' as const, colors: ['#ff3fa4', '#c45cff', '#8a7bff', '#ffcf5a', '#6cf08a', '#29d3f2', '#5f7bff', '#ff5fb8', '#ff3fa4'], center: { x: 0.5, y: 0.5 } };
  const number = { type: 'linearGradient' as const, colors: dark ? ['#ff5fb8', '#ffd25e', '#5fe0ff'] : ['#e8368f', '#f08a1c', '#1aa6d6'], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } };
  const heart = { type: 'linearGradient' as const, colors: ['#9af06a', '#ffd25e', '#ff6fb0', '#ff4fa8', '#e2439c'], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } };
  const button = { type: 'linearGradient' as const, colors: ['#ff4f9e', '#d23fc6', '#7b3fb8'], startPoint: { x: 0, y: 0.5 }, endPoint: { x: 1, y: 0.5 } };
  const emptyCover = { type: 'linearGradient' as const, colors: dark ? ['#4a1d5c', '#2a1840', '#13243a'] : ['#f9d3ea', '#e6d6fb', '#cfeff2'], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } };
  const night = { type: 'linearGradient' as const, colors: dark ? ['#201421', '#11121d', '#10272c'] : ['#fde8f3', '#f5eefe', '#e3f6f6'], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } };
  const sans = (size: number, w: 'Regular' | 'Medium' | 'Semibold' | 'Bold' = 'Regular') => font({ family: `MuseJakarta${w}`, size });
  const serif = (size: number, w: 'Semibold' | 'Bold' = 'Semibold') => font({ family: `MuseFraunces${w}`, size });
  const sparkle = (size: number, color: string) => <Text modifiers={[font({ size }), foregroundStyle(color), shadow({ radius: 3, color })]}>✦</Text>;

  // The cover sits in a pink frame with a soft pink glow, like the Books page.
  const cover = (w: number, h: number, r: number) => <ZStack modifiers={[frame({ width: w, height: h }), shadow({ radius: 8, color: '#ff4fa870' })]}>
    {p.cover
      ? <Image uiImage={p.cover} modifiers={[resizable(), widgetAccentedRenderingMode('fullColor'), aspectRatio({ contentMode: 'fill' }), frame({ width: w, height: h }), clipShape('roundedRectangle', r)]} />
      : p.empty
        ? <ZStack modifiers={[frame({ width: w, height: h }), background(emptyCover), clipShape('roundedRectangle', r)]}>
            <Text modifiers={[font({ size: w * 0.5 }), foregroundStyle(number), shadow({ radius: 8, color: '#ffd25e90' })]}>✦</Text>
            <VStack modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topTrailing' }), padding({ top: h * 0.12, trailing: w * 0.14 })]}><Text modifiers={[font({ size: w * 0.16 }), foregroundStyle(pinkStar)]}>✦</Text></VStack>
            <VStack modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'bottomLeading' }), padding({ bottom: h * 0.14, leading: w * 0.16 })]}><Text modifiers={[font({ size: w * 0.13 }), foregroundStyle(lilacStar)]}>✦</Text></VStack>
          </ZStack>
        : <ZStack modifiers={[frame({ width: w, height: h }), background(coverBlank), clipShape('roundedRectangle', r)]}>
            <Text modifiers={[serif(w > 60 ? 13 : 9), foregroundStyle(muted), lineLimit(4), padding({ all: 5 }), minimumScaleFactor(0.7)]}>{p.title}</Text>
          </ZStack>}
    <RoundedRectangle cornerRadius={r} modifiers={[foregroundStyle('#00000000'), strokeBorder({ content: '#ff4fa8', style: { lineWidth: 2 }, shape: 'roundedRectangle', cornerRadius: r }), frame({ width: w, height: h })]} />
  </ZStack>;

  // A rainbow bar with a pink knob, built from 50 equal segments so it fills any widget width.
  // The rainbow runs along the filled part only (green, cyan, violet, then pink at the knob), like the reference.
  const bar = (height: number, knob: number) => {
    const n = 50, filled = p.percent == null ? 0 : Math.max(0, Math.min(n, Math.round((p.percent / 100) * n)));
    const cells = Array.from({ length: n }, (_, i) => i);
    const stops = [[138, 240, 110], [79, 216, 255], [196, 92, 255], [255, 79, 168]];
    const tone = (i: number) => {
      const t = filled <= 1 ? 1 : i / (filled - 1), x = t * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(x)), f = x - k;
      return '#' + stops[k]!.map((c, j) => Math.round(c + (stops[k + 1]![j]! - c) * f).toString(16).padStart(2, '0')).join('');
    };
    return <ZStack modifiers={[frame({ height: knob }), accessibilityLabel(p.percent == null ? 'Progress not recorded' : `${p.percent}% complete`)]}>
      <HStack spacing={0} modifiers={[frame({ height }), background(track), clipShape('capsule')]}>
        {cells.map(i => <Rectangle key={i} modifiers={[foregroundStyle(i < filled ? tone(i) : track), frame({ maxWidth: Infinity }), frame({ height })]} />)}
      </HStack>
      {p.percent != null ? <HStack spacing={0}>
        {cells.map(i => i === Math.max(0, filled - 1)
          ? <ZStack key={i} modifiers={[frame({ maxWidth: Infinity }), frame({ height: knob })]}>
              <Circle modifiers={[foregroundStyle('#ff3f9b'), frame({ width: knob, height: knob }), shadow({ radius: 5, color: '#ff4fa8' })]} />
              <Circle modifiers={[foregroundStyle('#ffffff'), frame({ width: knob * 0.45, height: knob * 0.45 })]} />
            </ZStack>
          : <Rectangle key={i} modifiers={[foregroundStyle('#00000000'), frame({ maxWidth: Infinity }), frame({ height: knob })]} />)}
      </HStack> : null}
    </ZStack>;
  };

  const flame = (size: number, label: number) => <HStack spacing={size * 0.2} alignment="center">
    <Text modifiers={[font({ size: size * 0.78 }), shadow({ radius: 6, color: '#ff8a3d90' })]}>🔥</Text>
    <Text modifiers={[serif(size, 'Bold'), foregroundStyle(number), monospacedDigit(), lineLimit(1)]}>{p.streak}</Text>
    <Text modifiers={[sans(label, 'Medium'), foregroundStyle(ink)]}>{p.streak === 1 ? 'day' : 'days'}</Text>
  </HStack>;

  // The card paints its own gradient (iOS drops the container background in Clear and Tinted Home Screens),
  // clips to the widget's real corner shape, and keeps the rainbow rim inset so its corners never get cut.
  const card = (content: ReactNode, radius: number) => <ZStack modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity }), containerBackground(night, 'widget'), clipShape('containerRelativeShape'), widgetURL(p.url), privacySensitive()]}>
    <Rectangle modifiers={[foregroundStyle(night), frame({ maxWidth: Infinity, maxHeight: Infinity })]} />
    <RoundedRectangle cornerRadius={radius} modifiers={[foregroundStyle('#00000000'), strokeBorder({ content: rim, style: { lineWidth: 2.5 }, shape: 'roundedRectangle', cornerRadius: radius }), shadow({ radius: 6, color: '#c45cff90' }), padding({ all: 3 })]} />
    {content}
  </ZStack>;

  // Small: the large card in miniature (sparkles, framed cover, caps, title, progress and the Continue pill),
  // without the big streak pill; the streak rides along as a little flame chip.
  if (small) {
    return card(<ZStack>
      <VStack spacing={0} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topTrailing' }), padding({ top: 9, trailing: 14 })]}>{sparkle(9, gold)}</VStack>
      <VStack spacing={0} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'bottomLeading' }), padding({ bottom: 44, leading: 7 })]}>{sparkle(7, pinkStar)}</VStack>
      <VStack alignment="leading" spacing={0} modifiers={[padding({ top: 14, leading: 13, trailing: 12, bottom: 12 }), frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' })]}>
        <HStack alignment="top" spacing={9}>
          {cover(48, 72, 6)}
          <VStack alignment="leading" spacing={2} modifiers={[frame({ maxWidth: Infinity, alignment: 'leading' }), frame({ height: 72 })]}>
            <Text modifiers={[sans(6.5, 'Semibold'), kerning(1.4), foregroundStyle(lavender), lineLimit(1), minimumScaleFactor(0.8)]}>{p.empty ? 'READING MAGIC' : p.audiobook ? 'LISTENING' : 'READING'}</Text>
            <Text modifiers={[serif(14), foregroundStyle(ink), lineLimit(2), minimumScaleFactor(0.75)]}>{p.title}</Text>
            <Text modifiers={[sans(9, 'Medium'), foregroundStyle(muted), lineLimit(p.empty ? 2 : 1)]}>{p.author}</Text>
            <Spacer minLength={0} />
            {!p.empty && p.streak > 0 ? <HStack spacing={2}><Text modifiers={[font({ size: 9 })]}>🔥</Text><Text modifiers={[serif(12, 'Bold'), foregroundStyle(number)]}>{p.streak}</Text><Text modifiers={[sans(8, 'Medium'), foregroundStyle(ink)]}>{p.streak === 1 ? 'day' : 'days'}</Text></HStack>
              : !p.empty ? <HStack spacing={3}><Text modifiers={[serif(10.5), foregroundStyle(number), lineLimit(1), minimumScaleFactor(0.7)]}>Start a streak</Text><Image systemName="heart" size={9} color="#ff4fa8" /></HStack> : null}
          </VStack>
        </HStack>
        <Spacer minLength={6} />
        {p.empty ? <HStack spacing={4}><Text modifiers={[serif(12), foregroundStyle(number), lineLimit(1), minimumScaleFactor(0.8)]}>Start a reading streak</Text><Image systemName="heart" size={11} color="#ff4fa8" /></HStack> : <VStack alignment="leading" spacing={3}>
          <HStack alignment="lastTextBaseline" spacing={4}>
            {p.percent != null ? <Text modifiers={[sans(16, 'Bold'), foregroundStyle(ink), monospacedDigit()]}>{`${p.percent}%`}</Text> : null}
            <Spacer minLength={0} />
            <Text modifiers={[sans(8.5, 'Medium'), foregroundStyle(muted), lineLimit(1)]}>{p.total ? `${p.page} of ${p.total}` : p.page ? `Page ${p.page}` : ''}</Text>
          </HStack>
          {bar(5, 11)}
        </VStack>}
        <Spacer minLength={6} />
        <HStack spacing={5} modifiers={[frame({ maxWidth: Infinity }), frame({ height: 26 }), background(button), clipShape('capsule'), shadow({ radius: 6, color: '#ff4fa860' }), accessibilityLabel(p.action)]}>
          <Image systemName="play" size={11} color="#ffffff" />
          <Text modifiers={[sans(11, 'Semibold'), foregroundStyle('#ffffff'), lineLimit(1)]}>{p.empty ? 'Open Books' : p.audiobook ? 'Continue' : 'Continue reading'}</Text>
        </HStack>
      </VStack>
    </ZStack>, 20);
  }

  return card(<ZStack>
    <VStack spacing={0} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }), padding({ top: 12, leading: 42 })]}>{sparkle(14, '#ffc6d9')}</VStack>
    <VStack alignment="trailing" spacing={0} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topTrailing' }), padding({ top: 9, trailing: 22 })]}>
      {sparkle(11, '#e7a6ff')}
      <HStack modifiers={[padding({ trailing: 20 })]}>{sparkle(13, gold)}</HStack>
    </VStack>
    <VStack alignment="leading" spacing={0} modifiers={[padding({ top: 36, leading: 18, trailing: 16, bottom: 18 }), frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' })]}>
      <HStack alignment="top" spacing={16}>
        {cover(120, 180, 11)}
        <VStack alignment="leading" spacing={4} modifiers={[frame({ maxWidth: Infinity, alignment: 'leading' }), frame({ height: 180 })]}>
          <Text modifiers={[sans(11, 'Semibold'), kerning(2.6), foregroundStyle(lavender), lineLimit(1), minimumScaleFactor(0.8)]}>{p.empty ? 'A LITTLE READING MAGIC' : p.audiobook ? 'CURRENTLY LISTENING' : 'CURRENTLY READING'}</Text>
          <Text modifiers={[serif(24), foregroundStyle(ink), lineLimit(2), minimumScaleFactor(0.7)]}>{p.title}</Text>
          <Text modifiers={[sans(15, 'Medium'), foregroundStyle(muted), lineLimit(p.empty ? 2 : 1), padding({ top: p.empty ? 8 : 0 })]}>{p.author}</Text>
          {p.started || p.readTime ? <HStack spacing={6} modifiers={[padding({ top: 3 })]}>
            {p.started ? <HStack spacing={4}><Image systemName="calendar" size={12} color={gold} /><Text modifiers={[sans(11.5, 'Medium'), foregroundStyle(muted), lineLimit(1)]}>{p.started}</Text></HStack> : null}
            {p.started && p.readTime ? <Rectangle modifiers={[foregroundStyle(rule), frame({ width: 1, height: 12 })]} /> : null}
            {p.readTime ? <HStack spacing={4}><Image systemName="timer" size={12} color={gold} /><Text modifiers={[sans(11.5, 'Medium'), foregroundStyle(muted), lineLimit(1)]}>{p.readTime}</Text></HStack> : null}
          </HStack> : null}
          <Spacer />
          {p.empty ? null : <VStack alignment="leading" spacing={5}>
            <HStack alignment="lastTextBaseline" spacing={4}>
              {p.percent != null ? <Text modifiers={[sans(34, 'Bold'), foregroundStyle(ink), monospacedDigit()]}>{`${p.percent}%`}</Text> : null}
              <Spacer />
              <Text modifiers={[sans(11.5, 'Medium'), foregroundStyle(muted), lineLimit(1)]}>{p.total ? `${p.page} of ${p.total} pages` : p.page ? `Page ${p.page}` : 'Progress not recorded'}</Text>
            </HStack>
            {bar(9, 18)}
          </VStack>}
        </VStack>
      </HStack>
      <Spacer minLength={6} />
      <Link destination={p.url} modifiers={[accessibilityLabel(p.action)]}>
        <HStack spacing={10} modifiers={[frame({ maxWidth: Infinity }), frame({ height: 44 }), background(button), clipShape('capsule'), shadow({ radius: 8, color: '#ff4fa860' })]}>
          <Image systemName="play" size={19} color="#ffffff" />
          <Text modifiers={[sans(17, 'Semibold'), foregroundStyle('#ffffff'), lineLimit(1)]}>{p.action}</Text>
        </HStack>
      </Link>
      <Spacer minLength={6} />
      {p.empty ? <ZStack>
        <RoundedRectangle cornerRadius={22} modifiers={[foregroundStyle(panel)]} />
        <RoundedRectangle cornerRadius={22} modifiers={[foregroundStyle('#00000000'), strokeBorder({ content: rim, style: { lineWidth: 1.5 }, shape: 'roundedRectangle', cornerRadius: 22 })]} />
        <HStack spacing={10} modifiers={[padding({ horizontal: 16, vertical: 14 })]}>
          {sparkle(12, gold)}
          <VStack alignment="leading" spacing={2} modifiers={[frame({ maxWidth: Infinity, alignment: 'leading' })]}>
            <Text modifiers={[serif(16), foregroundStyle(number), lineLimit(1)]}>Start a reading streak</Text>
            <Text modifiers={[sans(11, 'Medium'), foregroundStyle(muted), lineLimit(1)]}>One page today lights the first heart</Text>
          </VStack>
          <Image systemName="heart" size={20} color="#ff4fa8" modifiers={[shadow({ radius: 5, color: '#ff4fa890' })]} />
        </HStack>
      </ZStack> : <ZStack>
        <RoundedRectangle cornerRadius={22} modifiers={[foregroundStyle(panel)]} />
        <RoundedRectangle cornerRadius={22} modifiers={[foregroundStyle('#00000000'), strokeBorder({ content: rim, style: { lineWidth: 1.5 }, shape: 'roundedRectangle', cornerRadius: 22 })]} />
        <HStack spacing={10} modifiers={[padding({ horizontal: 14, vertical: 8 })]}>
          {flame(32, 15)}
          <Rectangle modifiers={[foregroundStyle('#ffffff30'), frame({ width: 1, height: 34 })]} />
          <HStack spacing={0} modifiers={[frame({ maxWidth: Infinity })]}>
            {p.week.map((d, i) => <VStack key={i} spacing={2} modifiers={[frame({ maxWidth: Infinity })]}>
              <Text modifiers={[font({ size: 7 }), foregroundStyle(d.read ? tinyStar : '#00000000')]}>✦</Text>
              {d.today
                ? <ZStack modifiers={[frame({ width: 24, height: 24 })]}>
                    <Circle modifiers={[foregroundStyle('#00000000'), strokeBorder({ content: '#8cff3a', style: { lineWidth: 1.6 }, shape: 'circle' }), shadow({ radius: 4, color: '#8cff3a90' })]} />
                    {d.read ? <Image systemName="heart.fill" size={13} modifiers={[foregroundStyle(heart)]} /> : <Image systemName="heart" size={11} color="#ff4fa8" />}
                  </ZStack>
                : d.read
                  ? <Image systemName="heart.fill" size={17} modifiers={[foregroundStyle(heart), shadow({ radius: 4, color: '#ff4fa870' }), frame({ height: 24 })]} />
                  : <Image systemName="heart" size={15} color={faint} modifiers={[frame({ height: 24 })]} />}
              <Text modifiers={[sans(9, 'Semibold'), foregroundStyle(ink)]}>{d.label}</Text>
            </VStack>)}
          </HStack>
        </HStack>
      </ZStack>}
    </VStack>
  </ZStack>, 20);
}

export function ReadingActivityView(p: ReadingActivitySnapshot, e: LiveActivityEnvironment) {
  'widget';
  const ink = '#fbf1ea', muted = '#d6cbe0', gold = '#f3d9a6';
  const clockInk = { type: 'linearGradient' as const, colors: ['#ff4fa8', '#ffb347', '#ffe066', '#7ef08a', '#4fd8ff', '#7a8cff'], startPoint: { x: 0, y: 0.5 }, endPoint: { x: 1, y: 0.5 } };
  const number = { type: 'linearGradient' as const, colors: ['#ff5fb8', '#ffd25e', '#5fe0ff'], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } };
  const rim = { type: 'angularGradient' as const, colors: ['#ff3fa4', '#c45cff', '#8a7bff', '#ffcf5a', '#6cf08a', '#29d3f2', '#5f7bff', '#ff5fb8', '#ff3fa4'], center: { x: 0.5, y: 0.5 } };
  const pill = { type: 'linearGradient' as const, colors: ['#ff4f9e', '#d23fc6', '#7b3fb8'], startPoint: { x: 0, y: 0.5 }, endPoint: { x: 1, y: 0.5 } };
  const lock = { type: 'linearGradient' as const, colors: ['#201421', '#11121d', '#10272c'], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } };
  const sans = (size: number, w: 'Regular' | 'Medium' | 'Semibold' | 'Bold' = 'Medium') => font({ family: `MuseJakarta${w}`, size });
  const serif = (size: number) => font({ family: 'MuseFrauncesBold', size });
  const paused = p.phase === 'paused';
  const status = e.isStale ? 'Open Muse to check this sitting' : `${paused ? 'Paused' : p.audiobook ? 'Listening' : 'Reading'} · ${p.title}`;

  const clock = (size: number, width?: number) => {
    // A live timer only ticks every second as plain one-colour text; a gradient (tested on device 2026-12-19), glow or
    // shrink-to-fit makes iOS redraw it as a picture about every 15 seconds. Running clock: solid light blue,
    // the sparkle colour '#7fe7ff' (Stephanie's pick). The paused, static clock keeps the rainbow.
    const fit = width ? [multilineTextAlignment('trailing'), frame({ width, alignment: 'trailing' as const })] : [layoutPriority(1)];
    return paused
      ? <Text modifiers={[serif(size), foregroundStyle(clockInk), monospacedDigit(), lineLimit(1), minimumScaleFactor(0.6), ...fit]}>{p.pausedClock}</Text>
      : <Text date={new Date(p.origin)} dateStyle="timer" modifiers={[serif(size), foregroundStyle('#7fe7ff'), monospacedDigit(), lineLimit(1), ...fit]} />;
  };
  const cover = (w: number, h: number, r: number, line = 2) => <ZStack modifiers={[frame({ width: w, height: h }), shadow({ radius: 6, color: '#ff4fa870' })]}>
    {p.cover
      ? <Image uiImage={p.cover} modifiers={[resizable(), widgetAccentedRenderingMode('fullColor'), aspectRatio({ contentMode: 'fill' }), frame({ width: w, height: h }), clipShape('roundedRectangle', r)]} />
      : <ZStack modifiers={[frame({ width: w, height: h }), background('#2a2034'), clipShape('roundedRectangle', r)]}><Image systemName={p.audiobook ? 'headphones' : 'book.closed.fill'} size={w * 0.42} color="#f0a8df" /></ZStack>}
    <RoundedRectangle cornerRadius={r} modifiers={[foregroundStyle('#00000000'), strokeBorder({ content: '#ff4fa8', style: { lineWidth: line }, shape: 'roundedRectangle', cornerRadius: r }), frame({ width: w, height: h })]} />
  </ZStack>;
  const flame = (size: number) => <HStack spacing={size * 0.18} alignment="center">
    <Text modifiers={[font({ size: size * 0.8 }), shadow({ radius: 6, color: '#ff8a3d90' })]}>🔥</Text>
    <Text modifiers={[serif(size), foregroundStyle(number), monospacedDigit(), lineLimit(1)]}>{p.streak}</Text>
    <Text modifiers={[sans(size * 0.5), foregroundStyle(ink)]}>{p.streak === 1 ? 'day' : 'days'}</Text>
  </HStack>;
  // Two drawn rounded bars: SF's pause.fill is too chunky and plain pause too thin.
  const pauseBars = (h: number, color: string) => <HStack spacing={h * 0.32}>
    <RoundedRectangle cornerRadius={h * 0.12} modifiers={[foregroundStyle(color), frame({ width: h * 0.26, height: h })]} />
    <RoundedRectangle cornerRadius={h * 0.12} modifiers={[foregroundStyle(color), frame({ width: h * 0.26, height: h })]} />
  </HStack>;
  // Pause/resume and Finish open this sitting in Muse, where the timer's recovery and save flow live.
  const controls = (size: number) => <HStack spacing={size * 0.28}>
    <Link destination={p.url} modifiers={[accessibilityLabel(paused ? 'Resume in Muse' : 'Pause in Muse')]}>
      <ZStack modifiers={[frame({ width: size, height: size }), shadow({ radius: 5, color: '#ff4fa870' })]}>
        <Circle modifiers={[foregroundStyle('#3a1530')]} />
        <Circle modifiers={[foregroundStyle('#00000000'), strokeBorder({ content: '#ff4fa8', style: { lineWidth: 2 }, shape: 'circle' })]} />
        {paused ? <Image systemName="play.fill" size={size * 0.38} color="#ffe3f1" /> : pauseBars(size * 0.36, '#ffe3f1')}
      </ZStack>
    </Link>
    <Link destination={p.url} modifiers={[accessibilityLabel('Finish and save in Muse')]}>
      <ZStack modifiers={[frame({ width: size, height: size })]}>
        <Circle modifiers={[foregroundStyle('#2b2733')]} />
        <Circle modifiers={[foregroundStyle('#00000000'), strokeBorder({ content: '#ffffff26', style: { lineWidth: 1 }, shape: 'circle' })]} />
        <Image systemName="checkmark" size={size * 0.44} color="#fff6ed" />
      </ZStack>
    </Link>
  </HStack>;
  const divider = (height: number) => <Rectangle modifiers={[foregroundStyle('#ffffff30'), frame({ width: 1, height })]} />;
  const sparkle = (size: number) => <Text modifiers={[font({ size }), foregroundStyle(gold), shadow({ radius: 3, color: gold })]}>✦</Text>;
  // A sparkle with a soft glow, nudged off the line so a row of them scatters like stars.
  const star = (size: number, color: string, x: number, y: number) => <Text modifiers={[font({ size }), foregroundStyle(color), shadow({ radius: size * 0.5, color }), offset({ x, y })]}>✦</Text>;
  const title = <Text modifiers={[sans(12.5), foregroundStyle(ink), lineLimit(1)]}>{status}</Text>;

  // Lock Screen: the pill. Cover, "Reading · title" over the rainbow clock, pause and stop, then the streak.
  const banner = <ZStack modifiers={[background(lock), activityBackgroundTint('#11121d'), privacySensitive()]}>
    <RoundedRectangle cornerRadius={24} modifiers={[foregroundStyle('#00000000'), strokeBorder({ content: rim, style: { lineWidth: 2 }, shape: 'roundedRectangle', cornerRadius: 24 }), shadow({ radius: 5, color: '#c45cff80' })]} />
    <HStack modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' }), padding({ leading: 6 })]}>{sparkle(9)}</HStack>
    <HStack modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topTrailing' }), padding({ top: 5, trailing: 12 })]}>{sparkle(8)}</HStack>
    <HStack spacing={10} modifiers={[padding({ horizontal: 16, vertical: 14 })]}>
      {cover(42, 48, 8)}
      <VStack alignment="leading" spacing={0} modifiers={[frame({ maxWidth: Infinity, alignment: 'leading' })]}>{title}<HStack spacing={10}>{clock(32)}<Spacer minLength={0} /><HStack spacing={4}>{star(7, '#ffc6d9', 0, -6)}{star(5, '#7fe7ff', 0, 6)}{star(8, gold, 0, -1)}{star(5, '#e7a6ff', 0, 7)}</HStack><Spacer minLength={0} />{controls(31)}</HStack></VStack>
      {divider(40)}
      {flame(26)}
    </HStack>
  </ZStack>;

  return {
    banner,
    bannerSmall: <HStack spacing={8} modifiers={[padding({ all: 8 })]}>{cover(24, 34, 4, 1.5)}<VStack alignment="leading" spacing={0}><Text modifiers={[sans(10), foregroundStyle(muted), lineLimit(1)]}>{status}</Text>{clock(20)}</VStack><Spacer />{flame(16)}</HStack>,
    // Dynamic Island, compact: the framed cover and the title by the camera, the rainbow clock on the other side.
        // Compact: title as long as the space beside the camera allows, sparkles filling toward the camera on both sides,
    // and the timer flush to the right edge.
    compactLeading: <HStack spacing={5} modifiers={[padding({ leading: 6 })]}>{cover(20, 27, 4, 1.5)}<Text modifiers={[sans(11, 'Semibold'), foregroundStyle(ink), lineLimit(1), frame({ maxWidth: 92, alignment: 'leading' })]}>{p.title}</Text>{star(7, '#ffc6d9', 0, -5)}{star(5, '#7fe7ff', 0, 5)}{star(6, gold, 0, -2)}</HStack>,
    compactTrailing: <HStack spacing={3} modifiers={[padding({ trailing: 4 })]}>{star(5, '#ff9fd0', 0, 5)}{star(6, '#e7a6ff', 0, -6)}{star(8, gold, 0, 4)}{clock(15, 58)}</HStack>,
    minimal: cover(18, 24, 4, 1.5),
    // Expanded: a scatter of stars either side of the camera, in the space above the content.
    expandedLeading: <HStack spacing={10} modifiers={[padding({ leading: 14, top: 6 })]}>{star(11, gold, 0, 6)}{star(7, '#ffc6d9', 0, -4)}{star(9, '#e7a6ff', 0, 8)}{star(5, '#fff6ed', 0, -2)}</HStack>,
    expandedTrailing: <HStack spacing={10} modifiers={[padding({ trailing: 14, top: 6 })]}>{star(5, '#fff6ed', 0, 4)}{star(9, '#7ee8ff', 0, -4)}{star(7, '#ffc6d9', 0, 8)}{star(12, gold, 0, 0)}</HStack>,
    // Expanded: the cover takes the full left height; beside it the title, the rainbow clock and streak, then
    // Pause and Finish as real buttons filling the rest of the width.
    expandedBottom: <HStack alignment="center" spacing={12} modifiers={[padding({ horizontal: 8, top: 2, bottom: 6 })]}>
      {cover(64, 94, 9)}
      <VStack alignment="leading" spacing={6} modifiers={[frame({ maxWidth: Infinity, alignment: 'leading' })]}>
        <Text modifiers={[sans(12.5), foregroundStyle(ink), lineLimit(1)]}>{status}</Text>
        <HStack alignment="center" spacing={6}>{clock(32)}<Spacer minLength={4} />{flame(22)}</HStack>
        <HStack spacing={8}>
          <Link destination={p.url} modifiers={[accessibilityLabel(paused ? 'Resume in Muse' : 'Pause in Muse')]}>
            <HStack spacing={6} modifiers={[frame({ maxWidth: Infinity }), frame({ height: 34 }), background(pill), clipShape('capsule'), shadow({ radius: 6, color: '#ff4fa870' })]}>
              {paused ? <Image systemName="play.fill" size={12} color="#ffffff" /> : pauseBars(12, '#ffffff')}
              <Text modifiers={[sans(13, 'Semibold'), foregroundStyle('#ffffff')]}>{paused ? 'Resume' : 'Pause'}</Text>
            </HStack>
          </Link>
          <Link destination={p.url} modifiers={[accessibilityLabel('Finish and save in Muse')]}>
            <ZStack modifiers={[frame({ maxWidth: Infinity }), frame({ height: 34 })]}>
              <Capsule modifiers={[foregroundStyle('#2b2733')]} />
              <Capsule modifiers={[foregroundStyle('#00000000'), strokeBorder({ content: rim, style: { lineWidth: 1.2 }, shape: 'capsule' })]} />
              <HStack spacing={6}><Image systemName="checkmark" size={13} color="#fff6ed" /><Text modifiers={[sans(13, 'Semibold'), foregroundStyle(ink)]}>Finish</Text></HStack>
            </ZStack>
          </Link>
        </HStack>
      </VStack>
    </HStack>,
  };
}
// Widget props are stored in the app group's UserDefaults, which cannot hold null (NSNull throws
// "Exception in HostFunction"). Missing keys read back as undefined, which the views treat like null.
export function plistSafe<T>(value: T): T {
  if (Array.isArray(value)) return value.map(plistSafe) as T;
  if (value && Object.getPrototypeOf(value) === Object.prototype) return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => [k, plistSafe(v)])) as T;
  return value;
}
export const ReadingWidget = createWidget<ReadingSnapshot>('MuseReadingWidget', ReadingWidgetView, plistSafe({ bookId: '', title: 'Your next chapter', author: 'Choose a current read in Books', cover: '', audiobook: false, page: 0, total: null, percent: null, streak: 0, week: [], url: process.env.EXPO_PUBLIC_MUSE_ENV === 'production' ? 'muse:///books' : 'muse-dev:///books', action: 'Open Books', empty: true, started: '', readTime: '' }));
export const ReadingActivity = createLiveActivity<ReadingActivitySnapshot>('MuseReadingActivity', ReadingActivityView);
