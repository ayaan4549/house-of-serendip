import batikWallHanging from "@/assets/batik-wall-hanging.jpg";
import batikSarong from "@/assets/batik-sarong.jpg";
import batikKaftan from "@/assets/batik-kaftan.jpg";
import batikMoonstone from "@/assets/batik-moonstone.jpg";
import handloomThrow from "@/assets/handloom-throw.jpg";
import handloomTote from "@/assets/handloom-tote.jpg";
import handloomCushions from "@/assets/handloom-cushions.jpg";
import moonstoneEarrings from "@/assets/moonstone-earrings.jpg";
import hansaputtuwaPendant from "@/assets/hansaputtuwa-pendant.jpg";
import shellChoker from "@/assets/shell-choker.jpg";
import carvedElephant from "@/assets/carved-elephant.jpg";
import yakaMask from "@/assets/yaka-mask.jpg";
import keyTags from "@/assets/key-tags.jpg";
import oilLamps from "@/assets/oil-lamps.jpg";
import clayPot from "@/assets/clay-pot.jpg";
import baskets from "@/assets/baskets.jpg";
import coconutUtensils from "@/assets/coconut-utensils.jpg";

export const CATEGORIES = [
  { id: "batik", name: "Batik", blurb: "Wax-resist dyed cloth, drawn and dipped by hand." },
  { id: "handloom", name: "Handloom", blurb: "Cotton woven thread by thread on wooden looms." },
  { id: "jewellery", name: "Jewellery", blurb: "Moonstone, brass and shell, shaped at the bench." },
  {
    id: "woodcraft",
    name: "Woodcraft",
    blurb: "Carved figures and masks with visible tool marks.",
  },
  {
    id: "pottery",
    name: "Pottery",
    blurb: "Terracotta thrown on the wheel and fired in small kilns.",
  },
  {
    id: "woven-home",
    name: "Woven & Home",
    blurb: "Palm-leaf weaving and coconut shell for everyday use.",
  },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export type Product = {
  mode: "demo";
  slug: string;
  name: string;
  category: CategoryId;
  /** Price in pence (GBP). */
  pricePence: number;
  image: string;
  short: string;
  description: string;
  materials: string[];
  makerId: string;
  variation: string;
  featured?: boolean;
};

const DEMO_PRODUCTS: Omit<Product, "mode">[] = [
  {
    slug: "batik-elephant-parade-wall-hanging",
    name: "Elephant Parade Batik Wall Hanging",
    category: "batik",
    pricePence: 14500,
    image: batikWallHanging,
    short: "A procession of decorated elephants, drawn in wax and dyed in layers.",
    description:
      "A statement wall hanging in the batik tradition: the design is drawn in hot wax, the cloth is dyed, and the process is repeated colour by colour until the full parade appears.",
    materials: ["Cotton cloth", "Wax-resist dyes", "Wooden hanging rod"],
    makerId: "batik-studio",
    variation:
      "Wax cracks differently on every piece, so the fine veining and exact shades will never repeat.",
    featured: true,
  },
  {
    slug: "batik-sarong",
    name: "Batik Sarong",
    category: "batik",
    pricePence: 2900,
    image: batikSarong,
    short: "A light cotton sarong with hand-waxed floral patterns.",
    description:
      "A soft everyday sarong for the beach, the garden or the sofa, patterned by hand using the wax-resist method.",
    materials: ["Cotton cloth", "Wax-resist dyes"],
    makerId: "batik-studio",
    variation: "Pattern placement and colour depth vary from one sarong to the next.",
  },
  {
    slug: "batik-kaftan-dress",
    name: "Batik Kaftan Dress",
    category: "batik",
    pricePence: 3500,
    image: batikKaftan,
    short: "A loose, flowing kaftan in hand-dyed batik.",
    description:
      "An easy, generous cut made for warm days, with motifs waxed and dyed by hand before the cloth is cut and sewn.",
    materials: ["Cotton cloth", "Wax-resist dyes"],
    makerId: "batik-studio",
    variation:
      "Each kaftan is cut from its own length of cloth, so motifs sit differently on every dress.",
  },
  {
    slug: "batik-moonstone-sandakada-pahana-wall-art",
    name: "Moonstone Sandakada Pahana Batik Wall Art",
    category: "batik",
    pricePence: 6000,
    image: batikMoonstone,
    short: "The carved temple moonstone, reimagined in batik.",
    description:
      "The Sandakada Pahana is the semicircular carved stone found at the foot of steps in Sri Lanka's ancient temples. This piece interprets its bands of animals, vines and lotus petals in wax and dye.",
    materials: ["Cotton cloth", "Wax-resist dyes"],
    makerId: "batik-studio",
    variation: "Line weight and crackle are unique to each piece.",
    featured: true,
  },
  {
    slug: "handloom-cotton-throw",
    name: "Handloom Cotton Throw",
    category: "handloom",
    pricePence: 4800,
    image: handloomThrow,
    short: "A striped cotton throw woven on a wooden handloom.",
    description:
      "A generous throw for sofas and beds, woven by hand in bands of colour with a knotted fringe.",
    materials: ["Handwoven cotton"],
    makerId: "handloom-workshop",
    variation: "Stripe widths and small slubs in the yarn are part of the handwoven character.",
    featured: true,
  },
  {
    slug: "handloom-tote",
    name: "Handloom Tote",
    category: "handloom",
    pricePence: 3600,
    image: handloomTote,
    short: "A sturdy everyday tote in handwoven cotton.",
    description: "A roomy bag made from handloom cotton, with stripes that brighten any errand.",
    materials: ["Handwoven cotton", "Cotton lining"],
    makerId: "handloom-workshop",
    variation: "Each tote is cut from a different stretch of cloth, so stripe order varies.",
  },
  {
    slug: "handloom-cushion-covers-pair",
    name: "Handloom Cushion Covers (Pair)",
    category: "handloom",
    pricePence: 3200,
    image: handloomCushions,
    short: "Two handwoven cotton cushion covers.",
    description: "A pair of covers in complementary weaves. Cushion pads are not included.",
    materials: ["Handwoven cotton"],
    makerId: "handloom-workshop",
    variation: "The two covers are woven to complement rather than match exactly.",
  },
  {
    slug: "ceylon-moonstone-earrings",
    name: "Ceylon Moonstone Earrings",
    category: "jewellery",
    pricePence: 2400,
    image: moonstoneEarrings,
    short: "Drop earrings set with milky, blue-sheen moonstone.",
    description:
      "Moonstone is the gem most closely associated with Sri Lanka, loved for the soft blue light that moves across it.",
    materials: ["Moonstone", "Metal settings and hooks"],
    makerId: "jewellery-bench",
    variation: "No two stones share the same sheen, shape or clarity.",
    featured: true,
  },
  {
    slug: "hansaputtuwa-pendant",
    name: "Hansaputtuwa Pendant",
    category: "jewellery",
    pricePence: 4500,
    image: hansaputtuwaPendant,
    short: "The entwined swans of traditional Sinhalese design.",
    description:
      "The Hansaputtuwa, two swans with necks entwined, is a classic motif in Sri Lankan decorative art. Here it becomes a pendant.",
    materials: ["Brass-tone metal", "Chain"],
    makerId: "jewellery-bench",
    variation: "Hand finishing leaves small differences in detail and polish.",
  },
  {
    slug: "shell-and-starfish-choker",
    name: "Shell and Starfish Choker",
    category: "jewellery",
    pricePence: 1800,
    image: shellChoker,
    short: "A simple shell choker with a starfish charm.",
    description: "A light, beachy choker strung by hand.",
    materials: ["Shells", "Cord", "Starfish charm"],
    makerId: "jewellery-bench",
    variation: "Shell size, colour and markings differ on every choker.",
  },
  {
    slug: "carved-elephant",
    name: "Carved Elephant",
    category: "woodcraft",
    pricePence: 3800,
    image: carvedElephant,
    short: "A wooden elephant carved by hand.",
    description: "A solid, weighty figure with the marks of the chisel still visible.",
    materials: ["Carved wood", "Natural polish"],
    makerId: "woodcarver",
    variation: "Grain, colour and pose vary with each block of wood.",
    featured: true,
  },
  {
    slug: "yaka-mask",
    name: "Yaka Mask",
    category: "woodcraft",
    pricePence: 5500,
    image: yakaMask,
    short: "A carved and painted mask from Sri Lanka's dance tradition.",
    description:
      "Yaka masks belong to Sri Lanka's traditional masked dances. Each is carved from light wood and painted by hand in bold colour.",
    materials: ["Carved wood", "Hand-applied paint"],
    makerId: "woodcarver",
    variation: "Expression, colour and brushwork are different on every mask.",
    featured: true,
  },
  {
    slug: "wooden-key-tags",
    name: "Wooden Key Tags",
    category: "woodcraft",
    pricePence: 900,
    image: keyTags,
    short: "Small carved key tags, a pocket-sized keepsake.",
    description: "Little carved shapes finished by hand, each with a key ring.",
    materials: ["Carved wood", "Metal ring"],
    makerId: "woodcarver",
    variation: "Shapes and grain vary; yours may differ from the one pictured.",
  },
  {
    slug: "clay-oil-lamp-set",
    name: "Clay Oil Lamp Set",
    category: "pottery",
    pricePence: 1600,
    image: oilLamps,
    short: "A set of small terracotta oil lamps.",
    description:
      "Small clay lamps of the kind lit in Sri Lankan homes at festivals and celebrations.",
    materials: ["Terracotta clay"],
    makerId: "potter",
    variation: "Hand-pinched spouts and kiln firing give each lamp its own shape and tone.",
  },
  {
    slug: "hand-thrown-pot",
    name: "Hand-Thrown Pot",
    category: "pottery",
    pricePence: 2800,
    image: clayPot,
    short: "An unglazed terracotta pot thrown on the wheel.",
    description: "A rounded pot with the potter's throwing rings left in the surface.",
    materials: ["Terracotta clay"],
    makerId: "potter",
    variation: "Height, curve and firing colour differ slightly from pot to pot.",
    featured: true,
  },
  {
    slug: "storage-baskets",
    name: "Storage Baskets",
    category: "woven-home",
    pricePence: 2200,
    image: baskets,
    short: "Hand-woven baskets with bands of colour.",
    description: "Light, useful baskets woven from dried palm leaf.",
    materials: ["Dried palm leaf", "Natural and dyed strips"],
    makerId: "weaver",
    variation: "Weave tension and band colours vary between baskets.",
    featured: true,
  },
  {
    slug: "coconut-shell-utensil-set",
    name: "Coconut Shell Utensil Set",
    category: "woven-home",
    pricePence: 1900,
    image: coconutUtensils,
    short: "Kitchen utensils shaped from polished coconut shell.",
    description: "A set of spoons and a ladle made from coconut shell with wooden handles.",
    materials: ["Coconut shell", "Wood handles"],
    makerId: "weaver",
    variation: "Every shell has its own curve, thickness and markings.",
  },
];

export const PRODUCTS: Product[] = DEMO_PRODUCTS.map((p) => ({ ...p, mode: "demo" }));

export function getProduct(slug: string): Product | undefined {
  return PRODUCTS.find((p) => p.slug === slug);
}

export function categoryName(id: CategoryId): string {
  return CATEGORIES.find((c) => c.id === id)?.name ?? id;
}

export const DELIVERY_TARGET = "Dispatched from Glasgow — 2–3 working days";
export const SHOWCASE_LABEL = "Showcase example";
