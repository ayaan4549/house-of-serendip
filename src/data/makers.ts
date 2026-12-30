import makerBatik from "@/assets/maker-batik.jpg";
import makerLoom from "@/assets/maker-loom.jpg";
import makerWood from "@/assets/maker-wood.jpg";

// Illustrative maker profiles. None of these describe a real person or partner.
export type Maker = {
  mode: "demo" | "verified";
  id: string;
  title: string;
  craft: string;
  region: string;
  /** Who they are and how they work. */
  story: string;
  /** What they make, when written separately. */
  makes?: string;
  /** Where their pieces are made, e.g. Glasgow. Shown on their page and every product. */
  madeIn?: string;
  image?: string;
};

const DEMO_MAKERS: Omit<Maker, "mode">[] = [
  {
    id: "batik-studio",
    title: "A batik studio",
    craft: "Batik",
    region: "Illustrative setting: a small family studio",
    story:
      "Imagine a studio where designs are sketched in pencil, traced in hot wax and dipped colour by colour over several days. This is the kind of maker we hope to introduce here.",
    image: makerBatik,
    makes:
      "An artisan's own list goes here: for example wall hangings, scarves and cushion covers, each waxed and dyed by hand.",
  },
  {
    id: "handloom-workshop",
    title: "A handloom workshop",
    craft: "Handloom weaving",
    region: "Illustrative setting: a village weaving room",
    story:
      "Picture a handful of wooden looms and weavers who set every stripe by eye. Stories like this will be replaced with real makers' own words once they join.",
    image: makerLoom,
    makes:
      "An artisan's own list goes here: for example throws, tote bags and table linen woven on wooden looms.",
  },
  {
    id: "woodcarver",
    title: "A woodcarver's bench",
    craft: "Woodcraft",
    region: "Illustrative setting: a home workshop",
    story:
      "Think of a carver who learned at a relative's side and shapes each mask and figure with a few well-worn chisels. A real profile will take this place when our first carver signs up.",
    image: makerWood,
    makes: "An artisan's own list goes here: for example carved animals, masks and small figures.",
  },
  {
    id: "jewellery-bench",
    title: "A jeweller's bench",
    craft: "Jewellery",
    region: "Illustrative setting: a small bench workshop",
    story:
      "An example of the bench jewellers we hope to work with, setting stones and finishing metal by hand in small numbers.",
    makes:
      "An artisan's own list goes here: for example earrings, pendants and rings set with Sri Lankan stones.",
  },
  {
    id: "potter",
    title: "A potter's wheel",
    craft: "Pottery",
    region: "Illustrative setting: a family pottery",
    story: "An example of a potter throwing terracotta on the wheel and firing in small batches.",
    makes:
      "An artisan's own list goes here: for example bowls, pots and planters fired in small batches.",
  },
  {
    id: "weaver",
    title: "A basket weaver",
    craft: "Woven & Home",
    region: "Illustrative setting: a home weaving group",
    story:
      "An example of the weavers and coconut-shell craftspeople we hope to feature, making useful things for the home.",
    makes:
      "An artisan's own list goes here: for example baskets, mats and coconut-shell pieces for the home.",
  },
];

export const MAKERS: Maker[] = DEMO_MAKERS.map((m) => ({ ...m, mode: "demo" }));

export function getMaker(id: string): Maker | undefined {
  return MAKERS.find((m) => m.id === id);
}
