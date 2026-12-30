import type { Currency, Money } from "@/modules/commerce/model";
export const currencies = ["GBP", "EUR", "LKR", "USD"] as const;
export type Account =
  | "receivables"
  | "merchandise"
  | "delivery"
  | "sales-tax"
  | "cost-of-sales"
  | "cost-control"
  | "returned-cost-control"
  | "supplier-payable"
  | "supplier-cost-control"
  | "supplier-adjustment-control"
  | "import-acquisition-control"
  | "recoverable-import-tax"
  | "import-expense-control"
  | "operating-expense"
  | "demo-cash";
export type JournalKind =
  | "sale"
  | "delivery"
  | "return"
  | "cost-sale"
  | "cost-return"
  | "purchase-accrual"
  | "consignment-accrual"
  | "consignment-return"
  | "import-cost"
  | "supplier-payment"
  | "deduction"
  | "deduction-reversal"
  | "expense"
  | "expense-reversal"
  | "customer-receipt"
  | "customer-refund";
export type JournalEntry = {
  id: string;
  key: string;
  at: string;
  kind: JournalKind;
  currency: Currency;
  source: string;
  reversalOf?: string;
  postings: { account: Account; debit: number; credit: number }[];
  supplier?: {
    id: string;
    productId?: string;
    lotId?: string;
    agreementId?: string;
    quantity?: number;
    agreed?: Money;
    delta: number;
  };
  orderId?: string;
  channel?: "retail" | "wholesale";
  productId?: string;
};
export const expenseCategories = [
  "Storage",
  "Marketing",
  "UK fulfilment",
  "Office & administration",
  "Other operating expense",
] as const;
export type FinanceRequest = {
  id: string;
  kind:
    | "settlement"
    | "deduction"
    | "expense"
    | "expense-reversal"
    | "deduction-reversal"
    | "customer-receipt"
    | "customer-refund";
  amount: Money;
  supplierId?: string;
  orderId?: string;
  month?: string;
  category?: (typeof expenseCategories)[number];
  reversalId?: string;
  status: "draft" | "approved" | "recorded" | "cancelled";
  createdAt: string;
  approvedAt?: string;
  recordedAt?: string;
  cancelledAt?: string;
  preparedBy: "finance";
  approvedBy?: "admin";
  recordedBy?: "finance";
};
export type FinanceData = {
  entries: JournalEntry[];
  requests: FinanceRequest[];
  exampleLoaded: boolean;
};
export const emptyFinance = (): FinanceData => ({
  entries: [],
  requests: [],
  exampleLoaded: false,
});
