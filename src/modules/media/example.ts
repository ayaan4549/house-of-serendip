import { applyCommand } from "@/modules/admin/model";
import { prepareDemoStock, type RetailState } from "@/modules/commerce/retail";
import { sampleMedia, submitWithMedia } from "./media";

export function loadMediaReviewExample(s: RetailState, at: string) {
  const name = "Demo media review — woven textile";
  if (s.workspace.submissions.some((p) => p.name === name))
    throw new Error("Demonstration example already loaded.");
  const supplier = s.workspace.suppliers.find(
    (p) => p.id === "SUP-0001" && p.status === "approved",
  );
  if (!supplier) throw new Error("Reset the demonstration or approve the sample textile supplier.");
  const photo = sampleMedia("handloom");
  const n = submitWithMedia(
    s,
    "supplier",
    supplier.id,
    {
      name,
      craft: "handloom",
      quantity: 4,
      minimum: { currency: "GBP", minor: 1000 },
      details: {
        description: "Synthetic example for image approval and storefront publication.",
        materials: "Cotton",
        colours: "Demo cream",
        dimensions: "30 × 40 cm (illustrative)",
        variation: "Handmade variations are illustrative.",
        origin: "Demo district, Sri Lanka",
        story: "Demonstration story, not a verified biography.",
        edition: "standard",
        photo: true,
        video: false,
      },
    },
    [photo, { ...photo, purpose: "detail", label: "Illustrative detail example" }],
    true,
    at,
  );
  const id = n.workspace.submissions.at(-1)!.id;
  let workspace = applyCommand(
    n.workspace,
    "admin",
    { type: "review", id, decision: "approved" },
    at,
  );
  workspace = applyCommand(
    workspace,
    "admin",
    { type: "supplierPrice", id, amount: { currency: "GBP", minor: 1000 } },
    at,
  );
  workspace = prepareDemoStock(workspace, id, 4, 2500, false, at);
  return { ...n, workspace };
}
