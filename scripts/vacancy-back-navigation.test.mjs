import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(path.join(root, name), 'utf8');
const ui = read('app-ui.js');
const vacancyV2 = read('app-vacancy-v2.js');
const taxonomy = read('profession-taxonomy.js');

function functionSource(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `Missing function ${name}`);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    if (source[i] === '}') depth -= 1;
    if (depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`Unclosed function ${name}`);
}

const sourceFolderBlock = vacancyV2.match(/var LABELS = \{([^}]+)\};/)?.[1] || '';
const sourceFolderTypes = [...sourceFolderBlock.matchAll(/([A-Za-z0-9_$]+)\s*:/g)].map((match) => match[1]);
const professionFolderTypes = [...taxonomy.matchAll(/\{ key: '([^']+)'/g)].map((match) => `profession:${match[1]}`);
const folderTypes = [...sourceFolderTypes, ...professionFolderTypes];

function makeFolderSnapshot(folder) {
  const activeScreen = { id: 'screen-allvacancies' };
  const vacancyScreen = { classList: { contains: (className) => className === 'active' } };
  const document = {
    querySelector: (selector) => selector === '.screen.active' ? activeScreen : null,
    querySelectorAll: () => [],
    getElementById: (id) => id === 'screen-allvacancies' ? vacancyScreen : null,
  };
  const build = new Function('document', 'allVacanciesFolder', `${functionSource(ui, 'saUiSnapshot')}; return saUiSnapshot();`);
  return build(document, folder);
}

function makeRestoreContext() {
  const screen = { classList: { add() {}, remove() {} }, setAttribute() {} };
  let renderCount = 0;
  const document = {
    querySelectorAll: (selector) => selector === '.screen' ? [screen] : [],
    getElementById: (id) => id === 'screen-allvacancies' ? screen : null,
  };
  const window = { renderAllVacanciesList: () => { renderCount += 1; } };
  const build = new Function('document', 'window', 'closeSiteMenu', 'allVacanciesFolder', `${functionSource(ui, 'saRestoreSnapshot')}; return { restore: saRestoreSnapshot, folder: () => allVacanciesFolder };`);
  const context = build(document, window, () => {}, null);
  return { ...context, renderCount: () => renderCount };
}

test('history snapshots preserve every source and profession folder identifier', () => {
  assert.ok(sourceFolderTypes.length > 0, 'source-folder labels should be available for coverage');
  assert.ok(professionFolderTypes.length > 0, 'profession taxonomy should be available for coverage');
  for (const folder of folderTypes) {
    const snapshot = makeFolderSnapshot(folder);
    assert.equal(snapshot.screen, 'screen-allvacancies');
    assert.equal(JSON.parse(JSON.stringify(snapshot)).vacancyFolder, folder, `history should serialize ${folder}`);
  }
});

test('popstate restoration reopens each folder and restores the overview as an empty folder state', () => {
  const context = makeRestoreContext();
  folderTypes.forEach((folder, index) => {
    context.restore({ screen: 'screen-allvacancies', vacancyFolder: folder });
    assert.equal(context.folder(), folder, `restore should reopen ${folder}`);
    assert.equal(context.renderCount(), index + 1, 'each restored state should rerender the vacancy view');
  });
  context.restore({ screen: 'screen-allvacancies', vacancyFolder: null });
  assert.equal(context.folder(), null, 'the parent history entry should restore the vacancy overview');
  assert.equal(context.renderCount(), folderTypes.length + 1);
});

test('folder opening records an overview parent and the vacancy list notifies history when its view changes', () => {
  assert.match(ui, /var openingVacancyFolder = next\.screen === 'screen-allvacancies' && !!next\.vacancyFolder && next\.vacancyFolder !== previous\.vacancyFolder/);
  assert.match(ui, /if \(openingVacancyFolder\) state\.saParentSnapshot = previous/);
  assert.match(ui, /observer\.observe\(vacancyList, \{ childList: true \}\)/);
  assert.match(ui, /window\.addEventListener\('popstate',[\s\S]*?saRestoreSnapshot\(event\.state\.saSnapshot\)/);

  const openFolder = functionSource(ui, 'openVacancyFolder');
  const overviewSync = openFolder.indexOf("window.dispatchEvent(new Event('sa-ui-history-sync'))");
  const folderAssignment = openFolder.indexOf('allVacanciesFolder = type');
  assert.ok(overviewSync >= 0 && overviewSync < folderAssignment, 'record the vacancy overview before the folder state');
});

test('the in-app Back button uses the overview history state for every vacancy folder', () => {
  const backSource = functionSource(ui, 'handleVacanciesBack');
  const createHandler = new Function('window', 'allVacanciesFolder', 'closeVacancyFolder', 'goBackFromDirectory', `${backSource}; return handleVacanciesBack;`);
  for (const folder of folderTypes) {
    let backCount = 0;
    let closeCount = 0;
    const state = {
      saUi: true,
      saSnapshot: { screen: 'screen-allvacancies', vacancyFolder: folder, cards: [] },
      saParentSnapshot: { screen: 'screen-allvacancies', vacancyFolder: null },
    };
    const handler = createHandler({ history: { state, back: () => { backCount += 1; } } }, folder, () => { closeCount += 1; }, () => {});
    handler();
    assert.equal(backCount, 1, `${folder} should navigate to its overview history entry`);
    assert.equal(closeCount, 0, `${folder} should not skip directly to Home`);
  }

  let closed = 0;
  const fallback = createHandler({ history: { state: null } }, 'profession:drivers', () => { closed += 1; }, () => {});
  fallback();
  assert.equal(closed, 1, 'close the folder directly when no managed history entry exists');
});
