'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT_DIR = path.resolve(__dirname, '..', '..');

function createMockLocalStorage(opts = {}) {
  const store = new Map();
  let failOnKey = opts.failOnKey || null;
  let quotaErrorAfterWrites = typeof opts.quotaErrorAfterWrites === 'number' ? opts.quotaErrorAfterWrites : null;
  let writeCount = 0;

  return {
    get length() {
      return store.size;
    },
    key(index) {
      return [...store.keys()][index] ?? null;
    },
    getItem(k) {
      return store.has(String(k)) ? store.get(String(k)) : null;
    },
    setItem(k, v) {
      const key = String(k);
      writeCount += 1;
      if ((failOnKey && key === failOnKey) || (quotaErrorAfterWrites !== null && writeCount > quotaErrorAfterWrites)) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        err.code = 22;
        throw err;
      }
      store.set(key, String(v));
    },
    removeItem(k) {
      store.delete(String(k));
    },
    clear() {
      store.clear();
    },
    _setFailOnKey(k) {
      failOnKey = k;
    },
    _setQuotaAfter(n) {
      quotaErrorAfterWrites = n;
      writeCount = 0;
    },
    _dump() {
      return Object.fromEntries(store.entries());
    }
  };
}

function loadAppModules(relativeFiles, extraGlobals = {}) {
  const localStorage = extraGlobals.localStorage || createMockLocalStorage();
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    URL,
    TextDecoder,
    localStorage,
    location: { protocol: 'https:', origin: 'https://example.test', pathname: '/bibliontheca/' },
    ...extraGlobals
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.LibApp = sandbox.LibApp || {};

  const ctx = vm.createContext(sandbox);
  for (const rel of relativeFiles) {
    const abs = path.join(ROOT_DIR, rel);
    const code = fs.readFileSync(abs, 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  return { window: sandbox, LibApp: sandbox.LibApp, localStorage };
}

module.exports = {
  ROOT_DIR,
  createMockLocalStorage,
  loadAppModules
};
