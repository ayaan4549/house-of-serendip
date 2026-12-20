import { createContext, useContext, type ReactNode } from "react";
import { PRODUCTS, type Product } from "@/data/products";
import { MAKERS, type Maker } from "@/data/makers";
import { COLLECTIONS, visibleCollections, collectionCopy, type Collection } from "./collections";

export type PublicCatalogue = {
  source: "database" | "built-in";
  products: Product[];
  makers: Maker[];
  collections: Collection[];
};
export const BUILT_IN_CATALOGUE: PublicCatalogue = {
  source: "built-in",
  products: PRODUCTS,
  makers: MAKERS,
  collections: [...COLLECTIONS],
};

const Ctx = createContext<PublicCatalogue>(BUILT_IN_CATALOGUE);
export function CatalogueProvider({
  catalogue,
  children,
}: {
  catalogue: PublicCatalogue | undefined;
  children: ReactNode;
}) {
  return <Ctx.Provider value={catalogue ?? BUILT_IN_CATALOGUE}>{children}</Ctx.Provider>;
}
export const useCatalogue = () => useContext(Ctx);
export const useProducts = () => useContext(Ctx).products;
export const useMakers = () => useContext(Ctx).makers;
export function useCollections() {
  return visibleCollections(useContext(Ctx).collections);
}
export function useCategoryName() {
  const cols = useContext(Ctx).collections;
  return (id: string) => {
    const c = cols.find((x) => x.id === id);
    return c ? collectionCopy(c).title : id;
  };
}
export const findProduct = (c: PublicCatalogue, slug: string) =>
  c.products.find((p) => p.slug === slug);
export const findMaker = (c: PublicCatalogue, id: string) => c.makers.find((m) => m.id === id);
