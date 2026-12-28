/**
 * Shared stage-progress surface (UX finishing pass, brief 4.A / 4.F).
 *
 * One meaningful line icon per stage, a thin connector rail, and an explicit, non-color-only
 * state treatment: Done / Now / Upcoming is always written out as text so status never depends on
 * color alone. The stages themselves come from `eventTimelineModel` (the core's own transition
 * order); this component only presents them - it never changes lifecycle semantics.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tokens } from './tokens';
import { LineIcon, type LineIconName } from './icons';
import type { TimelineStage } from './event-builder';

/** One icon per stage, from the installed line-icon family (decorative; labels carry the text). */
const STAGE_ICON: Readonly<Record<string, LineIconName>> = {
  REQUESTED: 'send',
  VENDOR_ACCEPTED: 'shield',
  OPERATIONS_ASSIGNED: 'route',
  PICKUP_COMPLETED: 'route',
  ARRIVED_AT_VENUE: 'venue',
  SERVING_STARTED: 'cloche',
  EQUIPMENT_RETURNED: 'route',
  CLOSED: 'check'
};

const STATE_TEXT: Readonly<Record<TimelineStage['state'], string>> = {
  done: 'Done',
  current: 'Now',
  pending: 'Upcoming'
};

export function StageProgress({ stages }: { stages: readonly TimelineStage[] }): React.JSX.Element {
  if (stages.length === 0) return <></>;
  return (
    <View style={stageStyles.rail}>
      {stages.map((stage, index) => {
        const state = stage.state;
        const iconColor =
          state === 'done' || state === 'current' ? tokens.colors.accent : tokens.colors.textSecondary;
        return (
          <View key={stage.status} style={stageStyles.row}>
            <View style={stageStyles.markerColumn}>
              <View
                style={[
                  stageStyles.marker,
                  state === 'current' && stageStyles.markerCurrent
                ]}
              >
                <LineIcon name={STAGE_ICON[stage.status] ?? 'route'} size={20} color={iconColor} />
                {state === 'done' ? (
                  <View style={stageStyles.doneBadge}>
                    <LineIcon name="check" size={11} color="#ffffff" />
                  </View>
                ) : null}
              </View>
              {index < stages.length - 1 ? (
                <View
                  style={[
                    stageStyles.connector,
                    stage.state === 'done' && stageStyles.connectorDone
                  ]}
                />
              ) : null}
            </View>
            <View style={stageStyles.textColumn}>
              <Text
                style={[
                  stageStyles.label,
                  state === 'current' && stageStyles.labelCurrent,
                  state === 'pending' && stageStyles.labelPending
                ]}
              >
                {stage.label}
              </Text>
              {/* Explicit state text: status is never color-only. */}
              <Text
                style={[
                  stageStyles.state,
                  state === 'current' && stageStyles.stateCurrent,
                  state === 'pending' && stageStyles.statePending
                ]}
              >
                {STATE_TEXT[state]}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const stageStyles = StyleSheet.create({
  rail: {
    gap: 0,
    marginTop: 4
  },
  row: {
    flexDirection: 'row',
    gap: tokens.spacing.sm
  },
  markerColumn: {
    alignItems: 'center',
    width: 28
  },
  marker: {
    alignItems: 'center',
    borderRadius: 16,
    height: 28,
    justifyContent: 'center',
    width: 28
  },
  markerCurrent: {
    backgroundColor: tokens.colors.accentSoft,
    borderColor: tokens.colors.accent,
    borderWidth: 1.5
  },
  doneBadge: {
    backgroundColor: tokens.colors.accent,
    borderRadius: 8,
    bottom: -3,
    height: 14,
    position: 'absolute',
    right: -3,
    width: 14,
    alignItems: 'center',
    justifyContent: 'center'
  },
  connector: {
    backgroundColor: tokens.colors.border,
    flex: 1,
    minHeight: 8,
    width: 2
  },
  connectorDone: {
    backgroundColor: tokens.colors.accentBorder
  },
  textColumn: {
    flex: 1,
    paddingBottom: 10
  },
  label: {
    color: tokens.colors.textPrimary,
    fontSize: 13,
    lineHeight: 19
  },
  labelCurrent: {
    fontWeight: '700'
  },
  labelPending: {
    color: tokens.colors.textSecondary
  },
  state: {
    color: tokens.colors.textSecondary,
    fontSize: 11,
    lineHeight: 15
  },
  stateCurrent: {
    color: tokens.colors.accentText,
    fontWeight: '700'
  },
  statePending: {
    color: tokens.colors.textSecondary
  }
});
