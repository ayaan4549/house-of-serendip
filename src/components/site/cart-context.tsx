import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  addToCart,
  cartCount,
  cartSubtotalPence,
  parseStoredCart,
  removeFromCart,
  setQty as setLineQty,
  type CartLine,
} from "@/lib/cart";
import { useProducts } from "@/modules/catalogue/catalogue-context";

const STORAGE_KEY = "hos-demo-cart-v1";

type CartValue = {
  lines: CartLine[];
  count: number;
  subtotalPence: number;
  /** False until the saved basket has been read in the browser. */
  ready: boolean;
  add: (slug: string, qty?: number) => void;
  setQty: (slug: string, qty: number) => void;
  remove: (slug: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const products = useProducts();
  const getProduct = useCallback(
    (slug: string) => products.find((p) => p.slug === slug),
    [products],
  );

  // The basket holds product ids and quantities only, kept on this device.
  useEffect(() => {
    try {
      const stored = parseStoredCart(window.localStorage.getItem(STORAGE_KEY));
      setLines(stored.filter((l) => getProduct(l.slug)));
    } catch {
      // Storage unavailable: the basket simply lasts for this visit.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Ignore storage failures.
    }
  }, [lines, ready]);

  const add = useCallback((slug: string, qty = 1) => setLines((l) => addToCart(l, slug, qty)), []);
  const setQty = useCallback(
    (slug: string, qty: number) => setLines((l) => setLineQty(l, slug, qty)),
    [],
  );
  const remove = useCallback((slug: string) => setLines((l) => removeFromCart(l, slug)), []);
  const clear = useCallback(() => setLines([]), []);

  const value = useMemo<CartValue>(
    () => ({
      lines,
      count: cartCount(lines),
      subtotalPence: cartSubtotalPence(lines, (slug) => getProduct(slug)?.pricePence),
      ready,
      add,
      setQty,
      remove,
      clear,
    }),
    [lines, ready, add, setQty, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
