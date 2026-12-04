import React, { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  acknowledgeVendorAllergyBrief,
  calculateQuoteSnapshot,
  confirmFieldSafetyBriefRead,
  createInitialDemoBookings,
  DEMO_PRINCIPALS,
  DEMO_VENDORS,
  formatInrFromPaise,
  PILOT_SANDBOX_QUOTE_CONFIG,
  projectBookingForPrincipal,
  transitionBookingStatus,
  type BookingRecord,
  type BookingStatus,
  type Principal
} from '@catercube/core';
import { getDestinationsForRole } from './src/navigation';
import { tokens } from './src/tokens';

// Mobile app targets Client, Vendor, Field Crew, and Supervisor roles.
const MOBILE_PRINCIPALS = DEMO_PRINCIPALS.filter((p) => p.role !== 'admin');

export default function App() {
  const [principal, setPrincipal] = useState<Principal | null>(null);
  const [bookings, setBookings] = useState<readonly BookingRecord[]>(() =>
    createInitialDemoBookings()
  );
  const [activeTabId, setActiveTabId] = useState<string>('');
  const [guestCount, setGuestCount] = useState<number>(60);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const destinations = useMemo(
    () => (principal ? getDestinationsForRole(principal.role) : []),
    [principal]
  );

  const currentTabId = activeTabId || destinations[0]?.id || '';

  const scopedBookings = useMemo(() => {
    if (!principal) return [];
    return bookings
      .map((b) => projectBookingForPrincipal(principal, b))
      .filter((b): b is NonNullable<typeof b> => b !== null);
  }, [bookings, principal]);

  const verifiedVendors = useMemo(
    () => DEMO_VENDORS.filter((v) => v.verificationStatus === 'VERIFIED_PILOT_PARTNER'),
    []
  );

  const sampleQuote = useMemo(
    () =>
      calculateQuoteSnapshot(
        { menuSubtotalPaise: guestCount * 95000, guestCount },
        PILOT_SANDBOX_QUOTE_CONFIG
      ),
    [guestCount]
  );

  function selectPrincipal(next: Principal) {
    setPrincipal(next);
    const tabs = getDestinationsForRole(next.role);
    setActiveTabId(tabs[0]?.id ?? '');
    setBannerMessage(null);
    setErrorMessage(null);
  }

  function applyMutation(bookingId: string, fn: (b: BookingRecord) => { ok: boolean; error?: string; booking?: BookingRecord }, successMsg: string) {
    setErrorMessage(null);
    setBannerMessage(null);
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) {
      setErrorMessage(`Booking ${bookingId} not found.`);
      return;
    }
    const res = fn(target);
    if (!res.ok || !res.booking) {
      setErrorMessage(res.error ?? 'Action blocked by safety/authorization policy.');
      return;
    }
    setBookings((prev) => prev.map((item) => (item.id === bookingId ? res.booking! : item)));
    setBannerMessage(successMsg);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />

      {/* Brand Header */}
      <View style={styles.header}>
        <View style={styles.headerBrandRow}>
          <Image
            source={require('./assets/brand/catercube-icon.png')}
            accessibilityLabel="CaterCube icon"
            style={styles.brandIcon}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>CaterCube</Text>
            <Text style={styles.headerSubtitle}>
              Controlled Event Catering · Sandbox Pilot (India)
            </Text>
          </View>
        </View>
        {principal ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Switch role session"
            onPress={() => setPrincipal(null)}
            style={styles.switchBtn}
          >
            <Text style={styles.switchBtnText}>Switch Role</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {errorMessage ? (
          <View accessibilityRole="alert" style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{errorMessage}</Text>
          </View>
        ) : null}

        {bannerMessage ? (
          <View accessibilityLiveRegion="polite" style={styles.okBanner}>
            <Text style={styles.okBannerText}>{bannerMessage}</Text>
          </View>
        ) : null}

        {!principal ? (
          /* Role Entry Gate */
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Select Mobile Role Session (Sandbox)</Text>
            <Text style={styles.bodySecondary}>
              One cross-platform Android/iOS codebase with strictly isolated journeys for Hosts,
              Partner Caterers, Field Crew, and Supervisors. Live payments, call recording, and
              continuous GPS are disabled in this pilot build.
            </Text>

            <View style={{ marginTop: tokens.spacing.md, gap: tokens.spacing.sm }}>
              {MOBILE_PRINCIPALS.map((p) => (
                <Pressable
                  key={p.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Enter mobile app as ${p.name}, role ${p.role}`}
                  onPress={() => selectPrincipal(p)}
                  style={styles.roleButton}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.roleName}>{p.name}</Text>
                    <Text style={styles.bodySecondary}>Role: {p.role}</Text>
                  </View>
                  <View style={styles.pillDark}>
                    <Text style={styles.pillDarkText}>Open</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          <>
            {/* Active Principal Summary */}
            <View style={styles.subtleBar}>
              <Text style={styles.subtleBarText}>
                Active as {principal.name} ({principal.role})
              </Text>
            </View>

            {/* Client: Discover Verified Caterers & Quote Preview */}
            {principal.role === 'client' && currentTabId === 'discover' ? (
              <View style={{ gap: tokens.spacing.md }}>
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Verified Pilot Caterers</Text>
                  <Text style={styles.bodySecondary}>
                    Only caterers with recorded verification evidence appear here. Unverified draft
                    kitchens are hidden.
                  </Text>
                  {verifiedVendors.map((v) => (
                    <View key={v.id} style={styles.nestedCard}>
                      <Text style={styles.cardHeading}>{v.displayName}</Text>
                      <Text style={styles.bodySecondary}>
                        {v.cuisines.join(' · ')} · {v.minGuests}–{v.maxGuests} guests
                      </Text>
                      <View style={[styles.pillSafe, { alignSelf: 'flex-start', marginTop: 6 }]}>
                        <Text style={styles.pillSafeText}>{v.verificationStatus}</Text>
                      </View>
                    </View>
                  ))}
                </View>

                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Transparent Hybrid Quote Estimator</Text>
                  <View style={styles.guestStepperRow}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Decrease guest count by 10"
                      onPress={() => setGuestCount((g) => Math.max(30, g - 10))}
                      style={styles.secondaryBtn}
                    >
                      <Text style={styles.secondaryBtnText}>− 10 Guests</Text>
                    </Pressable>
                    <Text style={styles.cardHeading}>{guestCount} Guests</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Increase guest count by 10"
                      onPress={() => setGuestCount((g) => Math.min(250, g + 10))}
                      style={styles.secondaryBtn}
                    >
                      <Text style={styles.secondaryBtnText}>+ 10 Guests</Text>
                    </Pressable>
                  </View>

                  <View style={{ gap: 6, marginTop: tokens.spacing.sm }}>
                    <Text style={styles.bodyPrimary}>
                      Menu Subtotal: {formatInrFromPaise(sampleQuote.menuSubtotalPaise)}
                    </Text>
                    <Text style={styles.bodyPrimary}>
                      CaterCube Pickup &amp; Logistics:{' '}
                      {formatInrFromPaise(sampleQuote.logisticsPaise)}
                    </Text>
                    <Text style={styles.bodyPrimary}>
                      CaterCube Serving Team: {formatInrFromPaise(sampleQuote.servingTeamPaise)}
                    </Text>
                    <Text style={styles.bodyPrimary}>
                      Plates &amp; Chafing Equipment:{' '}
                      {formatInrFromPaise(sampleQuote.equipmentPaise)}
                    </Text>
                    <Text style={styles.bodyPrimary}>
                      Configurable Tax Estimate: {formatInrFromPaise(sampleQuote.taxPaise)}
                    </Text>
                    <Text style={[styles.cardHeading, { marginTop: 4 }]}>
                      Total Estimate: {formatInrFromPaise(sampleQuote.clientTotalPaise)}
                    </Text>
                    <Text style={styles.caption}>{sampleQuote.isConfiguredRateNotice}</Text>
                  </View>
                </View>
              </View>
            ) : null}

            {/* Bookings / Orders / Jobs View (Scoped by Principal) */}
            {(currentTabId === 'bookings' ||
              currentTabId === 'incoming' ||
              currentTabId === 'jobs') && (
              <View style={{ gap: tokens.spacing.md }}>
                {scopedBookings.length === 0 ? (
                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>No Assigned Events</Text>
                    <Text style={styles.bodySecondary}>
                      Least-privilege authorization hides bookings not owned by or assigned to you.
                    </Text>
                  </View>
                ) : (
                  scopedBookings.map((b) => (
                    <View key={b.id} style={styles.card}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.sectionTitle}>
                          {b.id} · {b.guestCount} Guests
                        </Text>
                        <View style={styles.pillDark}>
                          <Text style={styles.pillDarkText}>{b.status}</Text>
                        </View>
                      </View>

                      <Text style={styles.bodySecondary}>{b.venueSummary}</Text>

                      <View style={styles.nestedCard}>
                        <Text style={styles.cardHeading}>Allergy &amp; Dietary Safety Brief</Text>
                        <Text style={styles.bodyPrimary}>
                          Allergens: {b.safetyBrief.allergens.join(', ') || 'None'}
                        </Text>
                        <Text style={styles.bodySecondary}>{b.safetyBrief.freeTextNotes}</Text>
                        <Text style={styles.caption}>
                          Vendor Ack: {b.safetyBrief.vendorAcknowledgedAt ? 'Confirmed' : 'Pending'}{' '}
                          · Field Read:{' '}
                          {b.safetyBrief.fieldTeamReadConfirmedAt ? 'Confirmed' : 'Pending'}
                        </Text>
                      </View>

                      {/* Vendor Mobile Controls */}
                      {principal.role === 'vendor' && b.status === 'REQUESTED' ? (
                        <View style={styles.actionStack}>
                          {!b.safetyBrief.vendorAcknowledgedAt ? (
                            <Pressable
                              accessibilityRole="button"
                              onPress={() =>
                                applyMutation(
                                  b.id,
                                  (rec) =>
                                    acknowledgeVendorAllergyBrief(
                                      rec,
                                      principal,
                                      new Date().toISOString(),
                                      'Vendor acknowledged allergen brief on mobile.'
                                    ),
                                  'Allergy brief acknowledged.'
                                )
                              }
                              style={styles.primaryBtn}
                            >
                              <Text style={styles.primaryBtnText}>
                                1. Acknowledge Allergy Brief
                              </Text>
                            </Pressable>
                          ) : null}
                          <Pressable
                            accessibilityRole="button"
                            onPress={() =>
                              applyMutation(
                                b.id,
                                (rec) =>
                                  transitionBookingStatus(
                                    rec,
                                    'VENDOR_ACCEPTED' satisfies BookingStatus,
                                    principal,
                                    new Date().toISOString(),
                                    'Accepted via vendor mobile flow.'
                                  ),
                                'Order marked VENDOR_ACCEPTED.'
                              )
                            }
                            style={styles.primaryBtn}
                          >
                            <Text style={styles.primaryBtnText}>Accept Catering Order</Text>
                          </Pressable>
                        </View>
                      ) : null}

                      {/* Field Crew / Supervisor Mobile Controls */}
                      {(principal.role === 'field_worker' || principal.role === 'supervisor') && (
                        <View style={styles.actionStack}>
                          {b.status === 'OPERATIONS_ASSIGNED' ? (
                            <Pressable
                              accessibilityRole="button"
                              onPress={() =>
                                applyMutation(
                                  b.id,
                                  (rec) =>
                                    transitionBookingStatus(
                                      rec,
                                      'PICKUP_COMPLETED',
                                      principal,
                                      new Date().toISOString(),
                                      'Picked up sealed food & plates.'
                                    ),
                                  'Recorded PICKUP_COMPLETED.'
                                )
                              }
                              style={styles.primaryBtn}
                            >
                              <Text style={styles.primaryBtnText}>
                                Record Pickup &amp; Utensil Load
                              </Text>
                            </Pressable>
                          ) : null}

                          {b.status === 'PICKUP_COMPLETED' ? (
                            <Pressable
                              accessibilityRole="button"
                              onPress={() =>
                                applyMutation(
                                  b.id,
                                  (rec) =>
                                    transitionBookingStatus(
                                      rec,
                                      'ARRIVED_AT_VENUE',
                                      principal,
                                      new Date().toISOString(),
                                      'Arrived at event venue.'
                                    ),
                                  'Recorded ARRIVED_AT_VENUE.'
                                )
                              }
                              style={styles.primaryBtn}
                            >
                              <Text style={styles.primaryBtnText}>Record Venue Arrival</Text>
                            </Pressable>
                          ) : null}

                          {(b.status === 'OPERATIONS_ASSIGNED' ||
                            b.status === 'PICKUP_COMPLETED' ||
                            b.status === 'ARRIVED_AT_VENUE') &&
                          !b.safetyBrief.fieldTeamReadConfirmedAt ? (
                            <Pressable
                              accessibilityRole="button"
                              onPress={() =>
                                applyMutation(
                                  b.id,
                                  (rec) =>
                                    confirmFieldSafetyBriefRead(
                                      rec,
                                      principal,
                                      new Date().toISOString(),
                                      'Crew confirmed allergen separation brief on mobile.'
                                    ),
                                  'Field safety brief read-confirmed.'
                                )
                              }
                              style={styles.secondaryBtn}
                            >
                              <Text style={styles.secondaryBtnText}>
                                Confirm Safety Brief Read
                              </Text>
                            </Pressable>
                          ) : null}

                          {b.status === 'ARRIVED_AT_VENUE' ? (
                            <Pressable
                              accessibilityRole="button"
                              onPress={() =>
                                applyMutation(
                                  b.id,
                                  (rec) =>
                                    transitionBookingStatus(
                                      rec,
                                      'SERVING_STARTED',
                                      principal,
                                      new Date().toISOString(),
                                      'Serving started after safety check.'
                                    ),
                                  'Recorded SERVING_STARTED.'
                                )
                              }
                              style={styles.primaryBtn}
                            >
                              <Text style={styles.primaryBtnText}>Start Guest Serving</Text>
                            </Pressable>
                          ) : null}

                          {b.status === 'SERVING_STARTED' ? (
                            <Pressable
                              accessibilityRole="button"
                              onPress={() =>
                                applyMutation(
                                  b.id,
                                  (rec) =>
                                    transitionBookingStatus(
                                      rec,
                                      'EQUIPMENT_RETURNED',
                                      principal,
                                      new Date().toISOString(),
                                      'All plates, chafing dishes, and utensils returned.',
                                      {
                                        platesReturned: rec.equipment.platesSent,
                                        chafingDishesReturned: rec.equipment.chafingDishesSent,
                                        servingUtensilsReturned: rec.equipment.servingUtensilsSent
                                      }
                                    ),
                                  'Recorded EQUIPMENT_RETURNED.'
                                )
                              }
                              style={styles.primaryBtn}
                            >
                              <Text style={styles.primaryBtnText}>
                                Log Full Equipment Return ({b.equipment.platesSent} plates)
                              </Text>
                            </Pressable>
                          ) : null}

                          {b.status === 'EQUIPMENT_RETURNED' && principal.role === 'supervisor' ? (
                            <Pressable
                              accessibilityRole="button"
                              onPress={() =>
                                applyMutation(
                                  b.id,
                                  (rec) =>
                                    transitionBookingStatus(
                                      rec,
                                      'CLOSED',
                                      principal,
                                      new Date().toISOString(),
                                      'Supervisor signed off event closeout.'
                                    ),
                                  'Supervisor closed event (CLOSED).'
                                )
                              }
                              style={styles.primaryBtn}
                            >
                              <Text style={styles.primaryBtnText}>Supervisor Closeout Sign-Off</Text>
                            </Pressable>
                          ) : null}
                        </View>
                      )}
                    </View>
                  ))
                )}
              </View>
            )}

            {/* Secondary Role Tabs (Catalog / Payouts / Equipment / Support) */}
            {(currentTabId === 'support' ||
              currentTabId === 'catalog' ||
              currentTabId === 'settlement' ||
              currentTabId === 'equipment' ||
              currentTabId === 'escalation') && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  {destinations.find((d) => d.id === currentTabId)?.label}
                </Text>
                <Text style={styles.bodyPrimary}>
                  {destinations.find((d) => d.id === currentTabId)?.description}
                </Text>
                <View style={styles.nestedCard}>
                  <Text style={styles.cardHeading}>Pilot Privacy &amp; Integration Status</Text>
                  <Text style={styles.bodySecondary}>
                    • Masked calling, SMS/WhatsApp OTP, and live payment capture are disabled until
                    India provider contracts (`D-007`) and commercial terms (`D-006`) are approved.
                  </Text>
                  <Text style={styles.bodySecondary}>
                    • Stage checklists and equipment counts are active; call recording, event video,
                    and continuous client-visible GPS remain off (`R-003`).
                  </Text>
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Bottom Role-Separated Navigation Bar (3 tabs max) */}
      {principal ? (
        <View accessibilityRole="tablist" style={styles.tabBar}>
          {destinations.map((tab) => {
            const active = tab.id === currentTabId;
            return (
              <Pressable
                key={tab.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setActiveTabId(tab.id)}
                style={[styles.tabItem, active ? styles.tabItemActive : null]}
              >
                <Text style={[styles.tabLabel, active ? styles.tabLabelActive : null]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: tokens.colors.canvas
  },
  header: {
    backgroundColor: tokens.colors.brand,
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10
  },
  headerBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1
  },
  brandIcon: {
    width: 36,
    height: 36,
    borderRadius: 8
  },
  headerTitle: {
    color: tokens.colors.textOnBrand,
    fontSize: 17,
    fontWeight: '700'
  },
  headerSubtitle: {
    color: tokens.colors.textOnBrand,
    opacity: 0.8,
    fontSize: 12
  },
  switchBtn: {
    minHeight: tokens.touchTargetMin,
    paddingHorizontal: 12,
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    borderColor: tokens.colors.textOnBrand,
    justifyContent: 'center'
  },
  switchBtnText: {
    color: tokens.colors.textOnBrand,
    fontSize: 12,
    fontWeight: '600'
  },
  scrollContent: {
    padding: tokens.spacing.md,
    gap: tokens.spacing.md
  },
  subtleBar: {
    backgroundColor: tokens.colors.subtle,
    padding: 10,
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    borderColor: tokens.colors.border
  },
  subtleBarText: {
    color: tokens.colors.textPrimary,
    fontSize: 13,
    fontWeight: '600'
  },
  card: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    padding: tokens.spacing.md,
    gap: 8
  },
  nestedCard: {
    backgroundColor: tokens.colors.subtle,
    borderRadius: tokens.radius.md,
    padding: 12,
    marginTop: 6,
    gap: 4
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: tokens.colors.textPrimary
  },
  cardHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: tokens.colors.textPrimary
  },
  bodyPrimary: {
    fontSize: 14,
    color: tokens.colors.textPrimary,
    lineHeight: 20
  },
  bodySecondary: {
    fontSize: 13,
    color: tokens.colors.textSecondary,
    lineHeight: 19
  },
  caption: {
    fontSize: 12,
    color: tokens.colors.textSecondary,
    marginTop: 4
  },
  roleButton: {
    minHeight: 56,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    backgroundColor: tokens.colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10
  },
  roleName: {
    fontSize: 15,
    fontWeight: '700',
    color: tokens.colors.textPrimary
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8
  },
  guestStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 6
  },
  actionStack: {
    marginTop: 8,
    gap: 8
  },
  primaryBtn: {
    minHeight: tokens.touchTargetMin,
    backgroundColor: tokens.colors.brand,
    borderRadius: tokens.radius.md,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center'
  },
  primaryBtnText: {
    color: tokens.colors.textOnBrand,
    fontWeight: '700',
    fontSize: 14
  },
  secondaryBtn: {
    minHeight: tokens.touchTargetMin,
    backgroundColor: tokens.colors.surface,
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radius.md,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center'
  },
  secondaryBtnText: {
    color: tokens.colors.textPrimary,
    fontWeight: '600',
    fontSize: 13
  },
  pillDark: {
    backgroundColor: tokens.colors.brand,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: tokens.radius.pill
  },
  pillDarkText: {
    color: tokens.colors.textOnBrand,
    fontSize: 11,
    fontWeight: '700'
  },
  pillSafe: {
    backgroundColor: tokens.colors.safeBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: tokens.radius.pill
  },
  pillSafeText: {
    color: tokens.colors.safe,
    fontSize: 11,
    fontWeight: '700'
  },
  errorBanner: {
    backgroundColor: tokens.colors.dangerBg,
    borderWidth: 1,
    borderColor: tokens.colors.danger,
    padding: 12,
    borderRadius: tokens.radius.md
  },
  errorBannerText: {
    color: tokens.colors.danger,
    fontWeight: '600',
    fontSize: 13
  },
  okBanner: {
    backgroundColor: tokens.colors.safeBg,
    borderWidth: 1,
    borderColor: tokens.colors.safe,
    padding: 12,
    borderRadius: tokens.radius.md
  },
  okBannerText: {
    color: tokens.colors.safe,
    fontWeight: '600',
    fontSize: 13
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: tokens.colors.border,
    backgroundColor: tokens.colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 6
  },
  tabItem: {
    flex: 1,
    minHeight: tokens.touchTargetMin,
    borderRadius: tokens.radius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6
  },
  tabItemActive: {
    backgroundColor: tokens.colors.brand
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: tokens.colors.textPrimary
  },
  tabLabelActive: {
    color: tokens.colors.textOnBrand
  }
});
