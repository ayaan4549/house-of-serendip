import { COLLECTIONS } from "@/modules/catalogue/collections";
import { emptyOperations } from "./operations";
import type { Workspace } from "./model";
export function demoWorkspace(): Workspace {
  return {
    suppliers: [
      {
        id: "SUP-0001",
        name: "Sample supplier A",
        brand: "Demo Textile Studio",
        email: "supplier-a@example.invalid",
        phone: "DEMO-001",
        district: "Demo district A",
        locale: "si",
        status: "approved",
      },
      {
        id: "SUP-0002",
        name: "Sample supplier B",
        brand: "Demo Clay Studio",
        email: "supplier-b@example.invalid",
        phone: "DEMO-002",
        district: "Demo district B",
        locale: "ta",
        status: "pending",
      },
    ],
    agreements: [
      {
        id: "AGR-0001",
        supplierId: "SUP-0001",
        version: 1,
        terms: "consignment",
        status: "approved",
        effectiveDate: "2026-01-01",
      },
    ],
    submissions: [
      {
        id: "PRD-0001",
        supplierId: "SUP-0001",
        name: "Sample textile proposal",
        collection: "batik",
        quantity: 12,
        minimum: { currency: "LKR", minor: 180000 },
        status: "review",
        consent: true,
      },
      {
        id: "PRD-0002",
        supplierId: "SUP-0002",
        name: "Sample clay proposal",
        collection: "pottery",
        quantity: 6,
        minimum: { currency: "LKR", minor: 120000 },
        status: "review",
        consent: false,
      },
    ],
    collections: COLLECTIONS.map((c) => ({
      id: c.id,
      title: c.translations.en.title,
      description: c.translations.en.description,
      order: c.order,
      status: c.status,
      translations: { en: c.translations.en.title },
    })),
    content: [
      {
        id: "CNT-0001",
        title: "Founder story",
        type: "page",
        status: "draft",
        note: "Review factual wording before release.",
      },
      {
        id: "CNT-0002",
        title: "Recovered collection photography",
        type: "media",
        status: "review",
        note: "Illustrative assets; verify rights and provenance before publication.",
      },
    ],
    audit: [],
    operations: emptyOperations(),
  };
}
