/**
 * The CaterCube motif and state marks (session 42).
 *
 * Two jobs, kept apart on purpose:
 *
 *  1. `TableVignette` / `BrassRule` — a composed catering illustration: a cloche on a plate,
 *     set above a brass rule, drawn from plain Views so it renders identically in the app, in a
 *     browser, and in the static evidence harness. It appears ONCE per screen, at a surface edge,
 *     never behind text, never repeated as a loading-like strip. Session 41's repeating
 *     "dot | dot | dot" frieze was removed: it read as progress chrome because it repeated.
 *
 *  2. `StageMark` / `StateWord` — the one state language used by the timeline, the stage ribbon,
 *     the planner rail and the step headers. Three states, three SHAPES (square / ringed disc /
 *     hollow ring), three WORDS (Done / Now / Next) and three weights. Colour is never the only
 *     carrier, and no state is drawn with a checkmark: a tick belongs inside a consent box, not in
 *     punctuation.
 */
import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, type IconName } from './icon';
import { tokens } from './tokens';

export type StageState = 'done' | 'current' | 'upcoming';

function stateColor(state: StageState, tone: 'light' | 'dark'): string {
  const dark = tone === 'dark';
  if (state === 'done') return dark ? tokens.colors.brandBright : tokens.colors.brand;
  if (state === 'current') return dark ? tokens.colors.inkText : tokens.colors.brand;
  return dark ? tokens.colors.inkMuted : tokens.colors.borderStrong;
}

/**
 * The state mark. Shape carries the state:
 *   done      a filled SQUARE (a finished block)
 *   current   a filled DISC inside a halo ring (the one you are standing on)
 *   upcoming  a hollow RING (not yet)
 */
export function StageMark({
  state,
  tone = 'light',
  size = 10
}: {
  state: StageState;
  tone?: 'light' | 'dark';
  size?: number;
}): React.JSX.Element {
  const color = stateColor(state, tone);
  if (state === 'done') {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={{
          width: size,
          height: size,
          borderRadius: Math.max(2, Math.round(size * 0.2)),
          backgroundColor: color
        }}
      />
    );
  }
  if (state === 'current') {
    const halo = size + 7;
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={{
          width: halo,
          height: halo,
          borderRadius: halo / 2,
          borderWidth: 1,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <View
          style={{ width: size + 1, height: size + 1, borderRadius: (size + 1) / 2, backgroundColor: color }}
        />
      </View>
    );
  }
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 1.5,
        borderColor: color
      }}
    />
  );
}

/** The word that goes with the mark. `upcoming` says nothing: silence is the third state. */
export function StateWord({
  state,
  tone = 'light'
}: {
  state: StageState;
  tone?: 'light' | 'dark';
}): React.JSX.Element | null {
  if (state === 'upcoming') return null;
  const color =
    tone === 'dark'
      ? state === 'current'
        ? tokens.colors.inkText
        : tokens.colors.inkMuted
      : state === 'current'
        ? tokens.colors.brand
        : tokens.colors.textSecondary;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no" style={styles.wordWrap}>
      <Text style={[styles.wordLabel, { color }, state === 'current' && styles.wordLabelCurrent]}>
        {state === 'done' ? 'Done' : 'Now'}
      </Text>
    </View>
  );
}

/**
 * The illustration: a cloche on a plate above a brass rule. One per screen, at an edge.
 * Tone `dark` draws it in the warm amber signal on the deep field; `light` in the brand ink.
 */
/** The four stages of a host request, in order. Icons: calendar, safety brief, send, route. */
export const STAGES = [
  { key: 'plan', label: 'Plan', icon: 'calendar' },
  { key: 'safety', label: 'Safety', icon: 'shield' },
  { key: 'send', label: 'Send', icon: 'send' },
  { key: 'track', label: 'Track', icon: 'route' }
] as const;

export type StageKey = (typeof STAGES)[number]['key'];

/**
 * The stage rail: four labelled milestones, each with a meaning-bearing icon, joined by a thin
 * connector. Three carriers per state, the same three used everywhere else in the app:
 *
 *   completed  filled plate + square mark + the word "Done"
 *   current    outlined plate holding the icon + haloed mark + the word "Now"
 *   upcoming   hairline plate, muted icon + hollow mark + the word "Upcoming"
 *
 * The rail is informational, never interactive: no stage is a button, because no stage is
 * revisitable in V1. A screen reader gets one sentence that names every stage and its state.
 */
export function StageRail({
  stageIndex,
  tone = 'light'
}: {
  stageIndex: number;
  tone?: 'light' | 'dark';
}): React.JSX.Element {
  const dark = tone === 'dark';
  const summary = STAGES.map((stage, i) =>
    i < stageIndex
      ? `${stage.label} done`
      : i === stageIndex
        ? `${stage.label} now`
        : `${stage.label} upcoming`
  ).join(', ');
  return (
    <View style={styles.railRow} accessibilityLabel={`Journey: ${summary}.`}>
      {STAGES.map((stage, i) => {
        const state: StageState = i < stageIndex ? 'done' : i === stageIndex ? 'current' : 'upcoming';
        const iconColor =
          state === 'upcoming'
            ? dark
              ? tokens.colors.inkMuted
              : tokens.colors.borderStrong
            : dark
              ? tokens.colors.brandBright
              : tokens.colors.brand;
        return (
          <React.Fragment key={stage.key}>
            {i > 0 ? (
              <View
                style={[
                  styles.railConnector,
                  { backgroundColor: dark ? tokens.colors.inkBorder : tokens.colors.border },
                  i <= stageIndex && styles.railConnectorDone,
                  i <= stageIndex && dark && styles.railConnectorDoneDark
                ]}
                accessibilityElementsHidden
                importantForAccessibility="no"
              />
            ) : null}
            <View style={styles.railCell} accessibilityElementsHidden importantForAccessibility="no">
              <Icon
                name={stage.icon}
                size={17}
                strokeWidth={state === 'current' ? 2.3 : state === 'done' ? 2 : 1.5}
                color={iconColor}
              />
              <Text
                style={[
                  styles.railLabel,
                  dark && styles.railLabelDark,
                  state === 'current' && (dark ? styles.railLabelNowDark : styles.railLabelNow),
                  state === 'done' && (dark ? styles.railLabelDoneDark : styles.railLabelDone)
                ]}
                numberOfLines={1}
              >
                {stage.label}
              </Text>
              <StateWord state={state} tone={tone} />
            </View>
          </React.Fragment>
        );
      })}
    </View>
  );
}

/** One centred rule of a drawing. Flex spacers centre it: `justifyContent` is not honoured by
 *  every renderer this app is evidenced in, a flex spacer is. */
function Step({
  width,
  height = 2,
  color,
  opacity = 1
}: {
  width: number;
  height?: number;
  color: string;
  opacity?: number;
}): React.JSX.Element {
  return (
    <View style={styles.stepRow}>
      <View style={styles.spacer} />
      <View style={{ width, height, backgroundColor: color, opacity }} />
      <View style={styles.spacer} />
    </View>
  );
}

/**
 * The illustration: a cloche on a plate, drawn in stacked brass rules.
 *
 * Deliberately built from rules and squares rather than arcs: the drawing then renders identically
 * in the app, in a browser, and in the static evidence harness, and it never depends on a
 * `border-radius` that some renderers drop. It is one drawing per screen, at a surface edge.
 */
export function TableVignette({
  tone = 'light',
  style
}: {
  tone?: 'light' | 'dark';
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const dark = tone === 'dark';
  const brass = dark ? tokens.colors.brandBright : tokens.colors.brand;
  const soft = dark ? tokens.colors.brandBright : tokens.colors.brand;
  return (
    <View
      style={[styles.vignette, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      {/* The dome widens quickly, then holds a flat shoulder for its last three rules — that
          profile is what makes a stack of rules read as a cloche rather than as a mound. */}
      <Step width={5} height={5} color={brass} />
      <Step width={16} color={brass} opacity={0.8} />
      <Step width={28} color={brass} opacity={0.85} />
      <Step width={38} color={brass} opacity={0.9} />
      <Step width={48} color={brass} opacity={0.95} />
      <Step width={56} color={brass} />
      <Step width={62} color={brass} />
      <Step width={64} color={brass} />
      <Step width={64} color={brass} />
      <Step width={64} color={brass} />
      <View style={styles.stepGap} />
      <Step width={96} color={brass} />
      <View style={styles.stepGap} />
      <Step width={34} color={soft} opacity={0.45} />
    </View>
  );
}

/** A brass divider: a long rule, a short rule, and nothing else. */
export function BrassRule({
  tone = 'light',
  style
}: {
  tone?: 'light' | 'dark';
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const color = tone === 'dark' ? tokens.colors.inkBorder : tokens.colors.border;
  return (
    <View
      style={[styles.rule, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      <View style={[styles.ruleLong, { backgroundColor: color }]} />
      <View style={[styles.ruleShort, { backgroundColor: color }]} />
    </View>
  );
}

/**
 * Scatter band — the kitchen motif, set loose.
 *
 * Owner direction (S44): catering-related line art should be scattered through the app rather
 * than leaving every surface plain. The first attempt (a single faint watermark behind content)
 * was unreadable and was withdrawn; this is the second, deliberate attempt, and it works because
 * of three rules:
 *
 *   1. it never sits BEHIND words — it is its own closing band, so it cannot cost legibility;
 *   2. it is drawn from the same glyph family as the UI (no new set, no stock illustration);
 *   3. it is aria-hidden and decorative: it adds rhythm to the page, not information.
 *
 * The band is a flow row with deliberately uneven glyph sizes, so it reads as a scatter of marks
 * rather than a toolbar of icons.
 */
export function ScatterBand({
  tone = 'light'
}: {
  tone?: 'light' | 'dark';
}): React.JSX.Element {
  const color = tone === 'dark' ? tokens.colors.brandBright : tokens.colors.brand;
  const marks: { name: IconName; size: number }[] = [
    { name: 'cloche', size: 22 },
    { name: 'plate', size: 16 },
    { name: 'pot', size: 19 },
    { name: 'cutlery', size: 17 },
    { name: 'box', size: 15 },
    { name: 'people', size: 18 },
    { name: 'calendar', size: 15 }
  ];
  return (
    <View
      style={styles.scatterBand}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.scatterRule, { backgroundColor: color }]} />
      {marks.map((mark, i) => (
        <View
          key={`${mark.name}-${i}`}
          style={{ opacity: 0.34 + (i % 3) * 0.09 }}
        >
          <Icon name={mark.name} size={mark.size} strokeWidth={1.2} color={color} />
        </View>
      ))}
      <View style={[styles.scatterRule, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  /* ---- stage rail ---- */
  railRow: {
    flexDirection: 'row',
    alignItems: 'flex-start'
  },
  railCell: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 4
  },
  railConnector: {
    flex: 0.5,
    height: 1.5,
    marginTop: 12
  },
  railConnectorDone: {
    backgroundColor: tokens.colors.brand
  },
  railConnectorDoneDark: {
    backgroundColor: tokens.colors.brandBright
  },
  railLabel: {
    ...tokens.type.labelSmall,
    fontSize: 11,
    color: tokens.colors.textSecondary
  },
  railLabelDark: {
    color: tokens.colors.inkMuted
  },
  railLabelDone: {
    color: tokens.colors.textPrimary
  },
  railLabelDoneDark: {
    color: tokens.colors.inkText
  },
  railLabelNow: {
    color: tokens.colors.brand,
    fontWeight: '700'
  },
  railLabelNowDark: {
    color: tokens.colors.brandBright,
    fontWeight: '700'
  },
  /* ---- illustration ---- */
  vignette: {
    alignSelf: 'stretch',
    gap: 2
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  spacer: {
    flex: 1
  },
  stepGap: {
    height: 4
  },
  /* ---- divider ---- */
  rule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'stretch'
  },
  ruleLong: {
    height: 1,
    flex: 1
  },
  ruleShort: {
    height: 1,
    width: 26
  },
  /* ---- state word ---- */
  wordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  wordLabel: {
    ...tokens.type.labelSmall,
    fontSize: 11
  },
  wordLabelCurrent: {
    ...tokens.type.labelSmall,
    fontSize: 11
  },
  /* ---- scatter band ---- */
  scatterBand: {
    alignItems: 'center',
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: 14,
    justifyContent: 'center',
    marginTop: tokens.spacing.lg,
    paddingHorizontal: tokens.spacing.md
  },
  scatterRule: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    maxWidth: 40,
    opacity: 0.3
  },
});
