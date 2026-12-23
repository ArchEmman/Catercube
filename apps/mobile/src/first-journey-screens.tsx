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
import {
  FIRST_RUN_ACK,
  FIRST_RUN_BODY,
  FIRST_RUN_HEADLINE,
  FIRST_RUN_SMALLPRINT,
  PREVIEW_MARKER,
  type EventOverviewModel
} from './first-journey';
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
 * All colours come from the existing brand tokens; no gradients, no glow, no invented palette.
 */

/** The quiet, persistent disclosure marker. Visible on every demo screen, never more than a chip. */
export function PreviewChip(): React.JSX.Element {
  return (
    <View style={previewStyles.bar}>
      <View style={previewStyles.chip}>
        <Text style={previewStyles.chipText}>{PREVIEW_MARKER}</Text>
      </View>
    </View>
  );
}

/**
 * The product journey as a quiet strip on the welcome screen — the four stages the pilot walk
 * through, told with type and rules only (no imagery, no animation, no press targets):
 * turmeric serif numerals over hairlines — hospitality warmth, operational clarity.
 */
const JOURNEY_STAGES = [
  { n: '01', label: 'Plan', hint: 'caterer, dishes, guests, venue' },
  { n: '02', label: 'Safety review', hint: 'allergies acknowledged' },
  { n: '03', label: 'Send', hint: 'simulated — nothing leaves this device' },
  { n: '04', label: 'Track', hint: 'stages through equipment return' }
] as const;

export function JourneyStrip(): React.JSX.Element {
  return (
    <View style={journeyStyles.strip} accessibilityLabel="The pilot journey: plan, safety review, simulated send, track.">
      <Text style={journeyStyles.heading}>One event, start to finish</Text>
      {JOURNEY_STAGES.map((stage) => (
        <View key={stage.n} style={journeyStyles.row}>
          <Text style={journeyStyles.num}>{stage.n}</Text>
          <Text style={journeyStyles.step}>
            <Text style={journeyStyles.stepLabel}>{stage.label}</Text>
            <Text style={journeyStyles.stepHint}> — {stage.hint}</Text>
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Compact stage progress for an event card: every stored booking has already been sent
 * (createBookingRequest only persists REQUESTED and later), so stages 01–03 are complete and
 * 04 Track is current — the status chip carries the sub-state. Non-colour cues: the current
 * stage is bold with a filled marker; complete stages are plain. Presentation only.
 */
export function StageRibbon({ stageIndex }: { stageIndex: number }): React.JSX.Element {
  const stages = ['Plan', 'Safety', 'Send', 'Track'];
  return (
    <View
      style={ribbonStyles.rail}
      accessibilityLabel={`Journey: ${stages
        .map((label, i) => (i < stageIndex ? `${label} complete` : i === stageIndex ? `${label} current` : label))
        .join(', ')}.`}
    >
      {stages.map((label, i) => {
        const complete = i < stageIndex;
        const current = i === stageIndex;
        return (
          <View key={label} style={ribbonStyles.cellGroup}>
            {i > 0 ? <View style={ribbonStyles.separator} /> : null}
            <View style={ribbonStyles.cell}>
              <Icon
                name={complete ? 'check' : current ? 'dot' : 'ring'}
                size={complete ? 12 : 10}
                strokeWidth={2}
                color={
                  complete
                    ? tokens.colors.safe
                    : current
                      ? tokens.colors.brand
                      : tokens.colors.borderStrong
                }
              />
              <Text
                style={[
                  ribbonStyles.label,
                  (complete || current) && ribbonStyles.labelEmphasis,
                  current && ribbonStyles.labelCurrent
                ]}
              >
                {label}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Full-screen welcome step (the honest stand-in for sign-in): this pilot build has no real
 * accounts, so the app opens on a branded explanation — what is real, what is simulated — and one
 * primary action into the event workspace. No fake credentials, no dead buttons.
 */
/**
 * Welcome entrance (S29 polish): the cube rolls in and settles with a spring, then keeps a gentle
 * rocking idle — playful, but built only on RN's own `Animated`, so no new native module touches
 * the one allowed EAS build. Copy and CTA fade up in a short stagger after the logo lands.
 * Animated values start at their FINAL state so static evidence renders show the resting screen.
 *
 * Motion plays only when BOTH are true: the platform preference is KNOWN and allows motion
 * (see `motion-preference.ts` — until `AccessibilityInfo.isReduceMotionEnabled` answers, the
 * screen stays static, so the entrance can never race ahead of the OS/browser setting; a
 * `prefers-reduced-motion` request or its native equivalent keeps the screen static permanently),
 * and this is not the LIVE browser preview bundle (which defines __CATERCUBE_LIVE_PREVIEW__ and
 * skips the entrance because the headless smoke environment cannot exercise RN's Animated
 * teardown). Devices with motion enabled play the full entrance and idle rocking; devices (or
 * browsers) with reduced motion requested see the complete resting screen with no motion.
 */
declare const __CATERCUBE_LIVE_PREVIEW__: boolean | undefined;

export function WelcomeScreen({ onAck }: { onAck: () => void }): React.JSX.Element {
  // Final-state initial values (SSR/evidence renders show the resting screen).
  const roll = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const copy = useRef(new Animated.Value(1)).current;
  const cta = useRef(new Animated.Value(1)).current;

  // Reduced motion, race-free (V1 delivery fix): motion starts only after the OS/browser
  // preference is KNOWN and allows it. The tracker starts 'unknown' — which blocks all motion —
  // and resolves to 'full'/'reduced' when AccessibilityInfo answers (native; web resolves the same
  // API from the prefers-reduced-motion media query). Until then, and on any 'reduced' answer,
  // the complete resting screen shows with no motion.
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
    // The web implementation of Animated has no native driver; the JS driver is the supported
    // path there (and identically smooth at this scale). Native keeps useNativeDriver: true.
    const useNativeDriver = Platform.OS !== 'web';
    // Only animations that are actually running get stopped on unmount — stopping a finished
    // animation detaches nodes that the style bookkeeping already removed.
    const running: Array<{ stop: () => void }> = [];
    let alive = true;
    roll.setValue(-14);
    scale.setValue(0.55);
    copy.setValue(0);
    cta.setValue(0);
    const entrance = Animated.parallel([
      Animated.spring(roll, { toValue: 0, useNativeDriver, friction: 5, tension: 120 }),
      Animated.spring(scale, { toValue: 1, useNativeDriver, friction: 4, tension: 140 })
    ]);
    running.push(entrance);
    entrance.start(({ finished }) => {
      if (!finished || !alive) return;
      const idle = Animated.loop(
        Animated.sequence([
          Animated.timing(roll, { toValue: -3, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver }),
          Animated.timing(roll, { toValue: 3, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver }),
          Animated.timing(roll, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver })
        ])
      );
      running.push(idle);
      idle.start();
    });
    const copyIn = Animated.sequence([
      Animated.delay(180),
      Animated.timing(copy, { toValue: 1, duration: 420, useNativeDriver })
    ]);
    const ctaIn = Animated.sequence([
      Animated.delay(320),
      Animated.timing(cta, { toValue: 1, duration: 420, useNativeDriver })
    ]);
    running.push(copyIn, ctaIn);
    copyIn.start();
    ctaIn.start();
    // Leaving the welcome stops only the animations that are still attached, so the unmounting
    // node detaches cleanly (stopping a finished animation would double-detach on web).
    return () => {
      alive = false;
      for (const anim of running) anim.stop();
    };
  }, [animate, copy, cta, roll, scale]);

  return (
    <View style={welcomeStyles.screen}>
      <Animated.Image
        source={require('../assets/brand/catercube-icon.png')}
        accessibilityLabel="CaterCube logo mark"
        style={[
          welcomeStyles.logo,
          { transform: [{ rotate: roll.interpolate({ inputRange: [-14, 14], outputRange: ['-14deg', '14deg'] }) }, { scale }] }
        ]}
      />
      <Animated.Text style={[welcomeStyles.headline, welcomeStyles.copyAnim, { opacity: copy }]}>
        {FIRST_RUN_HEADLINE}
      </Animated.Text>
      <Animated.Text style={[welcomeStyles.body, welcomeStyles.copyAnim, { opacity: copy }]}>
        {FIRST_RUN_BODY}
      </Animated.Text>
      <Animated.View style={[welcomeStyles.copyAnim, { opacity: copy }]} accessible={false}>
        <JourneyStrip />
      </Animated.View>
      <Animated.View
        style={[welcomeStyles.ctaWrap, { opacity: cta, transform: [{ translateY: cta.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}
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

/** The pilot's first useful screen: the synthetic event workspace, derived from fixture facts. */
export function EventOverviewCard({ model }: { model: EventOverviewModel }): React.JSX.Element {
  return (
    <View style={overviewStyles.card}>
      {/* Hero: what and when — the one thing to read first. */}
      <Text style={overviewStyles.eventTitle}>{model.dateLabel}</Text>
      <Text style={overviewStyles.eventSub}>{model.guestCount} guests · {model.venue}</Text>
      <Text style={overviewStyles.eventSub}>Catered by {model.catererName}</Text>

      <View style={overviewStyles.statusRow}>
        <View
          style={[
            overviewStyles.statusChip,
            model.statusTone === 'safe' && overviewStyles.statusChipSafe,
            model.statusTone === 'danger' && overviewStyles.statusChipDanger
          ]}
        >
          <Text
            style={[
              overviewStyles.statusChipText,
              model.statusTone === 'safe' && overviewStyles.statusChipTextSafe,
              model.statusTone === 'danger' && overviewStyles.statusChipTextDanger
            ]}
          >
            {model.statusLabel}
          </Text>
        </View>
      </View>

      {/* Progress: completed check / current dot / upcoming ring — names always visible. */}
      <StageRibbon stageIndex={model.journeyStageIndex} />

      {model.nextStep ? (
        <View style={overviewStyles.nextStep}>
          <Text style={overviewStyles.nextStepText}>{model.nextStep}</Text>
        </View>
      ) : null}

      <View style={overviewStyles.section}>
        <Text style={overviewStyles.sectionTitle}>Menu for this event</Text>
        {model.menuHighlights.map((item) => (
          <View key={item.key} style={overviewStyles.menuRow}>
            <View style={overviewStyles.menuTextCol}>
              <Text style={overviewStyles.menuName}>
                {item.name} <Text style={overviewStyles.menuCategory}>({item.category})</Text>
              </Text>
              <Text style={overviewStyles.menuMeta}>{item.allergenNote}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* Quote: one number, one notice — the breakdown lives in the estimator. */}
      <View style={overviewStyles.section}>
        <Text style={overviewStyles.sectionTitle}>Quote</Text>
        <Text style={overviewStyles.quoteTotal}>{model.totalEstimateLabel}</Text>
        <Text style={overviewStyles.rateNotice}>
          {model.rateNotice}
          {' · '}
          {model.equipmentLine}
        </Text>
      </View>

      {/* Safety: clear and careful — its own sunken block, status carried by the ack words. */}
      <View style={overviewStyles.section}>
        <View style={overviewStyles.safetyBlock}>
          <Text style={overviewStyles.sectionTitle}>Allergy &amp; dietary safety</Text>
          <Text style={overviewStyles.safetyLine}>Allergens on site: {model.allergensLabel}</Text>
          {model.dietaryLabel ? (
            <Text style={overviewStyles.safetyLine}>Dietary: {model.dietaryLabel}</Text>
          ) : null}
          {model.hostNotesLabel ? (
            <Text style={overviewStyles.safetyLine}>Host notes: {model.hostNotesLabel}</Text>
          ) : null}
          <Text style={overviewStyles.safetyLine}>{model.vendorAckLabel}</Text>
          <Text style={overviewStyles.safetyLine}>{model.fieldReadLabel}</Text>
        </View>
      </View>
    </View>
  );
}

const previewStyles = StyleSheet.create({
  bar: {
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.xs,
    backgroundColor: tokens.colors.canvas
  },
  chip: {
    alignSelf: 'flex-start',
    backgroundColor: tokens.colors.subtle,
    borderColor: tokens.colors.border,
    borderWidth: 1,
    borderRadius: tokens.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3
  },
  chipText: {
    // Disclosure, not status: neutral ink (15.6:1 on the sunken fill).
    color: tokens.colors.textPrimary,
    fontSize: 12,
    fontWeight: '600'
  }
});

const overviewStyles = StyleSheet.create({
  card: {
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    padding: tokens.spacing.md
  },
  eventTitle: {
    ...tokens.type.title,
    color: tokens.colors.textPrimary
  },
  eventSub: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary,
    marginTop: 2
  },
  nextStep: {
    // Quiet sunken block — structure, not decoration (no coloured left rule).
    backgroundColor: tokens.colors.subtle,
    borderRadius: tokens.radius.md,
    marginTop: tokens.spacing.sm,
    padding: 10
  },
  nextStepText: {
    ...tokens.type.caption,
    lineHeight: 19,
    color: tokens.colors.textPrimary
  },
  statusRow: {
    flexDirection: 'row',
    marginTop: tokens.spacing.sm
  },
  statusChip: {
    backgroundColor: tokens.colors.subtle,
    borderColor: tokens.colors.border,
    borderWidth: 1,
    borderRadius: tokens.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4
  },
  statusChipText: {
    // The status is the words; the default chip is neutral so green stays reserved for
    // genuinely positive/failed states (statusTone safe/danger below).
    color: tokens.colors.textPrimary,
    fontSize: 12,
    fontWeight: '600'
  },
  statusChipSafe: {
    backgroundColor: tokens.colors.safeBg,
    borderColor: tokens.colors.safe
  },
  statusChipTextSafe: {
    color: tokens.colors.safe
  },
  statusChipDanger: {
    backgroundColor: tokens.colors.dangerBg,
    borderColor: tokens.colors.danger
  },
  statusChipTextDanger: {
    color: tokens.colors.danger
  },
  section: {
    borderTopColor: tokens.colors.border,
    borderTopWidth: 1,
    gap: 4,
    marginTop: tokens.spacing.md,
    paddingTop: tokens.spacing.sm
  },
  sectionTitle: {
    ...tokens.type.section,
    color: tokens.colors.textPrimary,
    marginBottom: 2
  },
  menuRow: {
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginTop: 4
  },
  menuTextCol: {
    flex: 1,
    gap: 1
  },
  menuName: {
    ...tokens.type.body,
    color: tokens.colors.textPrimary
  },
  menuCategory: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  },
  menuMeta: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  },
  quoteTotal: {
    // Money is a numeric style: Plex semibold, tabular figures.
    ...tokens.type.numeric,
    fontSize: 17,
    lineHeight: 22,
    color: tokens.colors.textPrimary
  },
  rateNotice: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  },
  safetyBlock: {
    backgroundColor: tokens.colors.subtle,
    borderRadius: tokens.radius.md,
    gap: 4,
    padding: tokens.spacing.sm
  },
  safetyLine: {
    ...tokens.type.caption,
    lineHeight: 19,
    color: tokens.colors.textSecondary
  }
});

const welcomeStyles = StyleSheet.create({
  screen: {
    alignItems: 'center',
    backgroundColor: tokens.colors.canvas,
    flex: 1,
    justifyContent: 'center',
    gap: tokens.spacing.md,
    padding: tokens.spacing.lg
  },
  logo: {
    // Brand idiom (per the design-system skill + admin console + launcher): the SQUARE icon mark,
    // rounded like the app tile users just tapped — never the raw portrait logo slab, whose tiny
    // baked-in wordmark turns it into a floating black rectangle on ivory (the "pressed"/
    // "horrendous" look the owner flagged). The headline carries the product name as real text.
    borderRadius: tokens.radius.lg,
    height: 120,
    marginBottom: tokens.spacing.xs,
    resizeMode: 'contain',
    width: 120
  },
  headline: {
    ...tokens.type.display,
    color: tokens.colors.textPrimary,
    textAlign: 'center'
  },
  body: {
    color: tokens.colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center'
  },
  ctaWrap: {
    alignItems: 'center',
    gap: tokens.spacing.sm,
    width: '100%'
  },
  copyAnim: {},
  cta: {
    backgroundColor: tokens.colors.brand,
    borderRadius: tokens.radius.md,
    justifyContent: 'center',
    minHeight: tokens.touchTargetMin,
    paddingHorizontal: tokens.spacing.lg,
    width: '100%'
  },
  ctaPressed: {
    backgroundColor: tokens.colors.brandPressed // pinned in contrast.mjs
  },
  ctaText: {
    color: tokens.colors.textOnBrand,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center'
  },
  smallPrint: {
    color: tokens.colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center'
  }
});

const journeyStyles = StyleSheet.create({
  strip: {
    marginTop: tokens.spacing.sm,
    marginBottom: tokens.spacing.xs
  },
  heading: {
    ...tokens.type.section,
    color: tokens.colors.textPrimary,
    marginBottom: tokens.spacing.xs
  },
  row: {
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    paddingVertical: 3,
    alignItems: 'baseline'
  },
  num: {
    ...tokens.type.label,
    fontFamily: tokens.fonts.display,
    fontSize: 13,
    color: tokens.colors.textSecondary, // serif numerals, neutral — warmth from type, not colour
    width: 22
  },
  step: {
    flex: 1
  },
  stepLabel: {
    ...tokens.type.bodyStrong,
    fontSize: 13,
    lineHeight: 18,
    color: tokens.colors.textPrimary
  },
  stepHint: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  },
});

const ribbonStyles = StyleSheet.create({
  rail: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: tokens.spacing.sm
  },
  cellGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center'
  },
  cell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4
  },
  separator: {
    height: 1,
    backgroundColor: tokens.colors.border,
    flex: 0.6,
    marginBottom: 8
  },
  label: {
    ...tokens.type.label,
    fontSize: 11,
    color: tokens.colors.textSecondary
  },
  labelEmphasis: {
    color: tokens.colors.textPrimary
  },
  labelCurrent: {
    // Current reads by weight + the dot glyph, never colour alone.
    color: tokens.colors.textPrimary,
    fontWeight: '700'
  },
});
