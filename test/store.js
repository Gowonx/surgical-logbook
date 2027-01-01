// Everything is kept in this browser's IndexedDB. Nothing is sent anywhere.
const Store = {
  db: null,
  name: 'surgical-logbook-test',
  open() {
    return new Promise((ok, no) => {
      const r = indexedDB.open(this.name, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('cases', { keyPath: 'id' }); r.result.createObjectStore('kv'); };
      r.onsuccess = () => { this.db = r.result; ok(); };
      r.onerror = () => no(r.error);
      r.onblocked = () => no(new Error('blocked'));
    });
  },
  run(store, mode, fn) {
    return new Promise((ok, no) => {
      const t = this.db.transaction(store, mode);
      const r = fn(t.objectStore(store));
      t.oncomplete = () => ok(r && r.result);
      t.onerror = t.onabort = () => no(t.error);
    });
  },
  cases() { return this.run('cases', 'readonly', (s) => s.getAll()); },
  put(list) { return this.run('cases', 'readwrite', (s) => { [].concat(list).forEach((c) => s.put(c)); }); },
  del(ids) { return this.run('cases', 'readwrite', (s) => { [].concat(ids).forEach((i) => s.delete(i)); }); },
  get(k) { return this.run('kv', 'readonly', (s) => s.get(k)); },
  set(k, v) { return this.run('kv', 'readwrite', (s) => s.put(v, k)); },
  wipe() { return Promise.all([this.run('cases', 'readwrite', (s) => s.clear()), this.run('kv', 'readwrite', (s) => s.clear())]); },
};
