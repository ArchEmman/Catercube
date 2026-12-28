import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  ImageBackground,
  Platform,
  ScrollView,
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
import { backdropAvailable, compositionName, type Composition } from './composition';
import { Icon } from './icon';
import { BrassRule, StageRail } from './motif';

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
export function StageRibbon({
  stageIndex,
  tone = 'light'
}: {
  stageIndex: number;
  /** `dark` renders the same rail on the ink field: amber plates and light words. */
  tone?: 'light' | 'dark';
}): React.JSX.Element {
  // One shared rail for every occurrence of Plan / Safety / Send / Track (overview, tracking,
  // harness pages): icons + connector + shape + word, never colour alone.
  return <StageRail stageIndex={stageIndex} tone={tone} />;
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
    // Scrollable so the CTA is always reachable: on short screens or with large text the
    // content is taller than the viewport, and a fixed container clipped the button at the bottom.
    <ScrollView
      style={welcomeStyles.screen}
      contentContainerStyle={welcomeStyles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* The first tile is the dark one: the mark and the promise, nothing else. Content lightens
          as the eye moves down — dark hero, light body — the same rhythm the app keeps throughout. */}
      <Animated.View style={[welcomeStyles.hero, { opacity: copy }]}>
        <View style={welcomeStyles.heroInner}>
          {/* The supplied mark is a near-black tile; on an espresso field it would disappear, so it
              sits on a brass plate — a warm ring around the mark, with the mark itself untouched. */}
          <View style={welcomeStyles.plateRow}>
            <View style={welcomeStyles.logoPlate}>
              <Animated.Image
                source={require('../assets/brand/catercube-icon.png')}
                accessibilityLabel="CaterCube logo mark"
                style={welcomeStyles.logo}
              />
            </View>
          </View>
          <Text style={welcomeStyles.headline}>{FIRST_RUN_HEADLINE}</Text>
          {/* The catering mark: a serving dome at 44 dp on a brass plate — the app's strongest
              own symbol, sized to be seen. The supplied CaterCube cube stays untouched above it. */}
          <View style={welcomeStyles.heroMark}>
            <Icon name="cloche" size={44} strokeWidth={1.6} color={tokens.colors.brandBright} />
          </View>
        </View>
      </Animated.View>

      <Animated.View style={[welcomeStyles.body, { opacity: copy }]}>
        <Text style={welcomeStyles.bodyText}>{FIRST_RUN_BODY}</Text>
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
    </ScrollView>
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
    alignItems: 'flex-start',
    gap: 3
  },
  markRow: {
    // A ROW, not a column: a fixed-size shape inside a stretched column fills the width.
    flexDirection: 'row',
    alignItems: 'center',
    height: 17
  },
  stateRow: {
    minHeight: 14,
    justifyContent: 'center'
  },
  label: {
    ...tokens.type.labelSmall,
    color: tokens.colors.textSecondary
  },
  labelDark: {
    color: tokens.colors.inkMuted
  },
  labelDone: {
    color: tokens.colors.textPrimary
  },
  labelDoneDark: {
    color: tokens.colors.inkText
  },
  labelCurrent: {
    ...tokens.type.labelSmall,
    color: tokens.colors.brand
  },
  labelCurrentDark: {
    color: tokens.colors.brandBright
  },
  state: {
    ...tokens.type.labelSmall,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.1,
    color: tokens.colors.textSecondary
  },
  stateDark: {
    color: tokens.colors.inkMuted
  },
  stateNow: {
    color: tokens.colors.brand
  },
  stateNowDark: {
    color: tokens.colors.brandBright
  }
});

const welcomeStyles = StyleSheet.create({
  frieze: {
    marginTop: tokens.spacing.lg,
    marginBottom: tokens.spacing.xs
  },
  screen: {
    flex: 1,
    backgroundColor: tokens.colors.canvas
  },
  scrollContent: {
    flexGrow: 1,
    // Bottom inset: the CTA must clear the system navigation bar. No safe-area library is installed,
    // so Android gets a fixed allowance for the gesture/3-button bar (approximate, not measured).
    paddingBottom: tokens.spacing.lg + (Platform.OS === 'android' ? 48 : 0)
  },
  hero: {
    // Background and radius on the outer box, padding on the inner one: the painted tile can never
    // grow past the space the layout reserved for it.
    backgroundColor: tokens.colors.ink,
    borderBottomLeftRadius: tokens.radius.xl,
    borderBottomRightRadius: tokens.radius.xl,
    overflow: 'hidden'
  },
  heroInner: {
    paddingHorizontal: tokens.spacing.lg,
    paddingTop: tokens.spacing.xl + tokens.spacing.md,
    paddingBottom: tokens.spacing.xl,
    gap: tokens.spacing.md
  },
  plateRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start'
  },
  logoPlate: {
    // The supplied mark is a near-black tile; the plate is a warm brass ring AROUND it. A row
    // wrapper keeps the plate at its own size instead of stretching to the column.
    width: 66,
    height: 66,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 5,
    borderRadius: 19,
    backgroundColor: tokens.colors.inkRaised,
    borderWidth: 1,
    borderColor: 'rgba(246, 168, 92, 0.55)'
  },
  logo: {
    width: 56,
    height: 56,
    borderRadius: 14
  },
  heroMark: {
    width: 72,
    height: 72,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(246, 168, 92, 0.45)',
    backgroundColor: tokens.colors.inkRaised,
    marginTop: tokens.spacing.xs
  },
  headline: {
    ...tokens.type.displayXL,
    color: tokens.colors.inkText
  },
  body: {
    paddingHorizontal: tokens.spacing.lg,
    paddingTop: tokens.spacing.md,
    gap: tokens.spacing.md
  },
  bodyText: {
    ...tokens.type.bodyLarge,
    color: tokens.colors.textSecondary
  },
  ctaWrap: {
    // Pushed to the bottom on tall screens; the padding guarantees a gap from the journey strip
    // even when the screen is short or the text is scaled up and the auto margin collapses.
    marginTop: 'auto',
    paddingTop: tokens.spacing.lg,
    paddingHorizontal: tokens.spacing.lg,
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
    backgroundColor: tokens.colors.brandPressed,
    transform: [{ scale: 0.98 }]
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

/**
 * The event overview — the screen a host opens when they want to know where the night stands.
 *
 * HIERARCHY (Session 38 rebuild; the owner rejected the photo-band hero as a reskin):
 *   1. THE PLATE — the event itself on ink: when, how many, where, who cooks, and where the
 *      journey has got to. Typographic only: no photograph, no thumbnail, no decorative art.
 *   2. THE INSTRUCTION — the single next thing to do, set as type. One job.
 *   3. THE SHEET — money and safety, the two things a host is accountable for, sharing one paper
 *      ground separated by hairlines instead of stacked cards.
 *   4. THE TABLE — the menu as reference, on the canvas, quieter than everything above it.
 *
 * Depth is a luminance step (ink → paper → canvas), never a shadow, gradient or overlap: the
 * previous pass lapped the panel over a photo band, which read as a gimmick and has been removed.
 */
/** Reduced-transparency / fallback gate for any imagery-backed surface. */
function useAllowBackdrop(): boolean {
  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    const api = AccessibilityInfo as unknown as {
      isReduceTransparencyEnabled?: () => Promise<boolean>;
    };
    if (typeof api.isReduceTransparencyEnabled !== 'function') return;
    let alive = true;
    api
      .isReduceTransparencyEnabled()
      .then((reduced) => {
        if (alive) setAllowed(!reduced);
      })
      .catch(() => {
        // An unanswerable preference is not permission.
        if (alive) setAllowed(false);
      });
    return () => {
      alive = false;
    };
  }, []);
  return allowed;
}

const BACKDROP = require('../assets/backdrops/banquet-hall-cool.jpg');

/**
 * The event header, in one of two compositions.
 *
 * Both carry the same facts in the same order (when, how many, where, who cooks, progress, state),
 * so the composition changes the atmosphere, never the information.
 *
 * `field` uses an ILLUSTRATIVE backdrop: an AI-generated empty banquet room, credited in words on
 * the surface. It is not the venue, not a vendor's room, and not evidence of fulfilment. Every word
 * sits on the opaque ink scrim (not on raw pixels); if the platform asks for reduced transparency,
 * or the asset cannot be resolved, the same layout degrades to the `plate` band.
 */
function EventHeader({
  model,
  composition
}: {
  model: EventOverviewModel;
  composition: Composition;
}): React.JSX.Element {
  const allowBackdrop = useAllowBackdrop();
  const toneSafe = model.statusTone === 'safe';
  const toneDanger = model.statusTone === 'danger';
  const stagesDone = Math.min(model.journeyStageIndex, 4);
  const useField = composition === 'field' && allowBackdrop && backdropAvailable;
  const useMist = composition === 'frieze';

  const statusRow = (
    <View style={useMist ? overviewStyles.glassStatusRow : overviewStyles.sheetStatusRow}>
      <View
        style={[
          useMist ? overviewStyles.glassDot : overviewStyles.sheetDot,
          toneSafe && (useMist ? overviewStyles.glassDotSafe : overviewStyles.sheetDotSafe),
          toneDanger && (useMist ? overviewStyles.glassDotDanger : overviewStyles.sheetDotDanger)
        ]}
      />
      <Text style={useMist ? overviewStyles.glassStatusText : overviewStyles.sheetStatusText}>
        {model.statusLabel}
      </Text>
    </View>
  );

  /* On the vivid field the progress block is a GLASS PANEL set inside the band: a translucent
     violet-white surface with the deep ground visible through it. Every word is measured against
     the composite (ink 14.15:1, secondary 7.05:1) - glass is a material here, never a contrast bet. */
  const progressBlock = (
    <View
      style={[
        useMist ? overviewStyles.glassPanel : overviewStyles.sheetHead,
        // Reduced transparency (or an unanswerable preference): the same panel in its measured
        // opaque composite, so the surface never depends on what is behind it.
        useMist && !allowBackdrop && overviewStyles.glassPanelOpaque,
        useField && overviewStyles.sheetHeadGlass
      ]}
    >
      <View style={overviewStyles.plateProgressHead}>
        <Text style={useMist ? overviewStyles.glassLabel : overviewStyles.sheetProgressLabel}>
          Progress
        </Text>
        <Text style={useMist ? overviewStyles.glassValue : overviewStyles.sheetProgressValue}>
          {stagesDone} of 4 stages done
        </Text>
      </View>
      <StageRibbon stageIndex={model.journeyStageIndex} tone="light" />
      {useMist ? <BrassRule tone="light" style={overviewStyles.progressRule} /> : null}
      {statusRow}
    </View>
  );

  if (useMist) {
    return (
      <View style={overviewStyles.mist}>
        {/* The top band is a composed header, not an empty strip beside a badge: the catering mark
            at the left, and a faint scatter of the same line-art family filling the space to its
            right. The scatter is decorative (aria-hidden) and muting respects reduced transparency;
            nothing in it sits behind a word. */}
        <View style={overviewStyles.mistTopRow}>
          <Icon name="cloche" size={34} strokeWidth={1.5} color={tokens.colors.brandBright} />
          <View style={overviewStyles.mistScatter} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Icon name="plate" size={26} strokeWidth={1.1} color={tokens.colors.brandBright} />
            <Icon name="cutlery" size={24} strokeWidth={1.4} color={tokens.colors.brandBright} />
            <Icon name="pot" size={22} strokeWidth={1.2} color={tokens.colors.brandBright} />
          </View>
        </View>
        <View style={overviewStyles.mistFactRow}>
          <Icon name="calendar" size={15} strokeWidth={1.6} color={tokens.colors.brandBright} />
          <Text style={overviewStyles.mistDate}>{model.dateLabel}</Text>
        </View>
        <View style={overviewStyles.mistFigureRow}>
          <Icon name="people" size={22} strokeWidth={1.7} color={tokens.colors.brandBright} />
          <Text style={overviewStyles.mistFigure}>{model.guestCount}</Text>
          <Text style={overviewStyles.mistFigureUnit}>guests</Text>
        </View>
        <View style={overviewStyles.mistFactRow}>
          <Icon name="pin" size={15} strokeWidth={1.6} color={tokens.colors.inkMuted} />
          <Text style={overviewStyles.mistVenue}>{model.venue}</Text>
        </View>
        <View style={overviewStyles.mistFactRow}>
          <Icon name="pot" size={15} strokeWidth={1.6} color={tokens.colors.inkMuted} />
          <Text style={overviewStyles.mistCaterer}>Catered by {model.catererName}</Text>
        </View>
        {progressBlock}
      </View>
    );
  }

  return (
    <View style={overviewStyles.stack}>
      {useField ? (
        <ImageBackground
          source={BACKDROP as never}
          style={overviewStyles.field}
          resizeMode="cover"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          <View style={overviewStyles.fieldScrim} />
          <View style={overviewStyles.fieldContent}>
            <Text style={overviewStyles.plateDate}>{model.dateLabel}</Text>
            <View style={overviewStyles.plateFigureRow}>
              <Text style={overviewStyles.plateFigure}>{model.guestCount}</Text>
              <Text style={overviewStyles.plateFigureUnit}>guests</Text>
            </View>
            <Text style={overviewStyles.plateVenue}>{model.venue}</Text>
            <Text style={overviewStyles.plateCaterer}>Catered by {model.catererName}</Text>
          </View>
          <Text style={overviewStyles.fieldCredit}>
            Illustrative AI-generated interior · not the venue
          </Text>
        </ImageBackground>
      ) : (
        <View style={overviewStyles.plate}>
          <Text style={overviewStyles.plateDate}>{model.dateLabel}</Text>
          <View style={overviewStyles.plateFigureRow}>
            <Text style={overviewStyles.plateFigure}>{model.guestCount}</Text>
            <Text style={overviewStyles.plateFigureUnit}>guests</Text>
          </View>
          <Text style={overviewStyles.plateVenue}>{model.venue}</Text>
          <Text style={overviewStyles.plateCaterer}>Catered by {model.catererName}</Text>
        </View>
      )}
      {progressBlock}
    </View>
  );
}

/**
 * The event overview — the screen a host opens when they want to know where the night stands.
 *
 * Order: the event itself, the one thing to do next, the money and the safety facts (one sheet),
 * then the menu as reference. Depth is a luminance/material step (field → sheet → canvas), never a
 * shadow or a gradient, and never a dish photograph on this screen.
 */
export function EventOverviewCard({
  model,
  composition = compositionName
}: {
  model: EventOverviewModel;
  composition?: Composition;
}): React.JSX.Element {
  const safetyNeedsAttention = /not (read|confirmed)|pending/i.test(model.fieldReadLabel);
  return (
    <View style={overviewStyles.stack}>
      <EventHeader model={model} composition={composition} />

      {/* 2 · THE INSTRUCTION */}
      {model.nextStep ? (
        <View style={overviewStyles.nextStep}>
          <Text style={overviewStyles.nextStepLabel}>Next step</Text>
          <Text style={overviewStyles.nextStepText}>{displayNextStep(model.nextStep)}</Text>
        </View>
      ) : null}

      {/* 3 · THE SHEET — money, then safety, one ground. */}
      <View style={overviewStyles.sheet}>
        <View style={overviewStyles.sheetBlock}>
          <Text style={overviewStyles.sheetKicker}>Estimate</Text>
          <Text style={overviewStyles.sheetTotal}>{model.totalEstimateValue}</Text>
          <View style={overviewStyles.ledgerRow}>
            <Text style={overviewStyles.ledgerLabel}>Rates</Text>
            <Text style={overviewStyles.ledgerValue}>{model.rateNotice}</Text>
          </View>
          <View style={[overviewStyles.ledgerRow, overviewStyles.ledgerRowTight]}>
            <Text style={overviewStyles.ledgerLabel}>Equipment</Text>
            <Text style={overviewStyles.ledgerValue}>{model.equipmentLine}</Text>
          </View>
        </View>

        <View style={[overviewStyles.sheetBlock, overviewStyles.sheetBlockDivided]}>
          <View style={overviewStyles.safetyHead}>
            <Icon
              name={safetyNeedsAttention ? 'bang' : 'check'}
              size={16}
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

      {/* 4 · THE TABLE — reference material, deliberately the quietest block on the screen. */}
      <View style={overviewStyles.menuBlock}>
        <View style={overviewStyles.menuHead}>
          <Text style={overviewStyles.menuKicker}>On the table</Text>
          <Text style={overviewStyles.menuCount}>{model.menuHighlights.length} dishes</Text>
        </View>
        {model.menuHighlights.map((item, index) => (
          <View key={item.key} style={[overviewStyles.menuRow, index === 0 && overviewStyles.menuRowFirst]}>
            <Text style={overviewStyles.menuName}>{item.name}</Text>
            <Text style={overviewStyles.menuMeta}>
              {item.category}. {item.allergenNote}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const overviewStyles = StyleSheet.create({
  stack: {
    gap: tokens.spacing.lg
  },

  /* ---- the mist: the vivid field, with a glass panel set inside it ---- */
  mist: {
    marginHorizontal: -tokens.spacing.md,
    paddingHorizontal: tokens.spacing.md + 2,
    paddingTop: tokens.spacing.sm,
    paddingBottom: tokens.spacing.lg,
    backgroundColor: tokens.colors.ink,
    borderBottomLeftRadius: tokens.radius.xl,
    borderBottomRightRadius: tokens.radius.xl,
    gap: 2
  },
  mistTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: tokens.spacing.md
  },
  mistScatter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    opacity: 0.42
  },
  mistFactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  mistDate: {
    ...tokens.type.label,
    color: tokens.colors.inkMuted,
    // Long date strings and larger text wrap inside the fact row rather than widening the field.
    flexShrink: 1
  },
  mistFigureRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    marginTop: 2
  },
  mistFigure: {
    ...tokens.type.numericHero,
    fontSize: 54,
    lineHeight: 58,
    letterSpacing: -1.6,
    color: tokens.colors.inkText
  },
  mistFigureUnit: {
    ...tokens.type.bodyLarge,
    color: tokens.colors.inkMuted,
    marginBottom: 9
  },
  mistVenue: {
    ...tokens.type.body,
    color: tokens.colors.inkText,
    marginTop: 2,
    flexShrink: 1
  },
  mistCaterer: {
    ...tokens.type.caption,
    color: tokens.colors.inkMuted,
    flexShrink: 1
  },
  glassPanel: {
    // Selective glass: one panel per screen, over the solid espresso field, at 92 % opacity. Text is
    // measured against the COMPOSITE (#ebe0d1): 14.05:1 primary, 8.31:1 secondary.
    marginTop: tokens.spacing.lg,
    backgroundColor: 'rgba(253, 242, 226, 0.92)',
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.30)',
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.md,
    gap: 2
  },
  glassPanelOpaque: {
    backgroundColor: '#ebe0d1'
  },
  glassLabel: {
    ...tokens.type.labelSmall,
    color: tokens.colors.textSecondary
  },
  glassValue: {
    ...tokens.type.labelSmall,
    color: tokens.colors.textPrimary
  },
  glassStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: tokens.spacing.sm,
    paddingTop: tokens.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.border
  },
  glassDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: tokens.colors.textSecondary,
    flexShrink: 0
  },
  glassDotSafe: {
    backgroundColor: tokens.colors.safe
  },
  glassDotDanger: {
    backgroundColor: tokens.colors.danger
  },
  glassStatusText: {
    ...tokens.type.caption,
    fontSize: 14,
    lineHeight: 20,
    flexShrink: 1,
    color: tokens.colors.textPrimary
  },
  /* ---- the frieze: light-first header on the brightest surface, bordered by the motif ---- */
  friezeHead: {
    marginHorizontal: -tokens.spacing.md,
    paddingHorizontal: tokens.spacing.md + 2,
    paddingBottom: tokens.spacing.md,
    backgroundColor: tokens.colors.paper,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: tokens.colors.border,
    gap: 2
  },
  friezeBand: {
    marginBottom: tokens.spacing.sm,
    marginHorizontal: -tokens.spacing.md
  },
  friezeDate: {
    ...tokens.type.label,
    color: tokens.colors.textSecondary
  },
  friezeFigureRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    marginTop: 2
  },
  friezeFigure: {
    ...tokens.type.numericHero,
    fontSize: 54,
    lineHeight: 58,
    letterSpacing: -1.6,
    color: tokens.colors.textPrimary
  },
  friezeFigureUnit: {
    ...tokens.type.bodyLarge,
    color: tokens.colors.textSecondary,
    marginBottom: 9
  },
  friezeVenue: {
    ...tokens.type.body,
    color: tokens.colors.textPrimary,
    marginTop: 2
  },
  friezeCaterer: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  },
  sheetHeadBare: {
    paddingTop: tokens.spacing.xs,
    paddingBottom: tokens.spacing.sm,
    gap: 2
  },
  progressRule: {
    marginTop: tokens.spacing.sm
  },

  /* ---- the field: illustrative backdrop, solid scrim, glass sheet lapping it ---- */
  field: {
    marginHorizontal: -tokens.spacing.md,
    paddingHorizontal: tokens.spacing.md + 2,
    paddingTop: tokens.spacing.lg,
    paddingBottom: tokens.spacing.lg + 20,
    borderBottomLeftRadius: tokens.radius.xl,
    borderBottomRightRadius: tokens.radius.xl,
    overflow: 'hidden',
    backgroundColor: tokens.colors.ink,
    gap: 2
  },
  fieldPhoto: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '100%'
  },
  fieldScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '100%',
    backgroundColor: tokens.colors.scrim
  },
  fieldContent: {
    gap: 2
  },
  fieldCredit: {
    ...tokens.type.labelSmall,
    color: tokens.colors.inkMuted,
    marginTop: tokens.spacing.sm
  },
  sheetHead: {
    backgroundColor: tokens.colors.paper,
    borderRadius: tokens.radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.colors.border,
    paddingHorizontal: tokens.spacing.lg,
    paddingVertical: tokens.spacing.lg,
    gap: 2
  },
  sheetHeadGlass: {
    // A glass pane only at the joint: 96 % paper, so nothing a reader depends on is translucent.
    backgroundColor: 'rgba(251, 253, 253, 0.96)'
  },
  sheetProgressLabel: {
    ...tokens.type.labelSmall,
    color: tokens.colors.textSecondary
  },
  sheetProgressValue: {
    ...tokens.type.labelSmall,
    color: tokens.colors.textPrimary
  },
  sheetStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: tokens.spacing.sm,
    paddingTop: tokens.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.border
  },
  sheetDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: tokens.colors.textSecondary,
    flexShrink: 0
  },
  sheetDotSafe: {
    backgroundColor: tokens.colors.safe
  },
  sheetDotDanger: {
    backgroundColor: tokens.colors.danger
  },
  sheetStatusText: {
    ...tokens.type.caption,
    fontSize: 14,
    lineHeight: 20,
    flexShrink: 1,
    color: tokens.colors.textPrimary
  },

  /* ---- 1 · the plate: ink ground, type only ---- */
  plate: {
    // Edge-to-edge: the screen opens on a dark band, not on a floating card. It bleeds through the
    // scroll container's 16 dp gutter and meets the preview strip, so the event reads as the
    // surface the rest of the screen sits on. Everything below it stays inset on the canvas.
    backgroundColor: tokens.colors.ink,
    marginHorizontal: -tokens.spacing.md,
    paddingHorizontal: tokens.spacing.md + 2,
    paddingTop: tokens.spacing.lg,
    paddingBottom: tokens.spacing.md + 2,
    borderBottomLeftRadius: tokens.radius.xl,
    borderBottomRightRadius: tokens.radius.xl,
    gap: 2
  },
  plateDate: {
    ...tokens.type.label,
    color: tokens.colors.inkMuted
  },
  plateFigureRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginTop: 4
  },
  plateFigure: {
    ...tokens.type.numericHero,
    color: tokens.colors.inkText
  },
  plateFigureUnit: {
    ...tokens.type.bodyLarge,
    color: tokens.colors.inkMuted,
    marginBottom: 7
  },
  plateVenue: {
    ...tokens.type.body,
    color: tokens.colors.inkText,
    marginTop: 2
  },
  plateCaterer: {
    ...tokens.type.caption,
    color: tokens.colors.inkMuted
  },
  plateProgress: {
    marginTop: tokens.spacing.md,
    paddingTop: tokens.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.inkBorder,
    gap: 2
  },
  plateProgressHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between'
  },
  plateProgressLabel: {
    ...tokens.type.labelSmall,
    color: tokens.colors.inkMuted
  },
  plateProgressValue: {
    ...tokens.type.labelSmall,
    color: tokens.colors.inkText
  },
  plateStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: tokens.spacing.sm,
    paddingTop: tokens.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.inkBorder
  },
  plateDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: tokens.colors.inkMuted,
    flexShrink: 0
  },
  plateDotSafe: {
    backgroundColor: tokens.colors.brandBright
  },
  plateDotDanger: {
    backgroundColor: '#ffb4a8'
  },
  plateStatusText: {
    ...tokens.type.caption,
    fontSize: 14,
    lineHeight: 20,
    flexShrink: 1,
    color: tokens.colors.inkText
  },

  /* ---- 2 · the instruction: type, not a box ---- */
  nextStep: {
    gap: 3
  },
  nextStepLabel: {
    ...tokens.type.label,
    color: tokens.colors.brandBrightInk
  },
  nextStepText: {
    ...tokens.type.bodyLarge,
    color: tokens.colors.textPrimary
  },

  /* ---- 3 · the sheet: paper, hairline-separated blocks, no nested cards ---- */
  sheet: {
    backgroundColor: tokens.colors.paper,
    borderRadius: tokens.radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.colors.border,
    paddingHorizontal: tokens.spacing.lg,
    paddingVertical: tokens.spacing.lg
  },
  sheetBlock: {
    gap: 6
  },
  sheetBlockDivided: {
    marginTop: tokens.spacing.lg,
    paddingTop: tokens.spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.border
  },
  sheetKicker: {
    ...tokens.type.label,
    color: tokens.colors.textSecondary
  },
  sheetTotal: {
    ...tokens.type.numericLarge,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -0.9,
    color: tokens.colors.textPrimary
  },
  ledgerRow: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: tokens.spacing.sm,
    marginTop: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.border
  },
  ledgerRowTight: {
    paddingTop: tokens.spacing.sm
  },
  ledgerLabel: {
    ...tokens.type.label,
    color: tokens.colors.textSecondary,
    width: 82,
    paddingTop: 2
  },
  ledgerValue: {
    ...tokens.type.caption,
    color: tokens.colors.textPrimary,
    flex: 1
  },
  safetyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4
  },
  safetyTitle: {
    ...tokens.type.section,
    fontSize: 17,
    lineHeight: 23,
    flexShrink: 1,
    color: tokens.colors.textPrimary
  },
  fact: {
    gap: 1,
    paddingTop: tokens.spacing.sm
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
  },

  /* ---- 4 · the table: canvas ground, hairline rows ---- */
  menuBlock: {
    marginTop: tokens.spacing.xs
  },
  menuHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingBottom: tokens.spacing.sm
  },
  menuKicker: {
    ...tokens.type.section,
    fontSize: 19,
    lineHeight: 25,
    color: tokens.colors.textPrimary
  },
  menuCount: {
    ...tokens.type.label,
    color: tokens.colors.textSecondary
  },
  menuRow: {
    paddingTop: tokens.spacing.sm + 2,
    paddingBottom: tokens.spacing.sm + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.border,
    gap: 2
  },
  menuRowFirst: {
    borderTopWidth: StyleSheet.hairlineWidth
  },
  menuName: {
    ...tokens.type.bodyStrong,
    color: tokens.colors.textPrimary
  },
  menuMeta: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  }
});
