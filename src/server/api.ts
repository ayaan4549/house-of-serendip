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
    const friendly =
      /^(Someone else|There is no draft|Text |Unknown content|Invalid request|Enter a valid|Use a password|An owner|That code|Refusing to migrate|Migration )/.test(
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
    return { key: str(o, "key", 80), value: str(o, "value", 6000), version: int(o, "version") };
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
  try {
    const { publicCatalogue } = await import("./catalogue");
    return (await publicCatalogue()) ?? BUILT_IN_CATALOGUE;
  } catch (error) {
    console.error("[hos] catalogue fallback:", error);
    return BUILT_IN_CATALOGUE;
  }
});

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
