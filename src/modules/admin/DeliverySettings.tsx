import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDeliverySettings, saveAppSettings } from "@/server/api";
import { deliveryFor, type DeliveryBand } from "@/lib/delivery";

type Row = { name: string; maxWeightG: string; maxLengthCm: string; price: string };
const toRow = (b: DeliveryBand): Row => ({
  name: b.name,
  maxWeightG: String(b.maxWeightG),
  maxLengthCm: String(b.maxLengthCm),
  price: (b.priceMinor / 100).toFixed(2),
});
const pounds = (m: number) => `£${(m / 100).toFixed(2)}`;

/** Owner-only: delivery bands by parcel weight and size, and the trade minimum order. */
export function DeliverySettings() {
  const [rows, setRows] = useState<Row[]>([]);
  const [min, setMin] = useState({ amount: "150.00", delivery: false, vat: false });
  const [note, setNote] = useState<string | null>(null);
  const [test, setTest] = useState({ weight: "1500", length: "40" });
  const load = async () => {
    const s = await getDeliverySettings();
    setRows(s.tariff.map(toRow));
    setMin({
      amount: (s.minimumMinor / 100).toFixed(2),
      delivery: s.includesDelivery,
      vat: s.includesVat,
    });
  };
  useEffect(() => {
    load().catch((e: unknown) => setNote(e instanceof Error ? e.message : "Could not load"));
  }, []);
  const bands: DeliveryBand[] = rows.map((r) => ({
    name: r.name.trim(),
    maxWeightG: Math.round(Number(r.maxWeightG)),
    maxLengthCm: Math.round(Number(r.maxLengthCm)),
    priceMinor: Math.round(Number(r.price) * 100),
  }));
  const preview = deliveryFor(bands, [
    {
      quantity: 1,
      weightG: Number(test.weight) || 0,
      lengthMm: (Number(test.length) || 0) * 10,
      widthMm: 10,
      heightMm: 10,
    },
  ]);
  const save = async () => {
    setNote(null);
    try {
      await saveAppSettings({
        data: {
          "delivery.tariff": JSON.stringify(bands),
          "wholesale.minimumMinor": String(Math.round(Number(min.amount) * 100)),
          "wholesale.minimumIncludesDelivery": String(min.delivery),
          "wholesale.minimumIncludesVat": String(min.vat),
        },
      });
      setNote("Saved. Checkout uses these charges straight away.");
      await load();
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Could not save");
    }
  };
  const cell = (i: number, k: keyof Row, label: string, width: string) => (
    <Input
      aria-label={label}
      className={width}
      inputMode={k === "name" ? "text" : "decimal"}
      value={rows[i]![k]}
      onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: e.target.value } : r)))}
    />
  );
  return (
    <div className="max-w-3xl space-y-4 rounded-lg border bg-card p-5">
      <div>
        <h3 className="text-lg font-medium">Delivery charges and trade minimum</h3>
        <p className="text-sm text-muted-foreground">
          Placeholders until the courier and trade terms are confirmed. The whole order is treated
          as one parcel: its total weight and its longest item decide the band, and the cheapest
          band that fits is charged. Customers see the charge and the full total before they order.
          An order that fits no band, or a piece without a packed weight and size, cannot be ordered
          online.
        </p>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-muted-foreground">
            <th className="py-1">Band name</th>
            <th>Up to weight (g)</th>
            <th>Longest item up to (cm)</th>
            <th>Charge (£)</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((_, i) => (
            <tr key={i}>
              <td className="py-1 pr-2">{cell(i, "name", "Band name", "w-44")}</td>
              <td className="pr-2">{cell(i, "maxWeightG", "Maximum weight in grams", "w-28")}</td>
              <td className="pr-2">
                {cell(i, "maxLengthCm", "Maximum length in centimetres", "w-24")}
              </td>
              <td className="pr-2">{cell(i, "price", "Charge in pounds", "w-24")}</td>
              <td>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setRows(rows.filter((__, j) => j !== i))}
                >
                  Remove band
                </Button>
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className="py-2 text-muted-foreground">
                No delivery bands yet, so online orders cannot be placed.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setRows([...rows, { name: "", maxWeightG: "", maxLengthCm: "", price: "" }])}
      >
        Add band
      </Button>
      <div className="rounded border p-3 text-sm">
        <p className="font-medium">Check a parcel</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <Input
            aria-label="Test weight in grams"
            className="w-28"
            value={test.weight}
            onChange={(e) => setTest({ ...test, weight: e.target.value })}
          />
          g, longest item
          <Input
            aria-label="Test length in centimetres"
            className="w-20"
            value={test.length}
            onChange={(e) => setTest({ ...test, length: e.target.value })}
          />
          cm →{" "}
          <strong>
            {preview.ok ? `${preview.band}: ${pounds(preview.priceMinor)}` : preview.problem}
          </strong>
        </div>
      </div>
      <fieldset className="space-y-2 rounded border p-3 text-sm">
        <legend className="px-1 font-medium">Trade minimum order</legend>
        <label className="flex items-center gap-2">
          Minimum £
          <Input
            aria-label="Trade minimum in pounds"
            className="w-28"
            inputMode="decimal"
            value={min.amount}
            onChange={(e) => setMin({ ...min, amount: e.target.value })}
          />
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={min.delivery}
            onChange={(e) => setMin({ ...min, delivery: e.target.checked })}
          />
          Delivery counts towards the minimum
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={min.vat}
            onChange={(e) => setMin({ ...min, vat: e.target.checked })}
          />
          VAT counts towards the minimum (no effect while not VAT registered)
        </label>
        <p className="text-muted-foreground">
          The server checks the minimum when a trade order is placed, whatever the screen shows.
        </p>
      </fieldset>
      <Button onClick={save}>Save delivery settings</Button>
      {note && (
        <p role="status" className="text-sm">
          {note}
        </p>
      )}
    </div>
  );
}
