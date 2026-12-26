import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
  Pressable
} from 'react-native';
import { FIRST_RUN_ACK, FIRST_RUN_BODY, FIRST_RUN_HEADLINE, FIRST_RUN_SMALLPRINT, PREVIEW_MARKER, displayNextStep, type EventOverviewModel } from './first-journey';
import {
  accessibilityReducedMotionSource,
  createReducedMotionTracker,
  type MotionPreferenceState
} from './motion-preference';
import { tokens } from './tokens';
import { Icon } from './icon';

/**
 * Presentational surfaces for the redesigned pilot first journey.
 *
 * Pure components: props in, JSX out, zero side effects and zero data access. `App.tsx` wires them
 * to real fixture state; `.rendercheck/render-firstjourney.mjs` renders the SAME components with the
 * SAME fixture-derived models for visual evidence — so what the owner approves is what ships.
 *
 * Design contract (Session 35):
 *   • One job per block, one primary action per screen.
 *   • Surfaces earn their border; sections are separated by space and a heading, not by cards.
 *   • Restrained cool neutrals + the single brand hue; status colour only on real statuses, always
 *     with words and a glyph beside it.
 *   • No gradient, no glow, no decorative shape, no uppercase eyebrow, no `·` metadata row.
 */

/** The quiet, persistent disclosure marker. A caption strip, not a badge. */
export function PreviewChip(): React.JSX.Element {
  return (
    <View style={previewStyles.bar}>
      <Text style={previewStyles.text}>{PREVIEW_MARKER}</Text>
    </View>
  );
}

/**
 * The pilot journey as a strip on the welcome screen: four real stages, numbered because they are
 * a sequence, each with the one line that says what happens. Presentational only.
 */
const JOURNEY_STAGES = [
  { n: '01', label: 'Plan', hint: 'caterer, dishes, guests, venue' },
  { n: '02', label: 'Safety review', hint: 'allergies acknowledged' },
  { n: '03', label: 'Send', hint: 'simulated — nothing leaves this device' },
  { n: '04', label: 'Track', hint: 'stages through equipment return' }
] as const;

export function JourneyStrip(): React.JSX.Element {
  return (
    <View
      style={journeyStyles.strip}
      accessibilityLabel="The pilot journey: plan, safety review, simulated send, track."
    >
      <Text style={journeyStyles.heading}>One event, start to finish</Text>
      {JOURNEY_STAGES.map((stage, index) => (
        <View
          key={stage.n}
          style={[journeyStyles.row, index === JOURNEY_STAGES.length - 1 && journeyStyles.rowLast]}
        >
          <Text style={journeyStyles.num}>{stage.n}</Text>
          <View style={journeyStyles.textCol}>
            <Text style={journeyStyles.stepLabel}>{stage.label}</Text>
            <Text style={journeyStyles.stepHint}>{stage.hint}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * Compact stage progress for an event: completed stages carry an explicit check, the current stage
 * a filled brand marker and a "Now" caption, future stages an open ring. The state is in the words
 * and the accessible label as well as the glyph, so nothing depends on colour.
 */
export function StageRibbon({ stageIndex }: { stageIndex: number }): React.JSX.Element {
  const stages = ['Plan', 'Safety', 'Send', 'Track'];
  return (
    <View
      style={ribbonStyles.rail}
      accessibilityLabel={`Journey: ${stages
        .map((label, i) => (i < stageIndex ? `${label} complete` : i === stageIndex ? `${label} current` : `${label} not started`))
        .join(', ')}.`}
    >
      {stages.map((label, i) => {
        const complete = i < stageIndex;
        const current = i === stageIndex;
        return (
          <View key={label} style={ribbonStyles.cell}>
            <View style={ribbonStyles.markerRow}>
              {i > 0 ? (
                <View style={[ribbonStyles.connector, complete || current ? ribbonStyles.connectorDone : null]} />
              ) : (
                <View style={ribbonStyles.connectorSpacer} />
              )}
              <View style={ribbonStyles.markerSpacer} />
              <View
                style={[
                  ribbonStyles.marker,
                  complete && ribbonStyles.markerComplete,
                  current && ribbonStyles.markerCurrent
                ]}
              >
                {complete ? (
                  <Icon name="check" size={10} strokeWidth={2.4} color={tokens.colors.brand} />
                ) : current ? (
                  <View style={ribbonStyles.markerCore} />
                ) : null}
              </View>
              <View style={ribbonStyles.markerSpacer} />
              {i < stages.length - 1 ? (
                <View style={[ribbonStyles.connector, complete ? ribbonStyles.connectorDone : null]} />
              ) : (
                <View style={ribbonStyles.connectorSpacer} />
              )}
            </View>
            <Text
              style={[ribbonStyles.label, complete && ribbonStyles.labelDone, current && ribbonStyles.labelCurrent]}
              numberOfLines={1}
            >
              {label}
            </Text>
            {current ? <Text style={ribbonStyles.nowTag}>Now</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

declare const __CATERCUBE_LIVE_PREVIEW__: boolean | undefined;

/**
 * Welcome entrance — the honest stand-in for sign-in in a build with no accounts.
 *
 * Motion: one brief settle (copy and action rise 12 dp and fade in), skipped entirely unless the
 * platform preference is KNOWN and allows motion (see `motion-preference.ts`), and skipped in the
 * live browser bundle where the headless smoke environment cannot exercise RN's Animated teardown.
 * Animated values start at their FINAL state so static evidence renders show the resting screen.
 */
export function WelcomeScreen({ onAck }: { onAck: () => void }): React.JSX.Element {
  const copy = useRef(new Animated.Value(1)).current;
  const cta = useRef(new Animated.Value(1)).current;

  const [motionState, setMotionState] = useState<MotionPreferenceState>('unknown');
  useEffect(() => {
    const tracker = createReducedMotionTracker(accessibilityReducedMotionSource(AccessibilityInfo));
    const unsubscribe = tracker.subscribe(setMotionState);
    return () => {
      unsubscribe();
      tracker.dispose();
    };
  }, []);

  const animate =
    (typeof __CATERCUBE_LIVE_PREVIEW__ === 'undefined' || !__CATERCUBE_LIVE_PREVIEW__) &&
    motionState === 'full';

  useEffect(() => {
    if (!animate) return;
    const useNativeDriver = Platform.OS !== 'web';
    const running: Array<{ stop: () => void }> = [];
    let alive = true;
    copy.setValue(0);
    cta.setValue(0);
    const copyIn = Animated.sequence([
      Animated.delay(90),
      Animated.timing(copy, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver })
    ]);
    const ctaIn = Animated.sequence([
      Animated.delay(170),
      Animated.timing(cta, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver })
    ]);
    running.push(copyIn, ctaIn);
    copyIn.start();
    ctaIn.start();
    return () => {
      alive = false;
      void alive;
      for (const anim of running) anim.stop();
    };
  }, [animate, copy, cta]);

  return (
    <View style={welcomeStyles.screen}>
      <Animated.View style={[welcomeStyles.top, { opacity: copy }]}>
        <Animated.Image
          source={require('../assets/brand/catercube-icon.png')}
          accessibilityLabel="CaterCube logo mark"
          style={welcomeStyles.logo}
        />
        <Text style={welcomeStyles.headline}>{FIRST_RUN_HEADLINE}</Text>
        <Text style={welcomeStyles.body}>{FIRST_RUN_BODY}</Text>
      </Animated.View>

      <Animated.View style={{ opacity: copy }}>
        <JourneyStrip />
      </Animated.View>

      <Animated.View
        style={[
          welcomeStyles.ctaWrap,
          {
            opacity: cta,
            transform: [{ translateY: cta.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }]
          }
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={FIRST_RUN_ACK}
          accessibilityHint="Enters the demo event workspace"
          onPress={onAck}
          style={({ pressed }) => [welcomeStyles.cta, pressed && welcomeStyles.ctaPressed]}
        >
          <Text style={welcomeStyles.ctaText}>{FIRST_RUN_ACK}</Text>
        </Pressable>
        <Text style={welcomeStyles.smallPrint}>{FIRST_RUN_SMALLPRINT}</Text>
      </Animated.View>
    </View>
  );
}

/** A labelled fact: the label is the small line, the value is what the reader needs. */
function Fact({
  label,
  value,
  tone = 'default'
}: {
  label: string;
  value: string;
  tone?: 'default' | 'warn';
}): React.JSX.Element {
  return (
    <View style={overviewStyles.fact}>
      <Text style={overviewStyles.factLabel}>{label}</Text>
      <Text style={[overviewStyles.factValue, tone === 'warn' && overviewStyles.factValueWarn]}>
        {value}
      </Text>
    </View>
  );
}

/** The pilot's first useful screen: the synthetic event workspace, derived from fixture facts. */
export function EventOverviewCard({ model }: { model: EventOverviewModel }): React.JSX.Element {
  const safetyNeedsAttention = /not (read|confirmed)|pending/i.test(model.fieldReadLabel);
  return (
    <View style={overviewStyles.card}>
      {/* Hero: what, when, where — the one thing to read first. */}
      <Text style={overviewStyles.eventTitle}>{model.dateLabel}</Text>
      <Text style={overviewStyles.eventSummary}>
        {model.guestCount} guests, {model.venue}
      </Text>
      <Text style={overviewStyles.eventCaterer}>Catered by {model.catererName}</Text>

      <View style={overviewStyles.statusRow}>
        <View
          style={[
            overviewStyles.statusDot,
            model.statusTone === 'safe' && overviewStyles.statusDotSafe,
            model.statusTone === 'danger' && overviewStyles.statusDotDanger
          ]}
        />
        <Text
          style={[
            overviewStyles.statusText,
            model.statusTone === 'safe' && overviewStyles.statusTextSafe,
            model.statusTone === 'danger' && overviewStyles.statusTextDanger
          ]}
        >
          {model.statusLabel}
        </Text>
      </View>

      <StageRibbon stageIndex={model.journeyStageIndex} />

      {model.nextStep ? (
        <View style={overviewStyles.nextStep}>
          <Text style={overviewStyles.nextStepLabel}>Next step</Text>
          <Text style={overviewStyles.nextStepText}>{displayNextStep(model.nextStep)}</Text>
        </View>
      ) : null}

      <View style={overviewStyles.section}>
        <Text style={overviewStyles.sectionTitle}>Menu for this event</Text>
        {model.menuHighlights.map((item, index) => (
          <View
            key={item.key}
            style={[overviewStyles.menuRow, index === 0 && overviewStyles.menuRowFirst]}
          >
            <Text style={overviewStyles.menuName}>{item.name}</Text>
            <Text style={overviewStyles.menuMeta}>
              {item.category}. {item.allergenNote}
            </Text>
          </View>
        ))}
      </View>

      <View style={overviewStyles.section}>
        <Text style={overviewStyles.sectionTitle}>Quote</Text>
        <Text style={overviewStyles.quoteLabel}>Total estimate</Text>
        <Text style={overviewStyles.quoteTotal}>{model.totalEstimateValue}</Text>
        <Text style={overviewStyles.quoteNote}>{model.rateNotice}</Text>
        <Text style={overviewStyles.quoteEquipment}>{model.equipmentLine}</Text>
      </View>

      {/* Safety gets the strongest surface on the card: a bordered block with a warning register
          when a party has not confirmed the brief yet. Words carry the state. */}
      <View style={[overviewStyles.safetyBlock, safetyNeedsAttention && overviewStyles.safetyBlockAttention]}>
        <View style={overviewStyles.safetyHead}>
          <Icon
            name={safetyNeedsAttention ? 'bang' : 'check'}
            size={15}
            strokeWidth={2.2}
            color={safetyNeedsAttention ? tokens.colors.warn : tokens.colors.safe}
          />
          <Text style={overviewStyles.safetyTitle}>Allergy &amp; dietary safety</Text>
        </View>
        <Fact label="Allergens on site" value={model.allergensLabel} />
        {model.dietaryLabel ? <Fact label="Dietary" value={model.dietaryLabel} /> : null}
        {model.hostNotesLabel ? <Fact label="Host notes" value={model.hostNotesLabel} /> : null}
        <Fact label="Caterer" value={model.vendorAckLabel} />
        <Fact
          label="Field team"
          value={model.fieldReadLabel}
          tone={safetyNeedsAttention ? 'warn' : 'default'}
        />
      </View>
    </View>
  );
}

const previewStyles = StyleSheet.create({
  bar: {
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: 7,
    backgroundColor: tokens.colors.subtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: tokens.colors.border
  },
  text: {
    ...tokens.type.label,
    fontSize: 12,
    lineHeight: 16,
    color: tokens.colors.textSecondary
  }
});

const journeyStyles = StyleSheet.create({
  strip: {
    marginTop: tokens.spacing.lg
  },
  heading: {
    ...tokens.type.section,
    color: tokens.colors.textPrimary,
    marginBottom: tokens.spacing.sm
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: tokens.colors.border
  },
  rowLast: {
    borderBottomWidth: 0
  },
  num: {
    ...tokens.type.label,
    color: tokens.colors.brand,
    width: 20,
    paddingTop: 2
  },
  textCol: {
    flex: 1,
    gap: 2
  },
  stepLabel: {
    ...tokens.type.bodyStrong,
    color: tokens.colors.textPrimary
  },
  stepHint: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  }
});

const ribbonStyles = StyleSheet.create({
  rail: {
    flexDirection: 'row',
    marginTop: tokens.spacing.md
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    gap: 4
  },
  markerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch'
  },
  connector: {
    flex: 1,
    height: 2,
    backgroundColor: tokens.colors.border
  },
  connectorDone: {
    backgroundColor: tokens.colors.borderStrong
  },
  connectorSpacer: {
    flex: 1
  },
  markerSpacer: {
    width: 4
  },
  marker: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: tokens.colors.borderStrong,
    backgroundColor: tokens.colors.surface,
    alignItems: 'center',
    justifyContent: 'center'
  },
  markerComplete: {
    borderColor: tokens.colors.brand,
    backgroundColor: tokens.colors.brandSubtle
  },
  markerCurrent: {
    borderColor: tokens.colors.brand,
    backgroundColor: tokens.colors.brand
  },
  markerCore: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: tokens.colors.textOnBrand
  },
  label: {
    ...tokens.type.label,
    fontSize: 12,
    lineHeight: 16,
    color: tokens.colors.textSecondary
  },
  labelDone: {
    color: tokens.colors.textPrimary
  },
  labelCurrent: {
    color: tokens.colors.brand
  },
  nowTag: {
    ...tokens.type.label,
    fontSize: 11,
    lineHeight: 14,
    color: tokens.colors.brand
  }
});

const welcomeStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: tokens.colors.canvas,
    paddingHorizontal: tokens.spacing.lg,
    paddingTop: tokens.spacing.xl,
    paddingBottom: tokens.spacing.lg
  },
  top: {
    gap: tokens.spacing.md
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 14
  },
  headline: {
    ...tokens.type.display,
    color: tokens.colors.textPrimary,
    marginTop: tokens.spacing.sm
  },
  body: {
    ...tokens.type.body,
    color: tokens.colors.textSecondary
  },
  ctaWrap: {
    // Pushed to the bottom on tall screens; the padding guarantees a gap from the journey strip
    // even when the screen is short or the text is scaled up and the auto margin collapses.
    marginTop: 'auto',
    paddingTop: tokens.spacing.lg,
    gap: tokens.spacing.sm
  },
  cta: {
    minHeight: tokens.primaryControlHeight,
    borderRadius: tokens.radius.md,
    backgroundColor: tokens.colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: tokens.spacing.md
  },
  ctaPressed: {
    backgroundColor: tokens.colors.brandPressed
  },
  ctaText: {
    ...tokens.type.control,
    color: tokens.colors.textOnBrand
  },
  smallPrint: {
    ...tokens.type.caption,
    fontSize: 13,
    lineHeight: 19,
    color: tokens.colors.textSecondary
  }
});

const overviewStyles = StyleSheet.create({
  card: {
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: tokens.spacing.lg,
    gap: 2
  },
  eventTitle: {
    ...tokens.type.title,
    color: tokens.colors.textPrimary
  },
  eventSummary: {
    ...tokens.type.body,
    color: tokens.colors.textPrimary,
    marginTop: 6
  },
  eventCaterer: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary,
    marginTop: 2
  },
  statusRow: {
    // Status as a line: dot + words. No capsule to mis-shape when the label wraps.
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: tokens.spacing.md
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: tokens.colors.textSecondary,
    flexShrink: 0
  },
  statusDotSafe: {
    backgroundColor: tokens.colors.safe
  },
  statusDotDanger: {
    backgroundColor: tokens.colors.danger
  },
  statusText: {
    ...tokens.type.bodyStrong,
    flexShrink: 1,
    color: tokens.colors.textPrimary
  },
  statusTextSafe: {
    color: tokens.colors.safe
  },
  statusTextDanger: {
    color: tokens.colors.danger
  },
  nextStep: {
    backgroundColor: tokens.colors.subtle,
    borderRadius: tokens.radius.md,
    marginTop: tokens.spacing.md,
    padding: tokens.spacing.md,
    gap: 4
  },
  nextStepLabel: {
    ...tokens.type.label,
    color: tokens.colors.textSecondary
  },
  nextStepText: {
    ...tokens.type.body,
    color: tokens.colors.textPrimary
  },
  section: {
    marginTop: tokens.spacing.lg,
    gap: 6
  },
  sectionTitle: {
    ...tokens.type.section,
    color: tokens.colors.textPrimary,
    marginBottom: 2
  },
  menuRow: {
    paddingTop: tokens.spacing.sm + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.border,
    gap: 2
  },
  menuRowFirst: {
    borderTopWidth: 0,
    paddingTop: 4
  },
  menuName: {
    ...tokens.type.bodyStrong,
    color: tokens.colors.textPrimary
  },
  menuMeta: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  },
  quoteLabel: {
    ...tokens.type.label,
    color: tokens.colors.textSecondary
  },
  quoteTotal: {
    ...tokens.type.numericLarge,
    color: tokens.colors.textPrimary
  },
  quoteNote: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  },
  quoteEquipment: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  },
  safetyBlock: {
    marginTop: tokens.spacing.lg,
    padding: tokens.spacing.md,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    backgroundColor: tokens.colors.canvas,
    gap: 10
  },
  safetyBlockAttention: {
    borderColor: tokens.colors.borderStrong
  },
  safetyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  safetyTitle: {
    ...tokens.type.section,
    fontSize: 17,
    lineHeight: 23,
    flexShrink: 1,
    color: tokens.colors.textPrimary
  },
  fact: {
    gap: 1
  },
  factLabel: {
    ...tokens.type.label,
    color: tokens.colors.textSecondary
  },
  factValue: {
    ...tokens.type.body,
    color: tokens.colors.textPrimary
  },
  factValueWarn: {
    ...tokens.type.bodyStrong,
    color: tokens.colors.warn
  }
});
