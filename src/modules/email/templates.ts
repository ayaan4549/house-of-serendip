// Default transactional email templates. The owner can override subject and body in Super Admin.
// Placeholders are written {{name}}; values are inserted as plain text (escaped in the HTML version).
export type EmailCategory = "orders" | "artisan" | "accounts" | "security" | "admin";
export type TemplateDef = {
  label: string;
  category: EmailCategory;
  subject: string;
  body: string;
  placeholders: string[];
};

const SIGN_OFF =
  "\n\nWith thanks,\nHouse of Serendip\nGlasgow, Scotland\nhttps://houseofserendip.com";

export const EMAIL_TEMPLATES = {
  "account.verify": {
    label: "Confirm email address (customers and suppliers)",
    category: "accounts",
    subject: "Please confirm your email address",
    body:
      "Hello {{name}},\n\nThank you for creating a House of Serendip account. Please confirm your email address by opening this link within 48 hours:\n\n{{link}}\n\nIf you did not create an account, you can ignore this email." +
      SIGN_OFF,
    placeholders: ["name", "link"],
  },
  "account.passwordReset": {
    label: "Password reset link",
    category: "security",
    subject: "Reset your House of Serendip password",
    body:
      "Hello,\n\nWe received a request to reset the password for your House of Serendip account. Open this link within one hour to choose a new password:\n\n{{link}}\n\nIf you did not ask for this, ignore this email: your password stays the same." +
      SIGN_OFF,
    placeholders: ["link"],
  },
  "account.staffInvite": {
    label: "Team invitation (staff and Sri Lanka operations)",
    category: "security",
    subject: "You have been invited to House of Serendip",
    body:
      "Hello,\n\nYou have been invited to join House of Serendip as: {{role}}.\n\nOpen this link within 72 hours to choose your password and set up your authenticator app:\n\n{{link}}\n\nIf you were not expecting this, you can ignore this email." +
      SIGN_OFF,
    placeholders: ["role", "link"],
  },
  "account.passwordChanged": {
    label: "Password changed notice",
    category: "security",
    subject: "Your House of Serendip password was changed",
    body:
      "Hello,\n\nThe password for your House of Serendip account was changed on {{when}}. You have been signed out everywhere.\n\nIf this was not you, contact us immediately at info@houseofserendip.com." +
      SIGN_OFF,
    placeholders: ["when"],
  },
  "trade.decision": {
    label: "Trade account decision",
    category: "accounts",
    subject: "Your House of Serendip trade account: {{decision}}",
    body:
      "Hello,\n\nYour trade account application for {{business}} has been {{decision}}.\n\n{{note}}" +
      SIGN_OFF,
    placeholders: ["business", "decision", "note"],
  },
  "order.confirmation": {
    label: "Order confirmation",
    category: "orders",
    subject: "We have received your order {{orderRef}}",
    body:
      "Hello {{name}},\n\nThank you for your order {{orderRef}}.\n\n{{items}}\n\nTotal: {{total}}\n\nOnline payment is not available yet. Your items are reserved until {{reservedUntil}}, and we will contact you to arrange payment and delivery. Unpaid orders are released after that time." +
      SIGN_OFF,
    placeholders: ["name", "orderRef", "items", "total", "reservedUntil"],
  },
  "order.paid": {
    label: "Payment received",
    category: "orders",
    subject: "Payment received for order {{orderRef}}",
    body:
      "Hello {{name}},\n\nWe have received your payment for order {{orderRef}}. We are now preparing your items and will let you know when they are on their way." +
      SIGN_OFF,
    placeholders: ["name", "orderRef"],
  },
  "order.dispatched": {
    label: "Dispatch and tracking",
    category: "orders",
    subject: "Your order {{orderRef}} is on its way",
    body:
      "Hello {{name}},\n\nYour order {{orderRef}} has been dispatched.\n\nTracking reference: {{tracking}}" +
      SIGN_OFF,
    placeholders: ["name", "orderRef", "tracking"],
  },
  "order.cancelled": {
    label: "Order cancelled",
    category: "orders",
    subject: "Your order {{orderRef}} has been cancelled",
    body:
      "Hello {{name}},\n\nYour order {{orderRef}} has been cancelled and the items have been released. If you have any questions, simply reply to this email." +
      SIGN_OFF,
    placeholders: ["name", "orderRef"],
  },
  "order.refunded": {
    label: "Refund paid",
    category: "orders",
    subject: "Your refund for order {{orderRef}}",
    body:
      "Hello {{name}},\n\nWe have refunded {{amount}} for your order {{orderRef}} (refund {{refundRef}}). Depending on your bank or card provider, it can take a few working days to appear. If you have any questions, simply reply to this email." +
      SIGN_OFF,
    placeholders: ["name", "orderRef", "amount", "refundRef"],
  },
  "order.expired": {
    label: "Unpaid order released",
    category: "orders",
    subject: "Your reservation for order {{orderRef}} has ended",
    body:
      "Hello {{name}},\n\nWe did not receive payment for order {{orderRef}} within the reservation period, so the items have been released. You are welcome to order again at any time." +
      SIGN_OFF,
    placeholders: ["name", "orderRef"],
  },
  "supplier.registered": {
    label: "Supplier registration received",
    category: "artisan",
    subject: "Welcome to House of Serendip, {{name}}",
    body:
      "Hello {{name}},\n\nThank you for registering with House of Serendip. Please complete your profile, upload your documents and submit your application in the artisan portal. We review every application and will email you with our decision." +
      SIGN_OFF,
    placeholders: ["name"],
  },
  "supplier.decision": {
    label: "Supplier application decision",
    category: "artisan",
    subject: "Your House of Serendip application: {{decision}}",
    body:
      "Hello {{name}},\n\nYour supplier application has been updated: {{decision}}.\n\n{{reason}}\n\nPlease sign in to the artisan portal for details." +
      SIGN_OFF,
    placeholders: ["name", "decision", "reason"],
  },
  "supplier.productDecision": {
    label: "Product submission decision",
    category: "artisan",
    subject: "Your product “{{product}}”: {{decision}}",
    body:
      "Hello {{name}},\n\nYour product “{{product}}” has been {{decision}}.\n\n{{details}}\n\nPlease sign in to the artisan portal for details." +
      SIGN_OFF,
    placeholders: ["name", "product", "decision", "details"],
  },
  "supplier.shipmentCollection": {
    label: "Monthly shipment: collection deadline",
    category: "artisan",
    subject: "Next shipment {{reference}}: bring your goods by {{deadline}}",
    body:
      "Hello {{name}},\n\nOur next shipment to the UK is {{reference}}. Please have your approved products ready for collection, or bring them to our collection centre, by {{deadline}}.\n\nOur Sri Lanka team will contact you to arrange this." +
      SIGN_OFF,
    placeholders: ["name", "reference", "deadline"],
  },
  "supplier.statement": {
    label: "Monthly settlement statement",
    category: "artisan",
    subject: "Your House of Serendip statement for {{period}}",
    body:
      "Hello {{name}},\n\nYour settlement statement for {{period}} is {{status}}.\n\nAmount: {{amount}}\n{{reference}}\n\nYou can see every sale in the statement in the artisan portal." +
      SIGN_OFF,
    placeholders: ["name", "period", "status", "amount", "reference"],
  },
  "admin.newOrder": {
    label: "Staff: new order",
    category: "admin",
    subject: "New order {{orderRef}} ({{total}})",
    body: "A new order is awaiting payment.\n\nOrder: {{orderRef}}\nCustomer: {{customer}}\nTotal: {{total}}\nReserved until: {{reservedUntil}}\n\n{{items}}\n\nOpen Super Admin → Orders & trade to manage it.",
    placeholders: ["orderRef", "customer", "total", "reservedUntil", "items"],
  },
  "admin.supplierApplication": {
    label: "Staff: supplier application or product to review",
    category: "admin",
    subject: "To review: {{subject}}",
    body: "{{subject}}\n\nSupplier: {{name}}\n\nOpen Super Admin → Suppliers to review it.",
    placeholders: ["subject", "name"],
  },
  "admin.tradeApplication": {
    label: "Staff: trade account application",
    category: "admin",
    subject: "New trade account application: {{business}}",
    body: "{{business}} ({{email}}) has applied for a trade account.\n\nOpen Super Admin → Orders & trade to review it.",
    placeholders: ["business", "email"],
  },
} as const satisfies Record<string, TemplateDef>;

export type TemplateKey = keyof typeof EMAIL_TEMPLATES;

const ESCAPE: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPE[c]!);

/** Fills {{placeholders}}; unknown placeholders become empty, and runs of blank lines are tidied. */
export function fill(text: string, vars: Record<string, string>): string {
  return text
    .replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k: string) => vars[k] ?? "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Plain-text body to simple branded HTML; links become clickable. */
export function toHtml(text: string, siteUrl = "https://houseofserendip.com"): string {
  const paragraphs = escapeHtml(text)
    .split(/\n\s*\n/)
    .map(
      (p) =>
        `<p style="margin:0 0 16px">${p
          .replace(/(https:\/\/[^\s<]+)/g, '<a href="$1" style="color:#0f4c4a">$1</a>')
          .replace(/\n/g, "<br>")}</p>`,
    )
    .join("");
  return `<!doctype html><html><body style="margin:0;background:#f7f2ea;font-family:Georgia,serif;color:#1d2b2a"><div style="max-width:560px;margin:0 auto;padding:32px 24px"><p style="margin:0 0 24px"><img src="${escapeHtml(siteUrl)}/logo-mark-96.png" width="48" height="48" alt="" style="vertical-align:middle;border-radius:4px;margin-right:12px"><span style="font-size:22px;color:#0f4c4a;vertical-align:middle">House of Serendip</span></p><div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55">${paragraphs}</div></div></body></html>`;
}
