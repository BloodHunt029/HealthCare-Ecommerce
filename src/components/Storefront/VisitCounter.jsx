import React, { useContext, useEffect, useState } from 'react';
import { AppContext } from '../../context/AppContext';
import { cartLines, priceRange } from '../../cart';
import { siteValue } from '../../design';
import { isTrackingId, saveVisitChoice, startTracking, stopTracking, track, trackItems, trackPage, visitChoice } from '../../tracking';
import SiteLink from './SiteLink';

const useChoice = () => {
  const [choice, setChoice] = useState(visitChoice);
  useEffect(() => {
    const update = () => setChoice(visitChoice());
    window.addEventListener('visitChoice', update);
    return () => window.removeEventListener('visitChoice', update);
  }, []);
  return choice;
};

/** Asks once whether the visit may be counted, and reports pages and shopping steps if so. `ready`: the address has been matched to a page. */
export default function VisitCounter({ activeTab, product, page, ready }) {
  const { layout, cart, storeProducts, productsLoaded, authLoading, staffRecordLoading, authUser, isStaff } = useContext(AppContext);
  const choice = useChoice();
  const id = siteValue(layout, 'visitorsId');
  const possible = isTrackingId(id) && !authLoading && !(authUser && staffRecordLoading) && !isStaff && window.top === window; // not the preview in the admin
  const counting = possible && choice === 'yes';

  useEffect(() => {
    if (!counting) { stopTracking({ forget: choice === 'no' }); return; }
    startTracking(id);
    return () => stopTracking();
  }, [counting, id, choice]);

  useEffect(() => {
    if (!counting || !ready) return;
    const timer = setTimeout(() => { // after the address and title have changed
      trackPage();
      if (product) trackItems('view_item', [{ ...product, price: priceRange(product).from }]);
    }, 300);
    return () => clearTimeout(timer);
    // `page` stands for everything that makes it another page; new prices or stock don't
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counting, ready, page]);

  const atCheckout = counting && activeTab === 'checkout' && productsLoaded && cart.length > 0;
  useEffect(() => {
    if (atCheckout) trackItems('begin_checkout', cartLines(cart, storeProducts, true));
    // once each time checkout is opened
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [atCheckout]);

  useEffect(() => {
    if (!counting) return;
    const click = (e) => {
      const href = e.target.closest?.('a')?.getAttribute('href') || '';
      if (/^tel:/.test(href)) track('contact', { method: 'Phone' });
      else if (/^https:\/\/wa\.me\/\d/.test(href) && !e.target.closest('[data-counted]')) track('contact', { method: 'WhatsApp' });
      else if (/^https:\/\/wa\.me\/\?/.test(href)) track('share', { method: 'WhatsApp' });
    };
    document.addEventListener('click', click);
    return () => document.removeEventListener('click', click);
  }, [counting]);

  if (!possible || choice || activeTab === 'checkout') return null;
  return (
    <section className="visit-question" aria-label="Visitor counts">
      <p>May we count your visit? It shows us which pages help people. No ads, and no names or phone numbers. <SiteLink to="/pages/privacy">Privacy policy</SiteLink></p>
      <div>
        <button type="button" className="btn btn-outline" onClick={() => saveVisitChoice(false)}>No, thanks</button>
        <button type="button" className="btn btn-primary" onClick={() => saveVisitChoice(true)}>Yes, that’s fine</button>
      </div>
    </section>
  );
}

/** On the privacy page: what this visitor chose, and a button to change it. */
export function VisitChoice() {
  const choice = useChoice();
  return (
    <p className="visit-choice">
      <strong>{choice === 'yes' ? 'Your visits are counted.' : 'Your visits are not counted.'}</strong>{' '}
      <button type="button" className="link-button" onClick={() => saveVisitChoice(choice !== 'yes')}>{choice === 'yes' ? 'Stop counting my visits' : 'Allow counting my visits'}</button>
    </p>
  );
}
