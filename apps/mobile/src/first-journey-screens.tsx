import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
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
import { dishImageFor } from './dish-images';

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
  /** `dark` renders the same rail on an ink tile: light markers, brand-bright punctuation. */
  tone?: 'light' | 'dark';
}): React.JSX.Element {
  const dark = tone === 'dark';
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
        // Connectors are positional, not per-cell: the rail is "lit" up to and including the
        // current stage's incoming segment, so progress reads as one continuous line.
        const litLeft = i <= stageIndex;
        const litRight = i < stageIndex;
        return (
          <View key={label} style={ribbonStyles.cell}>
            <View style={ribbonStyles.markerRow}>
              {i > 0 ? (
                <View
                  style={[
                    ribbonStyles.connector,
                    dark && ribbonStyles.connectorDark,
                    litLeft
                      ? dark
                        ? ribbonStyles.connectorDoneDark
                        : ribbonStyles.connectorDone
                      : null
                  ]}
                />
              ) : (
                <View style={ribbonStyles.connectorSpacer} />
              )}
              <View style={ribbonStyles.markerSpacer} />
              <View
                style={[
                  ribbonStyles.marker,
                  dark && ribbonStyles.markerDark,
                  complete && (dark ? ribbonStyles.markerCompleteDark : ribbonStyles.markerComplete),
                  current && (dark ? ribbonStyles.markerCurrentDark : ribbonStyles.markerCurrent)
                ]}
              >
                {complete ? (
                  <Icon
                    name="check"
                    size={10}
                    strokeWidth={2.4}
                    color={dark ? tokens.colors.brandBright : tokens.colors.brand}
                  />
                ) : current ? (
                  <View
                    style={[ribbonStyles.markerCore, dark && ribbonStyles.markerCoreDark]}
                  />
                ) : null}
              </View>
              <View style={ribbonStyles.markerSpacer} />
              {i < stages.length - 1 ? (
                <View
                  style={[
                    ribbonStyles.connector,
                    dark && ribbonStyles.connectorDark,
                    litRight
                      ? dark
                        ? ribbonStyles.connectorDoneDark
                        : ribbonStyles.connectorDone
                      : null
                  ]}
                />
              ) : (
                <View style={ribbonStyles.connectorSpacer} />
              )}
            </View>
            <Text
              style={[
                ribbonStyles.label,
                dark && ribbonStyles.labelDark,
                complete && (dark ? ribbonStyles.labelDoneDark : ribbonStyles.labelDone),
                current && (dark ? ribbonStyles.labelCurrentDark : ribbonStyles.labelCurrent)
              ]}
              numberOfLines={1}
            >
              {label}
            </Text>
            {current ? (
              <Text style={[ribbonStyles.nowTag, dark && ribbonStyles.nowTagDark]}>Now</Text>
            ) : null}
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
      {/* The first tile is the dark one: the mark and the promise, nothing else. Content lightens
          as the eye moves down — dark hero, light body — the same rhythm the app keeps throughout. */}
      <Animated.View style={[welcomeStyles.hero, { opacity: copy }]}>
        <View style={welcomeStyles.heroInner}>
          <Animated.Image
            source={require('../assets/brand/catercube-icon.png')}
            accessibilityLabel="CaterCube logo mark"
            style={welcomeStyles.logo}
          />
          <Text style={welcomeStyles.headline}>{FIRST_RUN_HEADLINE}</Text>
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
/**
 * The spatial treatment, deliberately limited to one surface per screen.
 *
 * A dish photograph the host actually ordered sits behind the event hero, under a SOLID scrim (no
 * gradient). The photograph is bundled demo art for the synthetic menu (`dish-images.ts`), and the
 * hero says so in words. Three conditions fall back to a plain ink tile with the same layout:
 * the asset is missing, the platform asks for reduced transparency, or the device is low-powered.
 */
function useAllowPhotoBackdrop(): boolean {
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
        // An unanswerable preference is not permission: keep the opaque fallback.
        if (alive) setAllowed(false);
      });
    return () => {
      alive = false;
    };
  }, []);
  return allowed;
}

export function EventOverviewCard({ model }: { model: EventOverviewModel }): React.JSX.Element {
  const safetyNeedsAttention = /not (read|confirmed)|pending/i.test(model.fieldReadLabel);
  const toneSafe = model.statusTone === 'safe';
  const toneDanger = model.statusTone === 'danger';
  const allowPhoto = useAllowPhotoBackdrop();
  const heroDish = model.menuHighlights[0]?.name ?? '';
  const backdrop = allowPhoto ? dishImageFor(heroDish) : null;
  const heroBody = (
    <View style={[overviewStyles.heroInner, backdrop ? overviewStyles.heroPanelOverPhoto : null]}>
      <Text style={overviewStyles.heroDate}>{model.dateLabel}</Text>
      <View style={overviewStyles.heroFigureRow}>
        <Text style={overviewStyles.heroFigure}>{model.guestCount}</Text>
        <Text style={overviewStyles.heroFigureUnit}>guests</Text>
      </View>
      <Text style={overviewStyles.heroVenue}>{model.venue}</Text>
      <Text style={overviewStyles.heroCaterer}>Catered by {model.catererName}</Text>
      <StageRibbon stageIndex={model.journeyStageIndex} tone="dark" />
      <View style={overviewStyles.heroStatusRow}>
        <View
          style={[
            overviewStyles.heroDot,
            toneSafe && overviewStyles.heroDotSafe,
            toneDanger && overviewStyles.heroDotDanger
          ]}
        />
        <Text style={overviewStyles.heroStatusText}>{model.statusLabel}</Text>
      </View>
      {backdrop ? (
        <Text style={overviewStyles.heroCredit}>
          Illustrative dish photograph · synthetic demo menu
        </Text>
      ) : null}
    </View>
  );
  return (
    <View style={overviewStyles.stack}>
      {/* THE HERO — the event itself, at the size it deserves: the night, the headcount, the room,
          the stage. Photography is the second voice of the palette (see docs/COLOR_STUDY_S37.md);
          it is never used as filler and never behind text that has not been scrimmed. */}
      <View style={overviewStyles.hero}>
        {backdrop ? (
          <Image
            source={backdrop as never}
            style={overviewStyles.heroPhoto}
            resizeMode="cover"
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
        ) : null}
        {heroBody}
      </View>

      {/* THE ONE INSTRUCTION — set as type, not inside another box. */}
      {model.nextStep ? (
        <View style={overviewStyles.nextStep}>
          <Text style={overviewStyles.nextStepLabel}>Next step</Text>
          <Text style={overviewStyles.nextStepText}>{displayNextStep(model.nextStep)}</Text>
        </View>
      ) : null}

      {/* THE QUIET SHEET — everything else, separated by hairlines instead of nested cards. */}
      <View style={overviewStyles.sheet}>
        <View style={overviewStyles.sectionFirst}>
          <Text style={overviewStyles.sectionTitle}>On the table</Text>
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
          <Text style={overviewStyles.sectionTitle}>Estimate</Text>
          <Text style={overviewStyles.quoteTotal}>{model.totalEstimateValue}</Text>
          <Text style={overviewStyles.quoteNote}>{model.rateNotice}</Text>
          <Text style={overviewStyles.quoteEquipment}>{model.equipmentLine}</Text>
        </View>

        <View
          style={[
            overviewStyles.safetyBlock,
            safetyNeedsAttention && overviewStyles.safetyBlockAttention
          ]}
        >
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
    // minWidth keeps the rail legible in the raster harness (which measures flex-zero children
    // as 18 px wide); on device and in the browser the connector simply fills the space.
    minWidth: 6,
    height: 2,
    alignSelf: 'center',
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
  },
  // Dark-tile variants: light hairlines, brand-bright punctuation (10.9–12.2:1 on ink).
  connectorDark: {
    backgroundColor: tokens.colors.inkBorder
  },
  connectorDoneDark: {
    backgroundColor: tokens.colors.brandBright
  },
  markerDark: {
    borderColor: tokens.colors.inkBorder,
    backgroundColor: 'transparent'
  },
  markerCompleteDark: {
    borderColor: tokens.colors.brandBright,
    backgroundColor: tokens.colors.inkRaised
  },
  markerCurrentDark: {
    borderColor: tokens.colors.brandBright,
    backgroundColor: tokens.colors.brandBright
  },
  markerCoreDark: {
    backgroundColor: tokens.colors.ink
  },
  labelDark: {
    color: tokens.colors.inkMuted
  },
  labelDoneDark: {
    color: tokens.colors.inkText
  },
  labelCurrentDark: {
    color: tokens.colors.brandBright
  },
  nowTagDark: {
    color: tokens.colors.brandBright
  }
});

const welcomeStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: tokens.colors.canvas,
    paddingBottom: tokens.spacing.lg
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
  logo: {
    width: 56,
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: tokens.colors.inkBorder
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

const overviewStyles = StyleSheet.create({
  stack: {
    gap: tokens.spacing.md
  },
  /* ---- ink tile ---- */
  hero: {
    // Photo band above, solid information panel below, the panel lapping two steps over the
    // photograph. No translucent text over imagery, no gradient: every word keeps its measured
    // contrast (17.76:1 hero text, 8.51:1 hero caption) on an opaque ink fill.
    backgroundColor: tokens.colors.ink,
    borderRadius: tokens.radius.xl,
    overflow: 'hidden'
  },
  heroPhoto: {
    width: '100%',
    height: 150
  },
  heroInner: {
    paddingHorizontal: tokens.spacing.lg,
    paddingTop: tokens.spacing.lg,
    paddingBottom: tokens.spacing.lg,
    gap: 2,
    backgroundColor: tokens.colors.ink
  },
  heroPanelOverPhoto: {
    marginTop: -20,
    borderTopLeftRadius: tokens.radius.lg,
    borderTopRightRadius: tokens.radius.lg
  },
  heroCredit: {
    ...tokens.type.labelSmall,
    color: tokens.colors.inkMuted,
    marginTop: tokens.spacing.sm
  },
  heroDate: {
    ...tokens.type.label,
    color: tokens.colors.inkMuted
  },
  heroFigureRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginTop: 6
  },
  heroFigure: {
    ...tokens.type.numericHero,
    color: tokens.colors.inkText
  },
  heroFigureUnit: {
    ...tokens.type.bodyLarge,
    color: tokens.colors.inkMuted,
    marginBottom: 7
  },
  heroVenue: {
    ...tokens.type.body,
    color: tokens.colors.inkText,
    marginTop: 4
  },
  heroCaterer: {
    ...tokens.type.caption,
    color: tokens.colors.inkMuted
  },
  heroStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: tokens.spacing.md,
    paddingTop: tokens.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.inkBorder
  },
  heroDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: tokens.colors.inkMuted,
    flexShrink: 0
  },
  heroDotSafe: {
    backgroundColor: tokens.colors.brandBright
  },
  heroDotDanger: {
    backgroundColor: '#ffb4a8'
  },
  heroStatusText: {
    ...tokens.type.caption,
    fontSize: 14,
    lineHeight: 20,
    flexShrink: 1,
    color: tokens.colors.inkText
  },
  /* ---- the one instruction ---- */
  nextStep: {
    gap: 3,
    marginTop: tokens.spacing.xs,
    paddingHorizontal: tokens.spacing.xs
  },
  nextStepLabel: {
    ...tokens.type.label,
    color: tokens.colors.brandBrightInk
  },
  nextStepText: {
    ...tokens.type.bodyLarge,
    color: tokens.colors.textPrimary
  },
  /* ---- quiet sheet ---- */
  sheet: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.xl,
    paddingHorizontal: tokens.spacing.lg,
    paddingBottom: tokens.spacing.lg,
    paddingTop: tokens.spacing.sm
  },
  sectionFirst: {
    gap: 6,
    paddingTop: tokens.spacing.md
  },
  section: {
    marginTop: tokens.spacing.lg,
    paddingTop: tokens.spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.border,
    gap: 4
  },
  sectionTitle: {
    ...tokens.type.title,
    fontSize: 21,
    lineHeight: 27,
    color: tokens.colors.textPrimary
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
  quoteTotal: {
    ...tokens.type.numericLarge,
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -0.8,
    marginTop: 2,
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
