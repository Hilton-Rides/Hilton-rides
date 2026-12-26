import { percentOf } from "./money";
import type { DiscountCode, DiscountContext, DiscountResult, Kobo } from "./types";

const reject = (code: Extract<DiscountResult, { ok: false }>["code"], message: string): DiscountResult => ({
  ok: false,
  code,
  message,
});

/**
 * Validate a discount code and compute its reduction of the pre-tax subtotal. (14.3, 14.4)
 * The discount is limited by the code's max discount and by the subtotal itself.
 */
export function applyDiscountCode(
  subtotal: Kobo,
  code: DiscountCode,
  ctx: DiscountContext
): DiscountResult {
  if (!code.isActive) return reject("CODE_INACTIVE", "This discount code is not active.");
  if (code.validFrom && ctx.now < code.validFrom)
    return reject("CODE_NOT_YET_VALID", "This discount code is not valid yet.");
  if (code.validTo && ctx.now >= code.validTo)
    return reject("CODE_EXPIRED", "This discount code has expired.");
  if (code.totalLimit != null && code.usedCount >= code.totalLimit)
    return reject("CODE_EXHAUSTED", "This discount code has been fully used.");
  if (code.perCustomerLimit != null && ctx.customerUses >= code.perCustomerLimit)
    return reject("CODE_CUSTOMER_LIMIT", "You have reached the usage limit for this discount code.");
  if (subtotal < code.minSubtotalKobo)
    return reject("CODE_BELOW_MINIMUM", "The subtotal is below the minimum required for this discount code.");

  const services = code.appliesTo.serviceTypes;
  const categories = code.appliesTo.categoryIds;
  if (services && services.length > 0 && !services.includes(ctx.serviceType))
    return reject("CODE_NOT_APPLICABLE", "This discount code does not apply to this service type.");
  if (categories && categories.length > 0 && (ctx.categoryId == null || !categories.includes(ctx.categoryId)))
    return reject("CODE_NOT_APPLICABLE", "This discount code does not apply to this vehicle category.");

  let amount = code.type === "percentage" ? percentOf(subtotal, code.value) : Math.round(code.value);
  if (code.maxDiscountKobo != null) amount = Math.min(amount, code.maxDiscountKobo);
  amount = Math.max(0, Math.min(amount, subtotal));
  return { ok: true, discountKobo: amount };
}
