import type { QuoteConfig, QuoteInput, QuoteSnapshot } from './types.js';

/**
 * Computes a transparent hybrid quote snapshot in integer paise.
 * Rates are passed via QuoteConfig (never hardcoded as approved policy).
 */
export function calculateQuoteSnapshot(
  input: QuoteInput,
  config: QuoteConfig
): QuoteSnapshot {
  if (input.menuSubtotalPaise < 0 || input.guestCount <= 0) {
    throw new Error('Invalid quote input: menuSubtotalPaise >= 0 and guestCount > 0 required.');
  }

  const logisticsPaise = config.logisticsBasePaise;
  const servingTeamPaise = config.perGuestServicePaise * input.guestCount;
  const equipmentPaise = config.equipmentRentalPaise;

  const subtotalBeforeTaxPaise =
    input.menuSubtotalPaise + logisticsPaise + servingTeamPaise + equipmentPaise;

  const taxPaise = Math.round((subtotalBeforeTaxPaise * config.taxRateBps) / 10000);
  const clientTotalPaise = subtotalBeforeTaxPaise + taxPaise;

  const depositDuePaise = Math.round((clientTotalPaise * config.depositRateBps) / 10000);
  const balanceDuePaise = clientTotalPaise - depositDuePaise;

  const internalVendorCommissionPaise = Math.round(
    (input.menuSubtotalPaise * config.internalVendorCommissionBps) / 10000
  );
  const internalVendorNetPayoutPaise = input.menuSubtotalPaise - internalVendorCommissionPaise;

  return {
    currency: 'INR',
    menuSubtotalPaise: input.menuSubtotalPaise,
    logisticsPaise,
    servingTeamPaise,
    equipmentPaise,
    subtotalBeforeTaxPaise,
    taxPaise,
    clientTotalPaise,
    depositDuePaise,
    balanceDuePaise,
    internalVendorCommissionPaise,
    internalVendorNetPayoutPaise,
    isConfiguredRateNotice:
      'Rates are configurable sandbox/pilot values; final commercial & GST terms require owner/advisor sign-off.'
  };
}
