import { CHAUFFEUR_SERVICE_TYPES } from "@/lib/booking/types";
import { computeDuration } from "@/lib/booking/validation";
import { applyPeriodAdjustments, buildBillableUnits } from "./adjustments";
import { applyDiscountCode } from "./discount";
import { percentOf } from "./money";
import { computeBase, ruleTargets } from "./rates";
import {
  PRICING_UNAVAILABLE_MESSAGE,
  type LineItem,
  type PricingRule,
  type QuoteInput,
  type QuoteResult,
  type QuoteSettings,
  type RuleRef,
} from "./types";

const isKobo = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;

const fail = (code: Extract<QuoteResult, { ok: false }>["error"]["code"], message: string): QuoteResult => ({
  ok: false,
  error: { code, message },
});

/**
 * Pure, deterministic quote: base + items - discount - loyalty + tax (12.13), integer kobo,
 * never negative (12.14). Security deposit is shown separately and excluded from the total (12.11).
 * `input.now` is passed in so the function does no clock reads.
 */
export function computeQuote(
  input: QuoteInput,
  rules: PricingRule[],
  settings: QuoteSettings
): QuoteResult {
  const { pickupAt, returnAt } = input;
  if (
    !(pickupAt instanceof Date) ||
    !(returnAt instanceof Date) ||
    Number.isNaN(pickupAt.getTime()) ||
    Number.isNaN(returnAt.getTime()) ||
    returnAt.getTime() <= pickupAt.getTime()
  ) {
    return fail("INVALID_WINDOW", "The return time must be after the pickup time.");
  }
  const extras = input.extras ?? [];
  if (
    extras.some((e) => !isKobo(e.unitPriceKobo) || !Number.isInteger(e.quantity) || e.quantity < 0) ||
    (input.chauffeurFeeKobo != null && !isKobo(input.chauffeurFeeKobo)) ||
    (input.loyaltyRedeemKobo != null && !isKobo(input.loyaltyRedeemKobo)) ||
    (input.loyaltyBalanceKobo != null && !isKobo(input.loyaltyBalanceKobo))
  ) {
    return fail("INVALID_INPUT", "Invalid extras, fee or loyalty amount.");
  }

  const { hours, billableDays } = computeDuration({ pickupAt, returnAt }, settings.graceMinutes);
  const target = {
    vehicleId: input.vehicleId,
    categoryId: input.categoryId,
    serviceType: input.serviceType,
  };

  const base = computeBase(rules, target, billableDays, hours);
  if (!base) return fail("PRICING_UNAVAILABLE", PRICING_UNAVAILABLE_MESSAGE);

  const ruleRefs: RuleRef[] = [{ id: base.rule.id, version: base.rule.version }];
  const items: LineItem[] = [];

  const units = buildBillableUnits(pickupAt, billableDays, base.amountKobo);
  const periodRules = rules.filter((r) => r.segment !== "base" && ruleTargets(r, target));
  for (const item of applyPeriodAdjustments(units, periodRules)) {
    items.push(item);
    if (item.ruleId) ruleRefs.push({ id: item.ruleId, version: item.ruleVersion ?? 1 });
  }

  if (CHAUFFEUR_SERVICE_TYPES.has(input.serviceType) && (input.chauffeurFeeKobo ?? 0) > 0) {
    items.push({ kind: "chauffeur", label: "Chauffeur fee", amountKobo: input.chauffeurFeeKobo as number });
  }

  for (const e of extras) {
    if (e.quantity === 0 || e.unitPriceKobo === 0) continue;
    const mult = e.quantity * (e.perDay ? billableDays : 1);
    items.push({
      kind: "extra",
      label: e.name,
      amountKobo: e.unitPriceKobo * mult,
      quantity: e.quantity,
    });
  }

  const subtotalKobo = base.amountKobo + items.reduce((s, i) => s + i.amountKobo, 0);

  let discountKobo = 0;
  let discountCodeId: string | null = null;
  if (input.discountCode) {
    const res = applyDiscountCode(subtotalKobo, input.discountCode, {
      now: input.now,
      serviceType: input.serviceType,
      categoryId: input.categoryId,
      customerUses: input.customerCodeUses ?? 0,
    });
    if (!res.ok) return fail(res.code, res.message);
    discountKobo = res.discountKobo;
    discountCodeId = input.discountCode.id;
  }

  const loyaltyDiscountKobo = Math.min(
    input.loyaltyRedeemKobo ?? 0,
    input.loyaltyBalanceKobo ?? 0,
    subtotalKobo - discountKobo
  );

  const taxableKobo = subtotalKobo - discountKobo - loyaltyDiscountKobo;
  const taxKobo = percentOf(taxableKobo, settings.taxRatePercent);
  const totalKobo = taxableKobo + taxKobo;
  const securityDepositKobo = settings.defaultSecurityDeposit;

  const amountDueNowKobo =
    settings.paymentPlan === "deposit"
      ? Math.min(totalKobo, percentOf(totalKobo, settings.depositPercentage))
      : totalKobo;

  items.push({ kind: "tax", label: `Tax (${settings.taxRatePercent}%)`, amountKobo: taxKobo });
  items.push({ kind: "security_deposit", label: "Security deposit (refundable)", amountKobo: securityDepositKobo });

  return {
    ok: true,
    quote: {
      currency: "NGN",
      billableDays,
      baseUnit: base.unit,
      baseKobo: base.amountKobo,
      lineItems: items,
      subtotalKobo,
      discountKobo,
      discountCodeId,
      loyaltyDiscountKobo,
      taxableKobo,
      taxKobo,
      totalKobo,
      securityDepositKobo,
      amountDueNowKobo,
      ruleRefs,
    },
  };
}
