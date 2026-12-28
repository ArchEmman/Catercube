/**
 * Notice banner — the one place the app confirms or refuses an action in place.
 *
 * Owner direction (S44): confirmations should behave like the notification banners people already
 * know — a floating card that arrives from the top of the screen and can be flicked away — rather
 * than a coloured strip bolted into the layout. So:
 *
 *   · the card floats above the content with a soft shadow and rounded corners, carrying a small
 *     icon disc, a bold line and the detail beneath it;
 *   · a swipe UP dismisses it (PanResponder, 34 dp or a fast flick), which is the gesture the
 *     owner asked for;
 *   · an explicit 44 dp close button does the same thing, because a gesture can never be the only
 *     way to dismiss something (and it is what makes the state reviewable without touch);
 *   · success notices retire on their own after a few seconds; an error stays until it is read.
 *
 * The card is announced (`accessibilityRole="alert"` for errors, a polite live region for
 * successes) so the wording is never only visual. Colour never carries the meaning alone: each
 * tone has its own title, icon and role.
 */
import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { tokens } from './tokens';
import { Icon } from './icon';

export type NoticeTone = 'success' | 'error';

export function NoticeBanner({
  tone,
  title,
  message,
  onDismiss,
  autoDismissMs = tone === 'success' ? 7000 : 0
}: {
  tone: NoticeTone;
  title: string;
  message: string;
  onDismiss: () => void;
  autoDismissMs?: number;
}): React.JSX.Element {
  const rise = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Slide in from just above its resting place. Values are already at rest when animation is
    // unavailable (the evidence renderer), so nothing depends on the motion to be legible.
    Animated.timing(rise, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [rise]);

  useEffect(() => {
    if (autoDismissMs <= 0) return undefined;
    const timer = setTimeout(onDismiss, autoDismissMs);
    return () => clearTimeout(timer);
  }, [autoDismissMs, onDismiss]);

  const dismiss = useCallback(() => onDismiss(), [onDismiss]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          gesture.dy < -6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderRelease: (_event, gesture) => {
          if (gesture.dy < -34 || gesture.vy < -0.5) dismiss();
        }
      }),
    [dismiss]
  );

  const isError = tone === 'error';
  return (
    <Animated.View
      {...pan.panHandlers}
      accessibilityRole={isError ? 'alert' : undefined}
      accessibilityLiveRegion={isError ? 'assertive' : 'polite'}
      accessibilityLabel={`${title}. ${message}. Swipe up or use the close button to dismiss.`}
      style={[
        styles.card,
        {
          // Only the entrance offset animates: legibility never depends on the motion, and a
          // renderer without animation still shows a fully visible card.
          transform: [
            {
              translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [10, 0] })
            }
          ]
        }
      ]}
    >
      <View style={[styles.disc, isError ? styles.discError : styles.discSuccess]}>
        <Icon
          name={isError ? 'bang' : 'check'}
          size={15}
          strokeWidth={2.2}
          color={isError ? tokens.colors.danger : tokens.colors.safe}
        />
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.message}>{message}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Dismiss ${isError ? 'error' : 'confirmation'}`}
        onPress={dismiss}
        style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
        hitSlop={6}
      >
        <View style={styles.closeGlyph}>
          <Icon name="plus" size={15} strokeWidth={2} color={tokens.colors.textSecondary} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'flex-start',
    backgroundColor: tokens.colors.paper,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginHorizontal: tokens.spacing.md,
    marginTop: tokens.spacing.xs,
    paddingBottom: 12,
    paddingHorizontal: 12,
    paddingTop: 12,
    // A floating layer needs the shadow to read as one; the border keeps the edge honest where
    // shadows are suppressed.
    shadowColor: '#20100a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 6
  },
  disc: {
    alignItems: 'center',
    borderRadius: 12,
    height: 24,
    justifyContent: 'center',
    width: 24
  },
  discSuccess: {
    backgroundColor: tokens.colors.safeBg
  },
  discError: {
    backgroundColor: tokens.colors.dangerBg
  },
  text: {
    flex: 1,
    gap: 2
  },
  title: {
    ...tokens.type.bodyStrong,
    color: tokens.colors.textPrimary
  },
  message: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  },
  close: {
    alignItems: 'center',
    height: tokens.touchTargetMin,
    justifyContent: 'center',
    marginRight: -6,
    marginTop: -10,
    width: tokens.touchTargetMin
  },
  closePressed: {
    opacity: 0.6
  },
  closeGlyph: {
    // A rotated plus reads as a cross without shipping a second glyph for it.
    transform: [{ rotate: '45deg' }]
  }
});
