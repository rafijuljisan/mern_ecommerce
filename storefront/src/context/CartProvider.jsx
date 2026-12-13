import { useCallback, useEffect, useMemo, useState } from 'react';
import { CartContext } from '@/context/cart-context';
import { CART_STORAGE_KEY, addToLines, cartCount, readCart, removeLine, setLineQuantity, writeCart } from '@/lib/cart';

/** Guest cart state, saved to localStorage and kept in sync between browser tabs. */
export default function CartProvider({ children }) {
  const [lines, setLines] = useState(readCart);

  useEffect(() => {
    writeCart(lines);
  }, [lines]);

  // Another tab changed the cart (a storage event never fires in the tab that wrote it).
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === CART_STORAGE_KEY || event.key === null) setLines(readCart());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const add = useCallback((line) => setLines((current) => addToLines(current, line)), []);
  const setQuantity = useCallback((key, quantity) => setLines((current) => setLineQuantity(current, key, quantity)), []);
  const remove = useCallback((key) => setLines((current) => removeLine(current, key)), []);
  const clear = useCallback(() => setLines([]), []);

  const value = useMemo(
    () => ({ lines, count: cartCount(lines), add, setQuantity, remove, clear }),
    [lines, add, setQuantity, remove, clear]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
