// Minimal in-memory stand-in for the Admin SDK Firestore API used by src/orders.js (tests only).
const clone = (v) => (v === undefined ? undefined : structuredClone(v));

class DocSnap {
  constructor(ref, data) { this.ref = ref; this.id = ref.id; this._data = data; }
  get exists() { return this._data !== undefined; }
  data() { return clone(this._data); }
}

class DocRef {
  constructor(store, path) { this.store = store; this.path = path; this.id = path.split('/').pop(); }
  async get() { return new DocSnap(this, clone(this.store.docs.get(this.path))); }
  async update(fields) { this.store.write(this.path, fields, 'update'); }
  async set(data, opts) { this.store.write(this.path, data, opts?.merge ? 'merge' : 'set'); }
}

class Query {
  constructor(store, name, filters = [], max = Infinity) { Object.assign(this, { store, name, filters, max }); }
  where(field, op, value) { return new Query(this.store, this.name, [...this.filters, [field, value]], this.max); }
  limit(n) { return new Query(this.store, this.name, this.filters, n); }
  async get() {
    const docs = [...this.store.docs.entries()]
      .filter(([p, d]) => p.startsWith(`${this.name}/`) && this.filters.every(([f, v]) => d[f] === v))
      .slice(0, this.max)
      .map(([p, d]) => new DocSnap(new DocRef(this.store, p), clone(d)));
    return { empty: docs.length === 0, docs };
  }
}

class CollectionRef extends Query {
  doc(id) { return new DocRef(this.store, `${this.name}/${id}`); }
}

export class FakeFirestore {
  constructor(seed = {}) {
    this.docs = new Map(Object.entries(seed).map(([k, v]) => [k, clone(v)]));
  }
  collection(name) { return new CollectionRef(this, name); }
  async getAll(...refs) { return Promise.all(refs.map(r => r.get())); }

  write(path, data, mode) {
    const current = this.docs.get(path);
    if (mode === 'update' && current === undefined) throw new Error(`No document to update: ${path}`);
    const base = mode === 'set' ? {} : (current || {});
    const next = { ...base };
    for (const [k, v] of Object.entries(clone(data))) next[k] = v;
    this.docs.set(path, next);
  }

  async runTransaction(fn) {
    const writes = [];
    let wrote = false;
    const tx = {
      get: async (ref) => { if (wrote) throw new Error('read after write in transaction'); return ref.get(); },
      getAll: async (...refs) => { if (wrote) throw new Error('read after write in transaction'); return this.getAll(...refs); },
      set: (ref, data, opts) => { wrote = true; writes.push([ref.path, data, opts?.merge ? 'merge' : 'set']); },
      update: (ref, data) => { wrote = true; writes.push([ref.path, data, 'update']); }
    };
    const result = await fn(tx);
    writes.forEach(([p, d, m]) => this.write(p, d, m)); // commit atomically at the end
    return result;
  }

  data(path) { return clone(this.docs.get(path)); }
}
