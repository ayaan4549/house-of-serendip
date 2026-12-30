// Every figure in this file is invented for illustration. Nothing here is a real sale, payment or shipment.
export const DEMO_STOCK = [
  { product: "Batik Sarong", received: 24, listed: 24, remaining: 15 },
  { product: "Batik Kaftan Dress", received: 12, listed: 12, remaining: 3 },
  { product: "Elephant Parade Batik Wall Hanging", received: 4, listed: 4, remaining: 3 },
  { product: "Moonstone Sandakada Pahana Batik Wall Art", received: 6, listed: 5, remaining: 4 },
];

export const LOW_STOCK_AT = 3;

export const DEMO_SALES = [
  { date: "2027-03-04", product: "Batik Sarong", pricePence: 2900, owedPence: 1900 },
  { date: "2027-03-09", product: "Batik Kaftan Dress", pricePence: 3500, owedPence: 2300 },
  { date: "2027-03-15", product: "Batik Sarong", pricePence: 2900, owedPence: 1900 },
  { date: "2027-03-21", product: "Elephant Parade Batik Wall Hanging", pricePence: 14500, owedPence: 9500 },
  { date: "2027-04-02", product: "Batik Kaftan Dress", pricePence: 3500, owedPence: 2300 },
  { date: "2027-04-06", product: "Moonstone Sandakada Pahana Batik Wall Art", pricePence: 6000, owedPence: 3900 },
];

export const DEMO_STATEMENTS = [
  { month: "February", sales: 5, owedPence: 10900, status: "Paid" as const },
  { month: "March", sales: 4, owedPence: 15600, status: "Scheduled" as const },
  { month: "April", sales: 2, owedPence: 6200, status: "In progress" as const },
];

export const DEMO_SHIPMENTS = [
  {
    ref: "DEMO-SHIP-002",
    contents: "12 sarongs, 6 kaftan dresses",
    steps: ["Collected by shipping agent", "In transit to Glasgow", "Received in Glasgow", "Listed"],
    current: 1,
    receiptPhotos: 0,
  },
  {
    ref: "DEMO-SHIP-001",
    contents: "12 sarongs, 6 kaftan dresses, 4 wall hangings, 6 wall art pieces",
    steps: ["Collected by shipping agent", "In transit to Glasgow", "Received in Glasgow", "Listed"],
    current: 3,
    receiptPhotos: 3,
  },
];

export const DEMO_NOTIFICATIONS = [
  { kind: "sale" as const, text: "New sale: Moonstone Sandakada Pahana Batik Wall Art", when: "2 days ago" },
  { kind: "low-stock" as const, text: "Low stock: Batik Kaftan Dress — 3 remaining. Consider a top-up.", when: "4 days ago" },
  { kind: "payout" as const, text: "Payout scheduled: March statement", when: "1 week ago" },
  { kind: "sale" as const, text: "New sale: Batik Kaftan Dress", when: "1 week ago" },
];
