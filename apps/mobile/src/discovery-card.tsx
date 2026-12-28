/**
 * One caterer fixture card (UX finishing brief 4.B). Name first, concise facts from existing data
 * only, the simulated approval state, and the synthetic disclosure at the decision point.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { VendorCatalogRecord } from '@catercube/core';
import { FIXTURE_DISCLOSURE, fixtureApprovalLabel } from './discovery-model';
import { LineIcon } from './icons';
import { tokens } from './tokens';

export function FixtureCaterCard({ vendor }: { vendor: VendorCatalogRecord }): React.JSX.Element {
  const name = vendor.displayName.replace(' (Synthetic Fixture)', '');
  const approval = fixtureApprovalLabel(vendor.verificationStatus);
  return (
    <View
      accessibilityRole="summary"
      accessibilityLabel={`${name}. Demo fixture. ${vendor.cuisines.join(', ')}. ${vendor.minGuests} to ${vendor.maxGuests} guests, ${vendor.leadTimeHours} hours lead time. ${approval}. ${FIXTURE_DISCLOSURE}`}
      style={styles.card}
    >
      <View style={styles.headRow}>
        <View style={styles.iconTile} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <LineIcon name="utensils" size={24} color={tokens.colors.textPrimary} />
        </View>
        <View style={styles.headText}>
          <Text style={styles.kicker}>Demo fixture</Text>
          <Text style={styles.name}>{name}</Text>
        </View>
      </View>
      <Text style={styles.cuisines}>{vendor.cuisines.join(' · ')}</Text>
      <View style={styles.facts}>
        <Text style={styles.fact}>
          {vendor.minGuests}–{vendor.maxGuests} guests
        </Text>
        <Text style={styles.fact}>{vendor.leadTimeHours} hours lead time</Text>
      </View>
      <Text style={styles.approval}>{approval}</Text>
      <Text style={styles.disclosure}>{FIXTURE_DISCLOSURE}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: tokens.colors.subtle,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    gap: tokens.spacing.sm,
    padding: tokens.spacing.md
  },
  headRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm
  },
  iconTile: {
    alignItems: 'center',
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.md,
    height: 44,
    justifyContent: 'center',
    width: 44
  },
  headText: {
    flex: 1,
    gap: 2
  },
  kicker: {
    color: tokens.colors.textSecondary,
    fontSize: 13,
    lineHeight: 18
  },
  name: {
    color: tokens.colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 23
  },
  cuisines: {
    color: tokens.colors.textPrimary,
    fontSize: 14,
    lineHeight: 20
  },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.spacing.md
  },
  fact: {
    color: tokens.colors.textSecondary,
    fontSize: 14,
    lineHeight: 20
  },
  approval: {
    color: tokens.colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 19
  },
  disclosure: {
    color: tokens.colors.textSecondary,
    fontSize: 12,
    lineHeight: 17
  }
});
