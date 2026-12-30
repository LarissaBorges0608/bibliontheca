'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT_DIR, createMockLocalStorage, loadAppModules } = require('./helpers/load-app');

test('Storage.parseBackupPayload aceita backup v2 (data.books), legado (books) e array puro', () => {
  const { LibApp } = loadAppModules(['js/icons.js', 'js/models.js', 'js/challenges-bank.js', 'js/storage.js']);
  const Storage = LibApp.Storage;

  const v2 = Storage.parseBackupPayload(JSON.stringify({
    schemaVersion: 2,
    exportedAt: '2026-12-29T12:00:00.000Z',
    data: { books: [{ id: '1', title: 'Livro V2', author: 'Autor' }] }
  }));
  assert.equal(v2.ok, true);
  assert.equal(v2.summary.booksCount, 1);

  const legacy = Storage.parseBackupPayload(JSON.stringify({
    books: [{ id: '2', title: 'Livro Legado', author: 'Autor' }]
  }));
  assert.equal(legacy.ok, true);
  assert.equal(legacy.summary.booksCount, 1);

  const rawArray = Storage.parseBackupPayload(JSON.stringify([
    { id: '3', title: 'Livro Array', author: 'Autor' }
  ]));
  assert.equal(rawArray.ok, true);
  assert.equal(rawArray.summary.booksCount, 1);
});

test('Storage notifica erro de cota e faz rollback atômico se importFullBackup estourar localStorage', () => {
  const mockLs = createMockLocalStorage();
  const { LibApp } = loadAppModules(
    ['js/icons.js', 'js/models.js', 'js/challenges-bank.js', 'js/storage.js'],
    { localStorage: mockLs, console: { ...console, error() {} } }
  );
  const Storage = LibApp.Storage;

  const errors = [];
  Storage.onStorageError(e => errors.push(e));

  assert.equal(Storage.saveBooks([{ id: 'orig', title: 'Livro Original', author: 'A', formats: ['physical'] }]), true);

  // Força QuotaExceededError ao gravar autores no meio de um importFullBackup
  mockLs._setFailOnKey(Storage.KEYS.AUTHORS_META);
  const res = Storage.importFullBackup({
    data: {
      books: [{ id: 'new', title: 'Livro Novo', author: 'B', formats: ['physical'] }],
      authorsMeta: { b: { name: 'B' } }
    }
  });

  assert.equal(res, null);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].isQuota, true);

  // Garante rollback: o livro original continua intacto
  mockLs._setFailOnKey(null);
  const booksAfter = Storage.loadBooks();
  assert.equal(booksAfter.length, 1);
  assert.equal(booksAfter[0].id, 'orig');
});

test('AmazonImport.parseAmazonInput analisa links da Amazon, Skoob, ISBN e rejeita links curtos', () => {
  const { LibApp } = loadAppModules(['js/amazon-import.js']);
  const AI = LibApp.AmazonImport;

  const amz = AI.parseAmazonInput('https://www.amazon.com.br/Torto-Arado-Itamar-Vieira-Junior/dp/6580309318/ref=sr_1_1');
  assert.equal(amz.error, undefined);
  assert.equal(amz.isbn10, '6580309318');
  assert.equal(amz.isbn13, '9786580309313');
  assert.equal(amz.isAmazonBr, true);
  assert.match(amz.slugQuery, /Torto Arado/i);

  const skoob = AI.parseAmazonInput('https://www.skoob.com.br/torto-arado-11021459ed11030656.html');
  assert.equal(skoob.error, undefined);
  assert.equal(skoob.isSkoob, true);
  assert.equal(skoob.slugQuery, 'torto arado');

  const shortLink = AI.parseAmazonInput('https://a.co/d/abc1234');
  assert.equal(shortLink.isShortLink, true);
  assert.ok(shortLink.error);
});

test('GoodreadsSkoobImport lê CSV multilinha do Goodreads, JSON do Skoob e detecta duplicatas', () => {
  const { LibApp } = loadAppModules(['js/icons.js', 'js/models.js', 'js/goodreads-skoob-import.js']);
  const Imp = LibApp.GoodreadsSkoobImport;

  const grCsv = [
    'Book Id,Title,Author,ISBN13,My Rating,Publisher,Binding,Number of Pages,Year Published,Date Read,Date Added,Bookshelves,Exclusive Shelf,My Review',
    '1,"O Nome do Vento (A Crônica do Matador do Rei, #1)",Patrick Rothfuss,="9788599296493",5,Arqueiro,Paperback,656,2009,2024/03/15,2024/01/01,"favorites, fantasia",read,"Primeira linha<br/>Segunda linha\nTerceira linha"'
  ].join('\n');

  const parsedGr = Imp.parseFileContent(grCsv, 'goodreads_library_export.csv');
  assert.equal(parsedGr.ok, true);
  assert.equal(parsedGr.books.length, 1);
  assert.equal(parsedGr.books[0].title, 'O Nome do Vento');
  assert.equal(parsedGr.books[0].seriesName, 'A Crônica do Matador do Rei');
  assert.equal(parsedGr.books[0].volumeNumber, 1);
  assert.equal(parsedGr.books[0].status, 'read');
  assert.equal(parsedGr.books[0].favorite, true);
  assert.equal(parsedGr.books[0].isbn, '9788599296493');

  const skoobJson = JSON.stringify([
    {
      estante: '1',
      ranking: 4.5,
      favorito: 1,
      edicao: { titulo: 'Dom Casmurro', autor: 'Machado de Assis', isbn: '9788525406262', paginas: 256 }
    }
  ]);
  const parsedSkoob = Imp.parseFileContent(skoobJson, 'skoob.json');
  assert.equal(parsedSkoob.ok, true);
  assert.equal(parsedSkoob.books[0].status, 'read');
  assert.equal(parsedSkoob.books[0].rating, 4.5);

  const dupes = Imp.classifyDuplicates(parsedGr.books, [parsedGr.books[0]]);
  assert.equal(dupes.freshBooks.length, 0);
  assert.equal(dupes.duplicatePairs.length, 1);

  const estanteJson = JSON.stringify({
    schemaVersion: 3,
    annualReadingGoal: 20,
    books: [
      {
        title: 'O Nome do Vento',
        authors: 'Patrick Rothfuss',
        format: 'PHYSICAL',
        status: 'READ',
        halfStarRating: 4.5,
        isOwned: true,
        finishedAt: 20600
      },
      {
        title: 'Livro Emprestado',
        authors: 'Autor X',
        format: 'PHYSICAL',
        status: 'READ',
        isOwned: false
      },
      {
        title: 'Devoradores de Estrelas',
        authors: 'Andy Weir',
        format: 'AUDIOBOOK',
        status: 'READ',
        narrator: 'Ray Porter',
        totalDurationMinutes: 970
      }
    ]
  });
  const parsedEst = Imp.parseFileContent(estanteJson, 'estante-backup.json');
  assert.equal(parsedEst.ok, true);
  assert.equal(parsedEst.detectedSource, 'estante_json');
  assert.equal(parsedEst.books.length, 3);
  assert.equal(parsedEst.books[0].readDate, '2026-05-27');
  assert.equal(parsedEst.books[0].rating, 4.5);
  assert.deepEqual(Array.from(parsedEst.books[1].formats), ['borrowed']);
  assert.equal(parsedEst.books[2].audioNarrator, 'Ray Porter');
  assert.equal(parsedEst.books[2].audioDuration, '16h 10m');
});

test('sw.js e index.html mantêm versões sincronizadas de todos os scripts e CSS locais', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(ROOT_DIR, 'sw.js'), 'utf8');

  const htmlAssets = [...html.matchAll(/(?:src|href)="((?:js|css|vendor)\/[^"]+|favicon\.svg[^"]*)"/g)]
    .map(m => './' + m[1]);

  assert.ok(htmlAssets.length > 20, 'Deve encontrar os assets principais em index.html');
  for (const asset of htmlAssets) {
    assert.ok(sw.includes(`'${asset}'`), `Asset "${asset}" de index.html não está sincronizado em sw.js CORE_ASSETS`);
  }
});
