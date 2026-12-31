import { useContext, useState } from 'react';
import { AppContext } from '../../context/AppContext';
import { bulkPrices, canBackorder, cartItemKey, findOption, hasOptions, isRental, maxQuantity, priceRange, unitPrice } from '../../cart';

/**
 * Choosing a size and quantity and buying, for the product page and the quick view.
 * `say(message)` tells the shopper why something can't be added. `product` may still be loading (null).
 */
export default function useBuying(product, { pickerId, say, onAdded, onBuyNow }) {
  const { cart, addToCart, updateCartQty } = useContext(AppContext);
  const [quantity, setQuantity] = useState(1);
  const [variant, setVariant] = useState('');
  const [optionProblem, setOptionProblem] = useState('');

  const p = product || {};
  const option = findOption(p, variant);
  const range = priceRange(p);
  const inCart = cart.filter(i => i.id === p.id).reduce((n, i) => n + i.qty, 0);
  const max = maxQuantity(p);
  const fullPrice = option ? Number(option.price) : range.from;
  const price = unitPrice(p, { price: fullPrice }, quantity + inCart); // sizes of one product count together
  const mrp = option ? Number(option.mrp) || 0 : range.varies ? 0 : Number(p.mrp) || 0;

  const start = () => { setVariant(''); setOptionProblem(''); setQuantity(1); };
  const choose = (name) => { setVariant(name); if (name) setOptionProblem(''); };

  // A wrong size means a return, so nothing is chosen for the shopper
  const optionMissing = () => {
    if (!hasOptions(p) || option) return false;
    setOptionProblem(`Please choose: ${String(p.optionName || 'Size').toLowerCase().replaceAll(' / ', ' and ')}.`);
    const picker = document.getElementById(pickerId);
    picker?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    picker?.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
    return true;
  };

  const cartItem = {
    id: p.id, title: p.title, price: fullPrice, type: 'buy', qty: quantity, image: p.image, variant: option?.name || null, rentDuration: null, securityDeposit: 0
  };

  // Straight to checkout with the chosen quantity. Pressing it again after going back must not add more.
  const buyNow = () => {
    if (optionMissing()) return;
    const key = cartItemKey(cartItem);
    const same = cart.find(i => cartItemKey(i) === key);
    const most = max - inCart + (same?.qty || 0); // other sizes share the stock
    if (quantity > most) {
      say(most > 0 ? `You can buy at most ${most} of this` : `All ${max} in stock are already in your cart`);
      setQuantity(Math.max(1, most));
      return;
    }
    if (same) updateCartQty(key, quantity);
    else addToCart(cartItem);
    onBuyNow();
  };

  const add = () => {
    if (optionMissing()) return;
    const canAdd = Math.max(0, max - inCart);
    if (quantity > canAdd) {
      say(canBackorder(p) ? `At most ${max} per order` : canAdd === 0 ? `All ${max} in stock are already in your cart` : `Only ${canAdd} more in stock`);
      setQuantity(Math.max(1, canAdd));
      return;
    }
    addToCart(cartItem);
    onAdded();
  };

  return {
    quantity, setQuantity, variant, choose, option, optionProblem, start, add, buyNow, price, fullPrice, mrp, range, max, inCart,
    bulk: isRental(p) ? [] : bulkPrices(p).filter(t => t.qty <= max && t.off < fullPrice),
    canBuy: max > 0 && !isRental(p) && !(hasOptions(p) && p.options.every(o => o.soldOut))
  };
}
