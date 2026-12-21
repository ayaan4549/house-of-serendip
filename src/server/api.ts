// Server functions used by the pages. Every handler runs only on the server; server-only
// modules are imported lazily inside handlers so nothing database-related reaches the browser.
import { createServerFn } from "@tanstack/react-start";
import {
  deleteCookie,
  getCookie,
  getRequest,
  getRequestIP,
  setCookie,
} from "@tanstack/react-start/server";
import { WEBSITE_COPY } from "@/modules/content/website-copy";
import { cleanSecret } from "@/lib/staging-gate";

type Obj = Record<string, unknown>;
const obj = (d: unknown): Obj => {
  if (!d || typeof d !== "object" || Array.isArray(d)) throw new Error("Invalid request");
  return d as Obj;
};
const str = (o: Obj, k: string, max = 6000): string => {
  const v = o[k];
  if (typeof v !== "string" || v.length > max) throw new Error("Invalid request");
  return v;
};
const int = (o: Obj, k: string): number => {
  const v = o[k];
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 0)
    throw new Error("Invalid request");
  return v;
};

/** Only messages written for people may leave the server; anything else is logged and replaced. */
async function safely<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    const { AuthError } = await import("./auth");
    if (error instanceof AuthError) throw new Error(error.message);
    const message = error instanceof Error ? error.message : "";
    if (
      (error as { code?: string })?.code === "ER_NO_SUCH_TABLE" ||
      (error as { code?: string })?.code === "ER_BAD_FIELD_ERROR"
    ) {
      console.error("[hos] database update needed:", message);
      throw new Error(
        "This feature needs a database update. The owner can install it in Super Admin → System.",
      );
    }
    const friendly =
      /^(Someone else|There is no draft|Text |Unknown content|Invalid request|Enter |Use a password|An owner|That code|Refusing to migrate|Migration |Please |Choose |Only the owner|This (confirmation|reset) link|The sender|Unknown (setting|template)|Upload a picture|Pictures must|Test email not sent)/.test(
        message,
      );
    console.error("[hos] server function failed:", error);
    throw new Error(friendly ? message : "Something went wrong on the server. Please try again.");
  }
}

/** Rejects state-changing calls that do not come from this site's own pages. */
function sameOrigin(): void {
  const req = getRequest();
  const origin = req.headers.get("origin");
  if (!origin) return; // Same-origin fetches from older browsers may omit Origin; SameSite=Strict still applies.
  const host = (
    req.headers.get("x-forwarded-host") ??
    req.headers.get("host") ??
    new URL(req.url).host
  )
    .split(",")[0]!
    .trim();
  if (new URL(origin).host !== host) throw new Error("Invalid request");
}

async function currentUser() {
  const { dbConfigured } = await import("./db");
  if (!dbConfigured()) return null;
  const { userFromSession, SESSION_COOKIE } = await import("./auth");
  return userFromSession(getCookie(SESSION_COOKIE));
}

// ---------------- Public website content ----------------
export const getSiteCopy = createServerFn({ method: "GET" }).handler(async () => {
  const { dbConfigured } = await import("./db");
  if (!dbConfigured()) return { ...WEBSITE_COPY };
  try {
    const { publishedCopy } = await import("./content");
    return await publishedCopy();
  } catch (error) {
    // The public site must keep working if the database is briefly unavailable.
    console.error("[hos] content fallback:", error);
    return { ...WEBSITE_COPY };
  }
});

// ---------------- Session ----------------
export const getSession = createServerFn({ method: "GET" }).handler(async () =>
  safely(async () => {
    const { dbConfigured } = await import("./db");
    return { databaseReady: dbConfigured(), user: await currentUser() };
  }),
);

export const signIn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return {
      email: str(o, "email", 254),
      password: str(o, "password", 256),
      code: typeof o["code"] === "string" ? str(o, "code", 12) : "",
    };
  })
  .handler(async ({ data }) =>
    safely(async () => {
      sameOrigin();
      const { login, SESSION_COOKIE } = await import("./auth");
      const { token, user } = await login(
        data.email,
        data.password,
        data.code,
        getRequestIP({ xForwardedFor: true }) ?? "unknown",
      );
      setCookie(SESSION_COOKIE, token, {
        path: "/",
        secure: true,
        httpOnly: true,
        sameSite: "strict",
        maxAge: 8 * 60 * 60,
      });
      return user;
    }),
  );

export const signOut = createServerFn({ method: "POST" }).handler(async () =>
  safely(async () => {
    sameOrigin();
    const { logout, SESSION_COOKIE } = await import("./auth");
    await logout(getCookie(SESSION_COOKIE));
    deleteCookie(SESSION_COOKIE, { path: "/", secure: true });
    return true;
  }),
);

// ---------------- First-time setup ----------------
export const getSetupStatus = createServerFn({ method: "GET" }).handler(async () =>
  safely(async () => {
    const { dbConfigured } = await import("./db");
    const env = process.env;
    const ready = {
      database: dbConfigured(),
      appSecret: cleanSecret(env["HOS_APP_SECRET"]).length >= 20,
      setupCode: cleanSecret(env["HOS_SETUP_CODE"]).length >= 16,
    };
    if (!ready.database)
      return {
        ...ready,
        pending: [] as string[],
        foreignTables: 0,
        hasAccounts: false,
        reachable: false,
      };
    try {
      const { migrationStatus } = await import("./migrations");
      const status = await migrationStatus();
      let hasAccounts = false;
      if (status.applied.includes("001_identity")) {
        const { accountCount } = await import("./auth");
        hasAccounts = (await accountCount()) > 0;
      }
      return {
        ...ready,
        pending: status.pending,
        foreignTables: status.foreignTables.length,
        hasAccounts,
        reachable: true,
      };
    } catch (error) {
      console.error("[hos] setup status:", error);
      return {
        ...ready,
        pending: [] as string[],
        foreignTables: 0,
        hasAccounts: false,
        reachable: false,
      };
    }
  }),
);

export const runSetupMigrations = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ({ code: str(obj(d), "code", 200) }))
  .handler(async ({ data }) =>
    safely(async () => {
      sameOrigin();
      const { setupCodeMatches } = await import("./auth");
      if (!setupCodeMatches(data.code)) throw new Error("Invalid request");
      const { runPendingMigrations } = await import("./migrations");
      return { applied: await runPendingMigrations() };
    }),
  );

export const createOwner = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return {
      code: str(o, "code", 200),
      email: str(o, "email", 254),
      password: str(o, "password", 256),
    };
  })
  .handler(async ({ data }) =>
    safely(async () => {
      sameOrigin();
      const { setupCodeMatches, createFirstOwner } = await import("./auth");
      if (!setupCodeMatches(data.code)) throw new Error("Invalid request");
      const { secret, uri } = await createFirstOwner(data.email, data.password);
      const QR = await import("qrcode");
      return { secret, qr: await QR.toString(uri, { type: "svg", margin: 1, width: 220 }) };
    }),
  );

export const confirmOwner = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return {
      code: str(o, "code", 200),
      email: str(o, "email", 254),
      password: str(o, "password", 256),
      totp: str(o, "totp", 12),
    };
  })
  .handler(async ({ data }) =>
    safely(async () => {
      sameOrigin();
      const { setupCodeMatches, confirmFirstOwner } = await import("./auth");
      if (!setupCodeMatches(data.code)) throw new Error("Invalid request");
      await confirmFirstOwner(data.email, data.password, data.totp);
      return true;
    }),
  );

// ---------------- Admin: website content ----------------
const EDITORS = ["owner", "staff"] as const;

export const listContent = createServerFn({ method: "GET" }).handler(async () =>
  safely(async () => {
    const { requireRole } = await import("./auth");
    requireRole(await currentUser(), EDITORS);
    const { contentEntries } = await import("./content");
    return contentEntries();
  }),
);

export const saveContentDraft = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return { key: str(o, "key", 80), value: str(o, "value", 20000), version: int(o, "version") };
  })
  .handler(async ({ data }) =>
    safely(async () => {
      sameOrigin();
      const { requireRole } = await import("./auth");
      const user = requireRole(await currentUser(), EDITORS);
      const { saveDraft } = await import("./content");
      await saveDraft(user, data.key, data.value, data.version);
      return true;
    }),
  );

export const publishContent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return {
      key: str(o, "key", 80),
      version: int(o, "version"),
      unpublish: o["unpublish"] === true,
    };
  })
  .handler(async ({ data }) =>
    safely(async () => {
      sameOrigin();
      const { requireRole } = await import("./auth");
      const user = requireRole(await currentUser(), EDITORS);
      const content = await import("./content");
      if (data.unpublish) await content.unpublish(user, data.key, data.version);
      else await content.publish(user, data.key, data.version);
      return true;
    }),
  );

// ---------------- Catalogue ----------------
const CATALOGUE_EDITORS = ["owner", "staff"] as const;
/** Catalogue messages are written for people, so they may be shown as-is. */
async function catalogueSafely<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    const { CatalogueError } = await import("./catalogue");
    if (error instanceof CatalogueError) throw new Error(error.message);
    return safely(() => Promise.reject(error));
  }
}
async function staff(
  roles: readonly ("owner" | "staff" | "warehouse" | "finance")[] = CATALOGUE_EDITORS,
) {
  const { requireRole } = await import("./auth");
  return requireRole(await currentUser(), roles);
}

export const getPublicCatalogue = createServerFn({ method: "GET" }).handler(async () => {
  const { BUILT_IN_CATALOGUE } = await import("@/modules/catalogue/catalogue-context");
  const { dbConfigured } = await import("./db");
  if (!dbConfigured()) return BUILT_IN_CATALOGUE;
  // With a database attached the showcase is never shown: until collections are set up (or if the
  // database is briefly unreachable) visitors see the collection structure with no products.
  const structureOnly = {
    source: "database" as const,
    products: [],
    makers: [],
    collections: BUILT_IN_CATALOGUE.collections,
  };
  try {
    const { publicCatalogue } = await import("./catalogue");
    return (await publicCatalogue()) ?? structureOnly;
  } catch (error) {
    console.error("[hos] catalogue unavailable:", error);
    return structureOnly;
  }
});

export const createStandardCollections = createServerFn({ method: "POST" }).handler(async () =>
  catalogueSafely(async () => {
    sameOrigin();
    const { requireRole } = await import("./auth");
    const user = requireRole(await currentUser(), ["owner"]);
    const { createCollections } = await import("./catalogue");
    return createCollections(user);
  }),
);

export const getAdminCatalogue = createServerFn({ method: "GET" }).handler(async () =>
  catalogueSafely(async () => {
    await staff();
    const { adminCatalogue } = await import("./catalogue");
    return adminCatalogue();
  }),
);

export const importShowcaseCatalogue = createServerFn({ method: "POST" }).handler(async () =>
  catalogueSafely(async () => {
    sameOrigin();
    const user = await staff(["owner"]);
    const { importShowcase } = await import("./catalogue");
    return importShowcase(user);
  }),
);

const strList = (o: Obj, k: string): string[] => {
  const v = o[k];
  if (!Array.isArray(v) || v.length > 20) throw new Error("Invalid request");
  return v.map((x) => {
    if (typeof x !== "string" || x.length > 120) throw new Error("Invalid request");
    return x;
  });
};
const bool = (o: Obj, k: string) => o[k] === true;

export const saveCatalogueProduct = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return {
      id: typeof o["id"] === "string" ? str(o, "id", 36) : undefined,
      title: str(o, "title", 200),
      description: str(o, "description", 6000),
      short: str(o, "short", 600),
      variation: str(o, "variation", 2100),
      materials: strList(o, "materials"),
      dimensions: str(o, "dimensions", 300),
      colours: str(o, "colours", 300),
      collection: str(o, "collection", 120),
      artisanId: str(o, "artisanId", 36),
      featured: bool(o, "featured"),
      unique: bool(o, "unique"),
    };
  })
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      const user = await staff();
      const { saveProduct } = await import("./catalogue");
      const { id, ...rest } = data;
      return saveProduct(user, id ? { id, ...rest } : rest);
    }),
  );

export const setCatalogueProductStatus = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return { id: str(o, "id", 36), status: str(o, "status", 20) };
  })
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      const user = await staff();
      const { setProductStatus } = await import("./catalogue");
      await setProductStatus(user, data.id, data.status);
      return true;
    }),
  );

export const setCataloguePrice = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    const channel = str(o, "channel", 10);
    if (channel !== "retail" && channel !== "wholesale") throw new Error("Invalid request");
    return {
      id: str(o, "id", 36),
      channel: channel as "retail" | "wholesale",
      amountMinor: int(o, "amountMinor"),
    };
  })
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      const user = await staff();
      const { setPrice } = await import("./catalogue");
      await setPrice(user, data.id, data.channel, data.amountMinor);
      return true;
    }),
  );

export const addCatalogueImage = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return { id: str(o, "id", 36), base64: str(o, "base64", 6_000_000) };
  })
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      const user = await staff();
      const { addProductImage } = await import("./catalogue");
      await addProductImage(user, data.id, data.base64);
      return true;
    }),
  );

export const uploadSiteImage = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ({ base64: str(obj(d), "base64", 6_000_000) }))
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      const user = await staff();
      const { addSiteImage } = await import("./catalogue");
      return addSiteImage(user, data.base64);
    }),
  );

export const removeCatalogueImage = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return { id: str(o, "id", 36), mediaId: str(o, "mediaId", 36) };
  })
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      const user = await staff();
      const { removeProductImage } = await import("./catalogue");
      await removeProductImage(user, data.id, data.mediaId);
      return true;
    }),
  );

export const saveCatalogueCollection = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return {
      slug: str(o, "slug", 120),
      title: str(o, "title", 200),
      introduction: str(o, "introduction", 600),
      description: str(o, "description", 6000),
      status: str(o, "status", 20),
    };
  })
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      const user = await staff();
      const { saveCollection } = await import("./catalogue");
      await saveCollection(user, data.slug, data);
      return true;
    }),
  );

// ---------------- System: database updates (owner only) ----------------
export const getDatabaseStatus = createServerFn({ method: "GET" }).handler(async () =>
  safely(async () => {
    await staff(["owner"]);
    const { migrationStatus } = await import("./migrations");
    const s = await migrationStatus();
    return { applied: s.applied, pending: s.pending };
  }),
);

export const installDatabaseUpdates = createServerFn({ method: "POST" }).handler(async () =>
  safely(async () => {
    sameOrigin();
    const user = await staff(["owner"]);
    const { runPendingMigrations } = await import("./migrations");
    const applied = await runPendingMigrations();
    const { tx } = await import("./db");
    const { audit } = await import("./auth");
    if (applied.length)
      await tx((d) =>
        audit(d, user.id, user.organisationId, "system.migrate", "database", null, "success", {
          applied,
        }),
      );
    return { applied };
  }),
);

// ---------------- Suppliers ----------------
const profileInput = (o: Obj) => ({
  displayName: str(o, "displayName", 200),
  legalName: str(o, "legalName", 200),
  tradingName: str(o, "tradingName", 200),
  brandName: str(o, "brandName", 200),
  district: str(o, "district", 120),
  phone: str(o, "phone", 60),
  craft: str(o, "craft", 150),
  registrationRef: str(o, "registrationRef", 150),
  story: str(o, "story", 4100),
  locale: str(o, "locale", 2),
  publicConsent: o["publicConsent"] === true,
});
async function signedIn() {
  const user = await currentUser();
  if (!user) throw new Error("Please sign in.");
  return user;
}

export const registerSupplierAccount = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return {
      email: str(o, "email", 254),
      password: str(o, "password", 256),
      profile: profileInput(obj(o["profile"])),
    };
  })
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      await (await import("./launch")).requireLaunchOpen("supplier registration");
      const { registerSupplier } = await import("./suppliers");
      await registerSupplier(data.email, data.password, data.profile);
      await (await import("./notifications")).accountCreated(data.email, "supplier");
      // Sign the new supplier straight in (suppliers do not need an authenticator app).
      const { login, SESSION_COOKIE } = await import("./auth");
      const { token } = await login(
        data.email,
        data.password,
        "",
        getRequestIP({ xForwardedFor: true }) ?? "unknown",
      );
      setCookie(SESSION_COOKIE, token, {
        path: "/",
        secure: true,
        httpOnly: true,
        sameSite: "strict",
        maxAge: 8 * 60 * 60,
      });
      return true;
    }),
  );

export const getSupplierDashboard = createServerFn({ method: "GET" }).handler(async () =>
  catalogueSafely(async () => {
    const { supplierDashboard } = await import("./suppliers");
    return supplierDashboard(await signedIn());
  }),
);

export const updateSupplierProfile = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => profileInput(obj(d)))
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      const { updateOwnProfile } = await import("./suppliers");
      await updateOwnProfile(await signedIn(), data);
      return true;
    }),
  );

export const submitSupplierApplication = createServerFn({ method: "POST" }).handler(async () =>
  catalogueSafely(async () => {
    sameOrigin();
    const { submitApplication } = await import("./suppliers");
    const user = await signedIn();
    const { requireVerifiedEmail } = await import("./email");
    const { db } = await import("./db");
    await requireVerifiedEmail(db(), user.id);
    await submitApplication(user);
    await (
      await import("./notifications")
    ).supplierApplicationSubmitted(user.organisationName, user.organisationId);
    return true;
  }),
);

export const uploadSupplierDocument = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return { kind: str(o, "kind", 60), base64: str(o, "base64", 6_000_000) };
  })
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      const { uploadVerificationDocument } = await import("./suppliers");
      await uploadVerificationDocument(await signedIn(), data.kind, data.base64);
      return true;
    }),
  );

export const acceptSupplierAgreement = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ({ id: str(obj(d), "id", 36) }))
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      const { acceptAgreement } = await import("./suppliers");
      await acceptAgreement(await signedIn(), data.id);
      return true;
    }),
  );

export const submitSupplierProduct = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return {
      title: str(o, "title", 200),
      description: str(o, "description", 5100),
      collection: str(o, "collection", 120),
      materials: str(o, "materials", 700),
      dimensions: str(o, "dimensions", 300),
      proposedMinor: int(o, "proposedMinor"),
      currency: str(o, "currency", 3),
      quantity: int(o, "quantity"),
    };
  })
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      const { submitProduct } = await import("./suppliers");
      const user = await signedIn();
      const result = await submitProduct(user, data);
      await (await import("./notifications")).productSubmitted(user.organisationName, data.title);
      return result;
    }),
  );

export const addSupplierProductPhoto = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return { id: str(o, "id", 36), base64: str(o, "base64", 6_000_000) };
  })
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      const { addSubmissionPhoto } = await import("./suppliers");
      await addSubmissionPhoto(await signedIn(), data.id, data.base64);
      return true;
    }),
  );

export const getPrivateMedia = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => ({ id: str(obj(d), "id", 36) }))
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      const { privateMedia } = await import("./suppliers");
      return privateMedia(await signedIn(), data.id);
    }),
  );

export const sendSupplierMessage = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return {
      body: str(o, "body", 4100),
      artisanId: typeof o["artisanId"] === "string" ? str(o, "artisanId", 36) : undefined,
    };
  })
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      const { sendMessage } = await import("./suppliers");
      await sendMessage(await signedIn(), data.body, data.artisanId);
      return true;
    }),
  );

export const markSupplierNotificationsRead = createServerFn({ method: "POST" }).handler(async () =>
  catalogueSafely(async () => {
    sameOrigin();
    const { markNotificationsRead } = await import("./suppliers");
    await markNotificationsRead(await signedIn());
    return true;
  }),
);

export const getAdminSuppliers = createServerFn({ method: "GET" }).handler(async () =>
  catalogueSafely(async () => {
    const { adminSuppliers } = await import("./suppliers");
    return adminSuppliers(await staff());
  }),
);

export const getAdminSupplier = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => ({ id: str(obj(d), "id", 36) }))
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      const { adminSupplierDetail } = await import("./suppliers");
      return adminSupplierDetail(await staff(), data.id);
    }),
  );

export const decideSupplierAccount = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return {
      id: str(o, "id", 36),
      decision: str(o, "decision", 20),
      reason: str(o, "reason", 2100),
    };
  })
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      const { decideSupplier } = await import("./suppliers");
      await decideSupplier(await staff(), data.id, data.decision, data.reason);
      await (await import("./notifications")).supplierDecided(data.id, data.decision, data.reason);
      return true;
    }),
  );

export const createSupplierAgreement = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return {
      id: str(o, "id", 36),
      arrangement: str(o, "arrangement", 20),
      currency: str(o, "currency", 3),
      effectiveFrom: str(o, "effectiveFrom", 10),
      terms: str(o, "terms", 20100),
    };
  })
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      const { createAgreement } = await import("./suppliers");
      await createAgreement(await staff(), data.id, data);
      return true;
    }),
  );

export const decideSupplierSubmission = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return {
      id: str(o, "id", 36),
      decision: str(o, "decision", 20),
      reason: str(o, "reason", 2100),
      agreedMinor: typeof o["agreedMinor"] === "number" ? int(o, "agreedMinor") : undefined,
    };
  })
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      const { decideSubmission } = await import("./suppliers");
      await decideSubmission(await staff(), data.id, data.decision, data.reason, data.agreedMinor);
      await (
        await import("./notifications")
      ).submissionDecided(data.id, data.decision, data.reason);
      return true;
    }),
  );

// ---------------- Operations, orders and finance ----------------
/** Small helper: a POST server function that runs `work` for the signed-in user. */
async function runAction<I>(
  data: I,
  work: (user: Awaited<ReturnType<typeof signedIn>>, data: I) => Promise<unknown>,
) {
  return catalogueSafely(async () => {
    sameOrigin();
    const r = await work(await signedIn(), data);
    return typeof r === "string" ? r : true;
  });
}
const numOr0 = (o: Obj, k: string) => (o[k] === undefined ? 0 : int(o, k));

export const getOperations = createServerFn({ method: "GET" }).handler(async () =>
  catalogueSafely(async () => (await import("./operations")).operationsOverview(await signedIn())),
);
export const getImportDetail = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => ({ id: str(obj(d), "id", 36) }))
  .handler(async ({ data }) =>
    catalogueSafely(async () =>
      (await import("./operations")).importDetail(await signedIn(), data.id),
    ),
  );
export const opsAddFx = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({
      currency: str(o, "currency", 3),
      rate: str(o, "rate", 30),
      date: str(o, "date", 10),
      note: str(o, "note", 180),
    }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) =>
      (await import("./operations")).addFxRate(u, d.currency, d.rate, d.date, d.note),
    ),
  );
export const opsCreateImport = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({ reference: str(o, "reference", 100), tracking: str(o, "tracking", 160) }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) =>
      (await import("./operations")).createImport(u, d.reference, d.tracking),
    ),
  );
export const opsAddLine = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({
      importId: str(o, "importId", 36),
      productId: str(o, "productId", 36),
      quantity: int(o, "quantity"),
      weightG: numOr0(o, "weightG"),
      code: str(o, "code", 20),
    }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) =>
      (await import("./operations")).addImportLine(
        u,
        d.importId,
        d.productId,
        d.quantity,
        d.weightG,
        d.code,
      ),
    ),
  );
export const opsSetImportStatus = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({ importId: str(o, "importId", 36), status: str(o, "status", 20) }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) =>
      (await import("./operations")).setImportStatus(u, d.importId, d.status),
    ),
  );
export const opsCreateCostVersion = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({ importId: str(o, "importId", 36), kind: str(o, "kind", 12) }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) =>
      (await import("./operations")).createCostVersion(u, d.importId, d.kind),
    ),
  );
export const opsAddExpense = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({
      importId: str(o, "importId", 36),
      versionId: str(o, "versionId", 36),
      kind: str(o, "kind", 30),
      currency: str(o, "currency", 3),
      amountMinor: int(o, "amountMinor"),
      recoverableMinor: numOr0(o, "recoverableMinor"),
      method: str(o, "method", 12),
      evidenceRef: str(o, "evidenceRef", 180),
    }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) =>
      (await import("./operations")).addExpense(u, d.importId, d.versionId, d),
    ),
  );
export const opsApproveCosts = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ((o) => ({ versionId: str(o, "versionId", 36) }))(obj(d)))
  .handler(async ({ data }) =>
    runAction(data, async (u, d) =>
      (await import("./operations")).approveCostVersion(u, d.versionId),
    ),
  );
export const opsReceive = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => {
      const lines = o["lines"];
      if (!Array.isArray(lines) || lines.length > 200) throw new Error("Invalid request");
      return {
        importId: str(o, "importId", 36),
        reference: str(o, "reference", 100),
        lines: lines.map((x) => {
          const l = obj(x);
          return {
            lineId: str(l, "lineId", 36),
            received: numOr0(l, "received"),
            damaged: numOr0(l, "damaged"),
            missing: numOr0(l, "missing"),
          };
        }),
      };
    })(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) =>
      (await import("./operations")).receiveGoods(u, d.importId, d.reference, d.lines),
    ),
  );
export const opsInspect = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({
      lotId: str(o, "lotId", 36),
      passed: numOr0(o, "passed"),
      failed: numOr0(o, "failed"),
    }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) =>
      (await import("./operations")).inspectLot(u, d.lotId, d.passed, d.failed),
    ),
  );
export const opsAdjust = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({
      lotId: str(o, "lotId", 36),
      kind: str(o, "kind", 12),
      quantity: int(o, "quantity"),
      reason: str(o, "reason", 300),
    }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) =>
      (await import("./operations")).adjustStock(u, d.lotId, d.kind, d.quantity, d.reason),
    ),
  );
export const opsCount = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({ lotId: str(o, "lotId", 36), counted: numOr0(o, "counted") }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) =>
      (await import("./operations")).countStock(u, d.lotId, d.counted),
    ),
  );

const basketLines = (o: Obj) => {
  const v = o["lines"];
  if (!Array.isArray(v) || v.length > 50) throw new Error("Invalid request");
  return v.map((x) => {
    const l = obj(x);
    return { slug: str(l, "slug", 160), quantity: int(l, "quantity") };
  });
};
export const registerCustomerAccount = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    const kind = str(o, "kind", 10);
    if (kind !== "retail" && kind !== "wholesale") throw new Error("Invalid request");
    return {
      kind: kind as "retail" | "wholesale",
      email: str(o, "email", 254),
      password: str(o, "password", 256),
      name: str(o, "name", 200),
      business: str(o, "business", 200),
    };
  })
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      sameOrigin();
      await (await import("./launch")).requireLaunchOpen("account registration");
      await (
        await import("./orders")
      ).registerCustomer(data.kind, data.email, data.password, data.name, data.business);
      await (
        await import("./notifications")
      ).accountCreated(data.email, data.kind === "wholesale" ? "trade" : "customer", data.business);
      const { login, SESSION_COOKIE } = await import("./auth");
      const { token } = await login(
        data.email,
        data.password,
        "",
        getRequestIP({ xForwardedFor: true }) ?? "unknown",
      );
      setCookie(SESSION_COOKIE, token, {
        path: "/",
        secure: true,
        httpOnly: true,
        sameSite: "strict",
        maxAge: 8 * 60 * 60,
      });
      return true;
    }),
  );
export const quoteMyBasket = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ({ lines: basketLines(obj(d)) }))
  .handler(async ({ data }) =>
    catalogueSafely(async () =>
      (await import("./orders")).quoteBasket(await currentUser(), data.lines),
    ),
  );
export const saveMyAddress = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({
      name: str(o, "name", 130),
      line1: str(o, "line1", 170),
      line2: str(o, "line2", 170),
      city: str(o, "city", 110),
      postcode: str(o, "postcode", 12),
      phone: str(o, "phone", 40),
    }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) => (await import("./orders")).saveAddress(u, d)),
  );
export const placeMyOrder = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({ lines: basketLines(o), addressId: str(o, "addressId", 36) }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) => {
      await (await import("./launch")).requireLaunchOpen("ordering");
      const id = await (await import("./orders")).placeOrder(u, d.lines, d.addressId);
      await (await import("./notifications")).orderPlaced(id);
      return id;
    }),
  );
export const getMyAccount = createServerFn({ method: "GET" }).handler(async () =>
  catalogueSafely(async () => (await import("./orders")).myAccount(await signedIn())),
);
export const getAdminOrders = createServerFn({ method: "GET" }).handler(async () =>
  catalogueSafely(async () => {
    const user = await signedIn();
    await (await import("./notifications")).expireDueOrders();
    return (await import("./orders")).adminOrders(user);
  }),
);
export const setAdminOrderStatus = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({
      id: str(o, "id", 36),
      status: str(o, "status", 20),
      tracking: str(o, "tracking", 180),
      note: str(o, "note", 400),
    }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) => {
      await (await import("./orders")).setOrderStatus(u, d.id, d.status, d.tracking, d.note);
      await (await import("./notifications")).orderStatusChanged(d.id, d.status);
    }),
  );
export const recordAdminReturn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({
      id: str(o, "id", 36),
      slug: str(o, "slug", 160),
      quantity: int(o, "quantity"),
      restock: o["restock"] === true,
    }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) =>
      (await import("./orders")).recordReturn(u, d.id, d.slug, d.quantity, d.restock),
    ),
  );
export const decideTrade = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({ id: str(o, "id", 36), approve: o["approve"] === true }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) => {
      await (await import("./orders")).decideTradeAccount(u, d.id, d.approve);
      await (await import("./notifications")).tradeDecided(d.id, d.approve);
    }),
  );

export const getFinance = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    return { from: str(o, "from", 10), to: str(o, "to", 10) };
  })
  .handler(async ({ data }) =>
    catalogueSafely(async () => {
      const f = await import("./finance");
      const u = await signedIn();
      return {
        summary: await f.financeSummary(u, data.from, data.to),
        settlements: await f.listSettlements(u),
        expenses: await f.listExpenses(u),
        reconciliation: await f.reconcile(u),
      };
    }),
  );
export const financeAddExpense = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({
      category: str(o, "category", 60),
      description: str(o, "description", 500),
      amountMinor: int(o, "amountMinor"),
      date: str(o, "date", 10),
    }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) =>
      (await import("./finance")).addBusinessExpense(
        u,
        d.category,
        d.description,
        d.amountMinor,
        d.date,
      ),
    ),
  );
export const financeCreateSettlement = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({
      artisanId: str(o, "artisanId", 36),
      currency: str(o, "currency", 3),
      month: str(o, "month", 7),
    }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) =>
      (await import("./finance")).createSettlement(u, d.artisanId, d.currency, d.month),
    ),
  );
export const financeApproveSettlement = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ((o) => ({ id: str(o, "id", 36) }))(obj(d)))
  .handler(async ({ data }) =>
    runAction(data, async (u, d) => {
      await (await import("./finance")).approveSettlement(u, d.id);
      await (await import("./notifications")).settlementChanged(d.id, "approved");
    }),
  );
export const financeRecordPayment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({ id: str(o, "id", 36), reference: str(o, "reference", 180) }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) => {
      await (await import("./finance")).recordSettlementPayment(u, d.id, d.reference);
      await (await import("./notifications")).settlementChanged(d.id, "paid", d.reference);
    }),
  );

// ---------------- Email, settings, verification and password reset ----------------
export const getEmailAdmin = createServerFn({ method: "GET" }).handler(async () =>
  catalogueSafely(async () => {
    const { requireRole } = await import("./auth");
    requireRole(await currentUser(), ["owner", "staff"]);
    return (await import("./email")).emailOverview();
  }),
);
export const saveAppSettings = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const o = obj(d);
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(o)) {
      if (typeof v !== "string" || k.length > 60 || v.length > 500)
        throw new Error("Invalid request");
      out[k] = v;
    }
    return out;
  })
  .handler(async ({ data }) =>
    runAction(data, async (u, d) => (await import("./settings")).saveSettings(u, d)),
  );
export const saveEmailTemplate = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({
      key: str(o, "key", 60),
      subject: str(o, "subject", 200),
      body: str(o, "body", 20000),
      reset: bool(o, "reset"),
    }))(obj(d)),
  )
  .handler(async ({ data }) =>
    runAction(data, async (u, d) =>
      (await import("./email")).saveTemplate(u, d.key, d.subject, d.body, d.reset),
    ),
  );
export const sendTestEmail = createServerFn({ method: "POST" }).handler(async () =>
  runAction({}, async (u) => (await import("./email")).sendTestEmail(u)),
);
export const getReservationHours = createServerFn({ method: "GET" }).handler(async () =>
  catalogueSafely(async () =>
    Number((await (await import("./settings")).getSettings())["orders.reservationHours"]),
  ),
);
export const confirmMyEmail = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ({ token: str(obj(d), "token", 80) }))
  .handler(async ({ data }) =>
    safely(async () => {
      sameOrigin();
      await (await import("./email")).confirmEmail(data.token);
      return true;
    }),
  );
export const resendVerification = createServerFn({ method: "POST" }).handler(async () =>
  runAction({}, async (u) => {
    const { sendVerification } = await import("./email");
    await sendVerification(u.id);
    return "If your address is not yet confirmed, we have sent a new link.";
  }),
);
export const getMyEmailStatus = createServerFn({ method: "GET" }).handler(async () =>
  catalogueSafely(async () => {
    const u = await signedIn();
    const { isEmailVerified, emailReady } = await import("./email");
    return { verified: await isEmailVerified(u.id), required: await emailReady() };
  }),
);
export const requestPasswordReset = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ({ email: str(obj(d), "email", 254) }))
  .handler(async ({ data }) =>
    safely(async () => {
      sameOrigin();
      const { requestPasswordReset: request } = await import("./email");
      // Same answer and roughly the same time whether or not the account exists.
      const started = Date.now();
      await request(data.email).catch((e) => console.error("[hos] reset request:", e));
      const wait = 600 - (Date.now() - started);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      return true;
    }),
  );
export const completePasswordReset = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    ((o) => ({ token: str(o, "token", 80), password: str(o, "password", 256) }))(obj(d)),
  )
  .handler(async ({ data }) =>
    safely(async () => {
      sameOrigin();
      await (await import("./email")).resetPassword(data.token, data.password);
      return true;
    }),
  );

export const getLaunchStatus = createServerFn({ method: "GET" }).handler(async () =>
  catalogueSafely(async () => (await import("./launch")).launchStatus()),
);
