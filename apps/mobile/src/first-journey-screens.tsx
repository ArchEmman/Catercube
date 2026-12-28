import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
  Pressable,
  Image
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
import { LineIcon } from './icons';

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
      {/* Dark event summary (UX direction A.1-A.2): date, the guest count as the strongest data point,
          distinct guest and venue rows with their own icons, caterer line and status. Dark surface only
          for this block; the menu, quote and safety sections below stay on calm light surfaces. */}
      <View style={overviewStyles.summary}>
        <View style={overviewStyles.heroMark}>
          <LineIcon name="cloche" size={48} tone="accent" />
        </View>
        <Text style={overviewStyles.summaryDate}>{model.dateLabel}</Text>
        <View style={overviewStyles.summaryRow}>
          <LineIcon name="guests" size={22} tone="light" />
          <Text style={overviewStyles.summaryCount}>{model.guestCount}</Text>
          <Text style={overviewStyles.summaryCountLabel}>guests</Text>
        </View>
        <View style={overviewStyles.summaryRow}>
          <LineIcon name="venue" size={22} tone="light" />
          <Text style={overviewStyles.summaryVenue}>{model.venue}</Text>
        </View>
        <Text style={overviewStyles.summaryCaterer}>Catered by {model.catererName}</Text>
        <View style={overviewStyles.statusRow}>
          <View style={overviewStyles.statusChip}>
            <Text style={overviewStyles.statusChipText}>{model.statusLabel}</Text>
          </View>
        </View>
      </View>

      {/* State-specific "what happens next / who acts next" (V1 audit friction): after
          acceptance this is the host's reminder to record the simulated dispatch before the
          crew can proceed; later states name the crew's move vs the supervisor's closeout. */}
      {model.nextStep ? (
        <Text style={overviewStyles.nextStep}>{model.nextStep}</Text>
      ) : null}

      <View style={overviewStyles.section}>
        <Text style={overviewStyles.sectionTitle}>Menu for this event</Text>
        {model.menuHighlights.map((item) => (
          <View key={item.key} style={overviewStyles.menuRow}>
            <Text style={overviewStyles.menuName}>
              {item.name} <Text style={overviewStyles.menuCategory}>({item.category})</Text>
            </Text>
            <Text style={overviewStyles.menuMeta}>{item.allergenNote}</Text>
          </View>
        ))}
      </View>

      <View style={overviewStyles.section}>
        <Text style={overviewStyles.sectionTitle}>Quote</Text>
        <Text style={overviewStyles.quoteTotal}>{model.totalEstimateLabel}</Text>
        {model.rateNotice ? (
          <Text style={overviewStyles.rateNotice}>{model.rateNotice}</Text>
        ) : null}
      </View>

      <View style={overviewStyles.section}>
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

      <View style={overviewStyles.section}>
        <Text style={overviewStyles.sectionTitle}>Equipment dispatched</Text>
        <Text style={overviewStyles.safetyLine}>{model.equipmentLine}</Text>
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
    borderRadius: tokens.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3
  },
  chipText: {
    color: tokens.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600'
  }
});

const overviewStyles = StyleSheet.create({
  summary: {
    backgroundColor: tokens.colors.brand,
    borderRadius: tokens.radius.lg,
    gap: tokens.spacing.sm,
    padding: tokens.spacing.md
  },
  summaryDate: {
    color: tokens.colors.textOnBrand,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 21
  },
  summaryRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm
  },
  summaryCount: {
    color: tokens.colors.textOnBrand,
    fontSize: 34,
    fontWeight: '700',
    lineHeight: 40
  },
  summaryCountLabel: {
    color: tokens.colors.textOnBrand,
    fontSize: 16,
    lineHeight: 22
  },
  summaryVenue: {
    color: tokens.colors.textOnBrand,
    flex: 1,
    fontSize: 15,
    lineHeight: 21
  },
  summaryCaterer: {
    color: tokens.colors.textOnBrand,
    fontSize: 13,
    lineHeight: 19,
    opacity: 0.85
  },
  heroMark: {
    alignSelf: 'flex-start',
    marginBottom: 4
  },
  card: {
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    padding: tokens.spacing.md
  },
  eventTitle: {
    color: tokens.colors.textPrimary,
    fontSize: 20,
    fontWeight: '700'
  },
  eventSub: {
    color: tokens.colors.textSecondary,
    fontSize: 13,
    marginTop: 2
  },
  nextStep: {
    // Guidance box: quiet but boxed so it reads as "the next move", not event facts.
    backgroundColor: tokens.colors.subtle,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    color: tokens.colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    marginTop: tokens.spacing.sm,
    padding: 10
  },
  statusRow: {
    flexDirection: 'row',
    marginTop: tokens.spacing.sm
  },
  statusChip: {
    backgroundColor: tokens.colors.safeBg,
    borderRadius: tokens.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4
  },
  statusChipText: {
    color: tokens.colors.safe,
    fontSize: 12,
    fontWeight: '700'
  },
  section: {
    borderTopColor: tokens.colors.border,
    borderTopWidth: 1,
    gap: 4,
    marginTop: tokens.spacing.md,
    paddingTop: tokens.spacing.sm
  },
  sectionTitle: {
    color: tokens.colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2
  },
  menuRow: {
    gap: 1
  },
  menuName: {
    color: tokens.colors.textPrimary,
    fontSize: 14
  },
  menuCategory: {
    color: tokens.colors.textSecondary,
    fontSize: 13,
    fontWeight: '400'
  },
  menuMeta: {
    color: tokens.colors.textSecondary,
    fontSize: 12
  },
  quoteTotal: {
    color: tokens.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700'
  },
  rateNotice: {
    color: tokens.colors.textSecondary,
    fontSize: 12
  },
  safetyLine: {
    color: tokens.colors.textSecondary,
    fontSize: 13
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
    color: tokens.colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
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
    backgroundColor: '#2b2b26'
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
