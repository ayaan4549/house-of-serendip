import type { RetailState } from "@/modules/commerce/retail";
import type { Lot, PriceVersion, Operations } from "@/modules/admin/operations";
// Split declared-line total into deterministic minor-unit slots; all slots sum exactly to snapshot.
export function slotCost(total: number, quantity: number, ordinal: number) {
  if (
    !Number.isSafeInteger(total) ||
    total < 0 ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    ordinal < 0 ||
    ordinal >= quantity
  )
    throw new Error("Invalid historical cost slot.");
  return Math.floor(total / quantity) + (ordinal < total % quantity ? 1 : 0);
}
export function costSlots(
  s: RetailState,
  ops: Operations,
  lot: Lot,
  price: PriceVersion,
  quantity: number,
  fxBps = 10000,
  already: number[] = [],
) {
  const cost = ops.costs
    .find((c) => c.id === price.costId)
    ?.lines.find((l) => l.lineId === lot.lineId);
  if (!cost || !Number.isSafeInteger(fxBps) || fxBps <= 0)
    throw new Error("Missing historical landed cost.");
  const offset = ops.lots
    .filter((l) => l.lineId === lot.lineId)
    .slice(
      0,
      ops.lots.filter((l) => l.lineId === lot.lineId).findIndex((l) => l.id === lot.id),
    )
    .reduce((n, l) => n + l.received, 0);
  const occupied = new Set(already);
  s.orders.forEach((o) =>
    o.lines
      .filter((l) => l.lotId === lot.id)
      .forEach((l) =>
        l.costSlots.slice(l.returned, l.quantity - l.cancelled).forEach((i) => occupied.add(i)),
      ),
  );
  const slots: number[] = [];
  for (let i = 0; i < lot.received && slots.length < quantity; i++)
    if (!occupied.has(i)) slots.push(i);
  if (slots.length !== quantity)
    throw new Error("Historical cost slots cannot reconcile with available stock.");
  const total = Number((BigInt(cost.totalMinor) * BigInt(fxBps) + 5000n) / 10000n);
  return {
    costSlots: slots,
    costUnits: slots.map((i) => slotCost(total, cost.quantity, offset + i)),
    costId: price.costId,
  };
}
