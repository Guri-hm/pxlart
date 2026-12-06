const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');

function setup() {
  const values = new Map();
  const storage = {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  };
  const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', 'components', 'usePxlStatus.tsx'), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const sandbox = { exports: {}, localStorage: storage, process: { env: {} }, require: name => {
    if (name === './gridTypes') return { MAX_EDIT_GRID_SIZE: 100 };
    throw new Error(`Unexpected import: ${name}`);
  } };
  vm.runInNewContext(code, sandbox);
  return { storage, api: sandbox.exports };
}

const key = 'undefinedundefined/edit';
const pixel = (c, r, color = { r: 0, g: 0, b: 0, a: 1 }, mode = 'draw') => ({ c, r, color, mode });

test('draft restores exact board size and keeps legacy save available', () => {
  const { storage, api } = setup();
  storage.setItem(key, JSON.stringify([pixel(29, 7)]));
  assert.equal(api.readArtDraft().grid.colsCount, 30);
  const draft = { grid: { colsCount: 80, rowsCount: 40 }, strokes: [pixel(2, 1)] };
  api.saveArtDraft(draft);
  assert.equal(api.readArtDraft().grid.colsCount, 80);
  assert.equal(api.readArtDraft().grid.rowsCount, 40);
  assert.equal(api.readLegacyArt().strokes[0].c, 29);
});

test('snapshots retain the latest operation per pixel including erasure', () => {
  const { api } = setup();
  const snapshot = api.snapshotArt({ strokes: [
    { pxl: [pixel(1, 1), pixel(2, 2)] },
    { pxl: [pixel(1, 1, { r: null, g: null, b: null, a: null }, 'erase')] },
  ] }, { rowsCount: 50, colsCount: 70 });
  assert.equal(snapshot.strokes.length, 2);
  assert.equal(snapshot.strokes.find(item => item.c === 1).mode, 'erase');
  assert.equal(snapshot.grid.colsCount, 70);
});

test('named works and draft do not overwrite each other', () => {
  const { api } = setup();
  const draft = { grid: { rowsCount: 20, colsCount: 20 }, strokes: [pixel(1, 1)] };
  api.saveArtDraft(draft);
  const works = [
    { ...draft, id: 'a', name: 'first', updatedAt: 1 },
    { ...draft, grid: { rowsCount: 30, colsCount: 40 }, id: 'b', name: 'second', updatedAt: 2 },
  ];
  api.writeArtLibrary(works);
  assert.equal(api.readArtLibrary().length, 2);
  api.writeArtLibrary(api.readArtLibrary().filter(item => item.id !== 'a'));
  assert.equal(api.readArtLibrary()[0].id, 'b');
  assert.equal(api.readArtDraft().grid.colsCount, 20);
});

test('invalid saved data and write failures are reported without deleting old data', () => {
  const { storage, api } = setup();
  storage.setItem(`${key}/library`, '[{"id":"bad"}]');
  assert.throws(() => api.readArtLibrary(), /作品一覧/);
  assert.equal(storage.getItem(`${key}/library`), '[{"id":"bad"}]');
  storage.setItem(key, JSON.stringify([pixel(0, 0)]));
  storage.setItem = () => { throw new Error('quota'); };
  assert.throws(() => api.saveArtDraft({ grid: { rowsCount: 20, colsCount: 20 }, strokes: [] }), /quota/);
  assert.notEqual(storage.getItem(key), null);
});
