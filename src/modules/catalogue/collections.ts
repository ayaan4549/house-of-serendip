import batik from "@/assets/batik-wall-hanging.jpg";
import handloom from "@/assets/handloom-throw.jpg";
import jewellery from "@/assets/moonstone-earrings.jpg";
import woodcraft from "@/assets/carved-elephant.jpg";
import pottery from "@/assets/clay-pot.jpg";
import woven from "@/assets/baskets.jpg";

export type CollectionLocale = "en" | "si" | "ta";
export type CollectionStatus = "draft" | "published" | "upcoming" | "archived";
export type CollectionCopy = {
  title: string;
  introduction: string;
  description: string;
  imageAlt?: string;
};
export type CollectionDefinition<Id extends string = string> = {
  id: Id;
  slug: string;
  /** Set for a subcollection: the slug of the collection it sits under. */
  parentSlug?: string;
  order: number;
  status: CollectionStatus;
  image?: string;
  imageMode?: "illustrative" | "verified";
  makerIds: readonly string[];
  translations: { en: CollectionCopy; si?: CollectionCopy; ta?: CollectionCopy };
};

// Public collection content. Verified artisan/media records require consent and moderation.
export const COLLECTIONS = [
  {
    id: "batik",
    slug: "batik",
    order: 10,
    status: "published",
    image: batik,
    imageMode: "illustrative",
    makerIds: ["batik-studio"],
    translations: {
      en: {
        title: "Batik",
        introduction: "Colour, wax and cloth",
        description:
          "Batik is a wax-resist textile technique. Motifs emerge through successive applications of wax and dye, creating patterns, tonal layers and distinctive crackle. Explore illustrative wall art and wearable textiles inspired by Sri Lankan batik traditions.",
        imageAlt: "Illustrative batik wall hanging",
      },
    },
  },
  {
    id: "handloom",
    slug: "handloom",
    order: 20,
    status: "published",
    image: handloom,
    imageMode: "illustrative",
    makerIds: ["handloom-workshop"],
    translations: {
      en: {
        title: "Handloom",
        introduction: "Thread by thread",
        description:
          "Handloom weaving brings individual threads together on a loom to create textured cloth. Colour, weave structure and small variations are part of its character. Explore illustrative woven textiles for the home and everyday use.",
        imageAlt: "Illustrative woven handloom throw",
      },
    },
  },
  {
    id: "jewellery",
    slug: "jewellery",
    order: 30,
    status: "published",
    image: jewellery,
    imageMode: "illustrative",
    makerIds: ["jewellery-bench"],
    translations: {
      en: {
        title: "Jewellery",
        introduction: "Detail in every design",
        description:
          "Jewellery-making brings together metalwork, stone setting and design. Our planned collection will showcase the variety of Sri Lankan craft, with material and gemstone details verified individually before any item is offered for sale.",
        imageAlt: "Illustrative moonstone earrings",
      },
    },
  },
  {
    id: "woodcraft",
    slug: "woodcraft",
    order: 40,
    status: "published",
    image: woodcraft,
    imageMode: "illustrative",
    makerIds: ["woodcarver"],
    translations: {
      en: {
        title: "Woodcraft",
        introduction: "Form shaped by hand",
        description:
          "Carving and finishing bring out the grain, texture and form of wood. Sri Lankan woodcraft encompasses ornamental, practical and ceremonial objects; cultural context and lawful material provenance will be documented for verified pieces.",
        imageAlt: "Illustrative carved wooden elephant",
      },
    },
  },
  {
    id: "pottery",
    slug: "pottery-clay",
    order: 50,
    status: "published",
    image: pottery,
    imageMode: "illustrative",
    makerIds: ["potter"],
    translations: {
      en: {
        title: "Pottery & Clay",
        introduction: "From earth to vessel",
        description:
          "Clay can be shaped, dried and fired into everyday vessels and decorative objects. The texture of the material and variation in firing give each handmade piece its character. Explore illustrative pottery and clay designs.",
        imageAlt: "Illustrative clay pot",
      },
    },
  },
  {
    id: "woven-home",
    slug: "woven-home",
    order: 60,
    status: "published",
    image: woven,
    imageMode: "illustrative",
    makerIds: ["weaver"],
    translations: {
      en: {
        title: "Woven & Home",
        introduction: "Natural textures for everyday living",
        description:
          "Weaving, basket-making and coconut-shell craft can transform plant fibres and natural materials into useful objects. This collection explores illustrative homeware and the skill behind making it.",
        imageAlt: "Illustrative woven storage baskets",
      },
    },
  },
  {
    id: "hand-painted-art",
    slug: "hand-painted-art",
    order: 70,
    status: "upcoming",
    makerIds: [],
    translations: {
      en: {
        title: "Hand-Painted Art",
        introduction: "Original expressions, yet to be discovered",
        description:
          "Our upcoming collection is intended for original Sri Lankan paintings, framed pictures and canvas works. Each genuine artwork will be introduced with its verified artist, medium, dimensions, framing, edition and provenance. No artworks or artists have been enrolled for this collection yet.",
      },
    },
  },
] as const satisfies readonly CollectionDefinition[];
export type CategoryId = (typeof COLLECTIONS)[number]["id"];
export type Collection = CollectionDefinition<CategoryId>;
export function visibleCollections(records: readonly Collection[] = COLLECTIONS): Collection[] {
  return records
    .filter((c) => c.status === "published" || c.status === "upcoming")
    .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
}
/** The collection itself and every subcollection below it (for product listings and filters). */
export function collectionFamily(records: readonly Collection[], slug: string): Set<string> {
  const out = new Set<string>([slug]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of records)
      if (c.parentSlug && out.has(c.parentSlug) && !out.has(c.slug)) {
        out.add(c.slug);
        grew = true;
      }
  }
  return out;
}
/** Top-level visible collections (for navigation). Subcollections appear on their parent's page. */
export function topCollections(records: readonly Collection[]): Collection[] {
  const visible = visibleCollections(records);
  const slugs = new Set(visible.map((c) => c.slug));
  return visible.filter((c) => !c.parentSlug || !slugs.has(c.parentSlug));
}
export function getCollection(slug: string): Collection | undefined {
  return visibleCollections().find((c) => c.slug === slug);
}
export function collectionCopy(c: Collection, locale: CollectionLocale = "en"): CollectionCopy {
  return c.translations[locale] ?? c.translations.en;
}
export const CATEGORIES = visibleCollections().map((c) => ({
  id: c.id,
  name: collectionCopy(c).title,
  blurb: collectionCopy(c).description,
}));
