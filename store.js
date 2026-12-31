// Everything is kept in this browser's IndexedDB. Nothing here is sent anywhere. With a server named in config.js, sync.js copies it to the person's account.
const SYNCED = ['me', 'posts', 'goals', 'target', 'volumes', 'badges', 'alerts', 'clashes']; // what goes with the cases. The rest belongs to this device
const Store = {
  db: null,
  name: 'surgical-logbook',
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
  put(list) { if (window.SERVER) [].concat(list).forEach((c) => { c.mod = Date.now(); }); return this.run('cases', 'readwrite', (s) => { [].concat(list).forEach((c) => s.put(c)); }).then(this.tell); },
  // A deleted case is written down, so that sync can tell it from one that is merely missing.
  del(ids) {
    if (!window.SERVER) return this.run('cases', 'readwrite', (s) => { [].concat(ids).forEach((i) => s.delete(i)); });
    return this.both((s, kv) => { const r = kv.get('gone'); r.onsuccess = () => { const g = r.result || {}; [].concat(ids).forEach((i) => { s.delete(i); g[i] = Date.now(); }); kv.put(g, 'gone'); }; }).then(this.tell);
  },
  get(k) { return this.run('kv', 'readonly', (s) => s.get(k)); },
  set(k, v) {
    if (!window.SERVER || !SYNCED.includes(k)) return this.run('kv', 'readwrite', (s) => s.put(v, k));
    return this.run('kv', 'readwrite', (s) => { s.put(v, k); s.put(Date.now(), `mod:${k}`); }).then(this.tell);
  },
  tell() { if (window.syncSoon) window.syncSoon(); },
  both(fn) {
    return new Promise((ok, no) => {
      const t = this.db.transaction(['cases', 'kv'], 'readwrite'), out = {};
      fn(t.objectStore('cases'), t.objectStore('kv'), out);
      t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error);
    });
  },
  wipe() { return Promise.all([this.run('cases', 'readwrite', (s) => s.clear()), this.run('kv', 'readwrite', (s) => s.clear())]); },
};
