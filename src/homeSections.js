// Sections of the home page. Layouts saved before a section existed don't list it: it is added in
// its usual place until staff save the order themselves (which sets layout.homeSectionsAdded).

const ADDED = [['offers', 'banner'], ['recent', 'offers'], ['brands', 'featured']]; // [section, comes after]

export function homeSections(layout) {
  const order = Array.isArray(layout?.sectionsOrder) ? layout.sectionsOrder : ['hero', 'collections', 'banner', 'featured', 'faq', 'blog', 'cta', 'trust'];
  if (layout?.homeSectionsAdded) return order;
  const list = [...order];
  for (const [section, after] of ADDED) {
    if (list.includes(section)) continue;
    const i = list.indexOf(after);
    if (i < 0) list.push(section); else list.splice(i + 1, 0, section);
  }
  return list;
}

export const HERO_CHOICES = [
  { title: 'Coming home from hospital', text: 'Beds, mattresses and backrests', collection: 'Hospital Beds & Mattresses' },
  { title: 'Help with moving around', text: 'Wheelchairs for home and travel', collection: 'Wheelchairs' },
  { title: 'Daily care', text: 'Diapers, underpads and wipes', collection: 'Adult Diapers & Underpads' }
];
