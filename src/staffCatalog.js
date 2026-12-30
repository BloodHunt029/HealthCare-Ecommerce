// The admin's product list, kept in the browser (IndexedDB) between visits.
//
// The database allows 50,000 free reads a day and the admin needs every product, so downloading
// them on each visit used the limit up. Instead only products whose `changedAt` is later than the
// newest one seen are read. Everything is downloaded again once a week, in case a product was
// edited in the Firebase console without setting `changedAt`.

const OVERLAP = 10 * 60 * 1000; // server and browser clocks can differ a little
const FULL_AGAIN_AFTER = 7 * 24 * 60 * 60 * 1000;

/** Can this saved copy be brought up to date with only the changes? */
export const isUsable = (copy, now = Date.now()) =>
  !!copy?.products?.length && now >= copy.fullAt && now - copy.fullAt < FULL_AGAIN_AFTER;

/** Read products changed after this moment. */
export const changedSince = (copy) => new Date(Math.max(0, (copy.newest || 0) - OVERLAP));

/**
 * The saved copy with changed documents applied: [{ id, data, changedAt (ms), pending }].
 * A pending document is a change made here that the server hasn't accepted yet. It may hold only
 * the changed fields, so it goes on top of the saved product and is never kept (`keep: false`).
 */
export function applyDocs(copy, docs, { keep = false } = {}) {
  const byId = new Map(copy.products.map(p => [p.id, p]));
  let newest = copy.newest || 0;
  for (const { id, data, changedAt, pending } of docs) {
    if (pending && keep) continue;
    const product = pending ? { ...byId.get(id), ...data, id } : { ...data, id };
    if (product.deleted) byId.delete(id);
    else byId.set(id, product);
    if (!pending && changedAt > newest) newest = changedAt;
  }
  return { ...copy, products: [...byId.values()], newest };
}

const open = () => new Promise((resolve, reject) => {
  const request = indexedDB.open('staff-catalog', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('copy');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const run = async (mode, action) => {
  const database = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = database.transaction('copy', mode);
      const request = action(tx.objectStore('copy'));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally {
    database.close();
  }
};

/** The saved copy for this Firebase project, or null (also when the browser blocks storage). */
export const readCopy = (project) => run('readonly', s => s.get(project)).then(c => c || null, () => null);
export const saveCopy = (project, copy) => run('readwrite', s => s.put(copy, project)).catch(err => console.warn('Admin product list not saved:', err));
export const clearCopies = () => run('readwrite', s => s.clear()).catch(() => {});
