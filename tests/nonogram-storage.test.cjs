const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');

function createStorage() {
  const values = new Map();
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  };
}

function loadStorageFunctions(localStorage) {
  const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', 'components', 'useNonogramStatus.tsx'), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const sandbox = { exports: {}, localStorage, process: { env: {} } };
  vm.runInNewContext(code, sandbox);
  return sandbox.exports;
}

const legacyKey = 'undefinedundefined/nonogram';
const pixel = { c: 1, r: 0, mode: 'mark', color: { r: 0, g: 0, b: 0, a: 1 } };
const progress = (uuid, count) => ({ uuid, count, strokes: [pixel] });

test('problem saves are independent and an unrelated legacy save is preserved', () => {
  const storage = createStorage();
  const api = loadStorageFunctions(storage);
  storage.setItem(legacyKey, JSON.stringify(progress('old', 90)));
  api.saveNonogramStatus(progress('a', 100));
  api.saveNonogramStatus(progress('b', 200));
  assert.equal(api.readNonogramStatus('a').count, 100);
  assert.equal(api.readNonogramStatus('b').count, 200);
  assert.equal(api.readNonogramStatus('old').count, 90);
  api.removeNonogramStatus('a');
  assert.equal(api.readNonogramStatus('a'), null);
  assert.equal(api.readNonogramStatus('b').count, 200);
  assert.equal(api.readNonogramStatus('old').count, 90);
});

test('legacy save is migrated only after the new save succeeds', () => {
  const storage = createStorage();
  const api = loadStorageFunctions(storage);
  storage.setItem(legacyKey, JSON.stringify(progress('a', 123)));
  assert.equal(api.readNonogramStatus('a').count, 123);
  const originalSet = storage.setItem;
  storage.setItem = () => { throw new Error('quota'); };
  assert.throws(() => api.saveNonogramStatus(progress('a', 123)), /quota/);
  assert.notEqual(storage.getItem(legacyKey), null);
  storage.setItem = originalSet;
  api.saveNonogramStatus(progress('a', 123));
  assert.equal(storage.getItem(legacyKey), null);
  assert.equal(api.readNonogramStatus('a').count, 123);
});

test('invalid saved data is reported without replacing it', () => {
  const storage = createStorage();
  const api = loadStorageFunctions(storage);
  const key = `${legacyKey}/a`;
  storage.setItem(key, '{"uuid":"a","count":42,"strokes":[{}]}');
  assert.throws(() => api.readNonogramStatus('a'), /保存データ/);
  assert.equal(storage.getItem(key), '{"uuid":"a","count":42,"strokes":[{}]}');
  storage.setItem(key, JSON.stringify({ uuid: 'a', count: 42, strokes: [{ c: 1, r: 0, mode: 'draw', color: {} }] }));
  assert.throws(() => api.readNonogramStatus('a'), /保存データ/);
});

test('saved play settings and completion state are independent of progress', () => {
  const storage = createStorage();
  const api = loadStorageFunctions(storage);
  const status = { ...progress('a', 123), settings: { timeLimit: false, autoCheck: false } };
  api.saveNonogramStatus(status);
  api.markNonogramCompleted('a');
  assert.equal(api.readNonogramStatus('a').settings.timeLimit, false);
  assert.equal(api.readNonogramStatus('a').settings.autoCheck, false);
  assert.equal(api.isNonogramCompleted('a'), true);
  assert.equal(api.isNonogramCompleted('b'), false);
  api.removeNonogramStatus('a');
  assert.equal(api.readNonogramStatus('a'), null);
  assert.equal(api.isNonogramCompleted('a'), true);
});
