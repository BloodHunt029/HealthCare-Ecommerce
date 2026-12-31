// The footer, logo text and home page headline can be edited on their own in Online Store, but they
// start from Store Settings. When a setting changes, only the places that show it follow.

const ADDRESS_FIELDS = ['storeName', 'addressLine1', 'addressLine2', 'city', 'state', 'pincode'];
const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

/** The layout fields to save along with a settings change. `before` and `after` are complete settings. */
export function layoutFromSettings(before, after, layout) {
  const changed = (field) => after[field] !== before[field];
  const change = {};
  if (changed('storeName') && after.storeName) {
    change.logoText = after.storeName;
    for (const field of ['footerText', 'footerSupportTitle', 'footerCopyrightText']) {
      if (before.storeName && layout[field]?.includes(before.storeName)) change[field] = layout[field].replaceAll(before.storeName, after.storeName);
    }
  }
  if (changed('slogan') && after.slogan) {
    change.heroTitle = after.slogan;
    // A heading staff wrote themselves stays
    if (layout.sectionContent?.hero?.title === before.slogan) change.sectionContent = { ...layout.sectionContent, hero: { ...layout.sectionContent.hero, title: after.slogan } };
    change.footerText = `${after.slogan} Premier home healthcare, clinical devices & medical equipment supply in ${after.city || 'Chennai'}.`;
  }
  if (ADDRESS_FIELDS.some(changed)) {
    const place = [after.city, [after.state, after.pincode].filter(Boolean).join(' ')];
    change.footerContactAddress = [after.storeName, after.addressLine1, after.addressLine2, ...place].filter(Boolean).join(', ');
  }
  if (changed('storePhone') && after.storePhone) change.footerContactPhone = after.storePhone;
  if (changed('storeEmail') && after.storeEmail) change.footerContactEmail = after.storeEmail;
  // "Free delivery above ₹2,000" in the bar at the top
  const oldAmount = rupees(before.freeShippingThreshold);
  if (changed('freeShippingThreshold') && layout.announcementBar?.includes(oldAmount)) {
    change.announcementBar = layout.announcementBar.replaceAll(oldAmount, rupees(after.freeShippingThreshold));
  }
  return change;
}

/** The entries of `next` that differ from `current`. */
export const changedFields = (current, next) => Object.fromEntries(
  Object.entries(next).filter(([key, value]) => value !== undefined && value !== current?.[key] && JSON.stringify(value) !== JSON.stringify(current?.[key]))
);
