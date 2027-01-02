'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadAppModules } = require('./helpers/load-app');

function loadModels() {
  const { LibApp } = loadAppModules(['js/icons.js', 'js/models.js']);
  return LibApp.Models;
}

test('Models.normalizeBook normaliza formatos legados, meias estrelas e condição física', () => {
  const M = loadModels();

  const physical = M.normalizeBook({
    title: '  O Nome do Vento  ',
    author: ' Patrick Rothfuss ',
    formats: ['physical_paperback', 'digital_kindle', 'physical_hardcover'],
    rating: 4.6,
    arrivalCondition: 'like_new'
  });

  assert.equal(physical.title, 'O Nome do Vento');
  assert.equal(physical.author, 'Patrick Rothfuss');
  assert.deepEqual([...physical.formats], ['physical', 'ebook']);
  assert.equal(physical.rating, 4.5);
  assert.equal(physical.arrivalCondition, 'like_new');

  const digitalOnly = M.normalizeBook({
    title: 'Duna',
    author: 'Frank Herbert',
    formats: ['digital_epub'],
    arrivalCondition: 'new'
  });

  assert.deepEqual([...digitalOnly.formats], ['ebook']);
  assert.equal(digitalOnly.arrivalCondition, '');
});

test('Models.exportToCSV e importFromCSV preservam campos com quebras de linha e aspas', () => {
  const M = loadModels();
  const original = [
    M.normalizeBook({
      id: 'bk_1',
      title: 'Torto Arado',
      author: 'Itamar Vieira Junior',
      status: 'read',
      formats: ['physical', 'ebook'],
      pages: 264,
      rating: 5,
      favorite: true,
      synopsis: 'Linha 1 com "aspas", vírgula e ponto;vírgula.\nLinha 2 da sinopse.',
      notes: 'Nota 1\nNota 2 com "citação"',
      tags: ['nacional', 'favorito'],
      collections: ['Estante BR']
    }),
    M.normalizeBook({
      id: 'bk_2',
      title: 'A Hora da Estrela',
      author: 'Clarice Lispector',
      status: 'unread',
      formats: ['physical'],
      pages: 88
    })
  ];

  const csv = M.exportToCSV(original);
  const imported = M.importFromCSV(csv);

  assert.equal(imported.length, 2);
  assert.equal(imported[0].id, 'bk_1');
  assert.equal(imported[0].title, 'Torto Arado');
  assert.equal(imported[0].synopsis, original[0].synopsis);
  assert.equal(imported[0].notes, original[0].notes);
  assert.deepEqual([...imported[0].formats], ['physical', 'ebook']);
  assert.deepEqual([...imported[0].tags], ['nacional', 'favorito']);
  assert.equal(imported[0].favorite, true);
  assert.equal(imported[1].title, 'A Hora da Estrela');
});

test('Models.evaluateRaffleEligibility bloqueia continuações sem volume anterior lido', () => {
  const M = loadModels();
  const books = [
    M.normalizeBook({ id: 'v1', title: 'Livro 1', status: 'unread', seriesType: 'trilogy', seriesName: 'Mistborn', volumeNumber: 1 }),
    M.normalizeBook({ id: 'v2', title: 'Livro 2', status: 'unread', seriesType: 'trilogy', seriesName: 'Mistborn', volumeNumber: 2 }),
    M.normalizeBook({ id: 'v15', title: 'Novela 1.5', status: 'unread', seriesType: 'trilogy', seriesName: 'Mistborn', volumeNumber: 1.5 }),
    M.normalizeBook({ id: 's1', title: 'Avulso', status: 'unread', seriesType: 'standalone' })
  ];

  const res1 = M.evaluateRaffleEligibility(books);
  assert.deepEqual([...res1.eligible.map(b => b.id)].sort(), ['s1', 'v1']);
  assert.deepEqual([...res1.excluded.map(e => e.book.id)].sort(), ['v15', 'v2']);

  books[0].status = 'read';
  const res2 = M.evaluateRaffleEligibility(books);
  assert.deepEqual([...res2.eligible.map(b => b.id)].sort(), ['s1', 'v15', 'v2']);
  assert.equal(res2.excluded.length, 0);
});

test('Models.findPotentialDuplicates detecta títulos equivalentes sem acento e respeita excludeBookId', () => {
  const M = loadModels();
  const books = [
    M.normalizeBook({ id: 'a', title: 'A Memória da Água', author: 'Emmi Itäranta' }),
    M.normalizeBook({ id: 'b', title: 'Cem Anos de Solidão', author: 'Gabriel García Márquez' })
  ];

  assert.equal(M.findPotentialDuplicates('a memoria da agua', books).length, 1);
  assert.equal(M.findPotentialDuplicates('A Memória da Água', books, 'a').length, 0);
});

test('Models.getRainbowSortScore integra tons escuros em suas famílias de cor e agrupa claros/pretos puros', () => {
  const M = loadModels();
  const white = M.getRainbowSortScore('#dcd8d4');
  const red = M.getRainbowSortScore('#a61b1b');
  const greenLight = M.getRainbowSortScore('#14b876');
  const greenDark = M.getRainbowSortScore('#12301b');
  const blue = M.getRainbowSortScore('#1d4ed8');
  const black = M.getRainbowSortScore('#1b1915');

  // Claros antes das cores vivas
  assert.ok(white < red);
  // Verde-escuro integrado nos verdes (antes do azul e bem antes do preto puro)
  assert.ok(greenDark > red && greenDark < blue);
  assert.ok(greenLight < blue);
  // Preto puro isolado no final
  assert.ok(black > blue);
});

test('Models.groupSeries e resolveSeriesReadingStatus suportam exatamente 4 status de saga', () => {
  const M = loadModels();
  assert.deepEqual(
    [...M.SERIES_READING_STATUSES.map(s => s.id)],
    ['not_started', 'in_progress', 'completed', 'abandoned']
  );

  const books = [
    M.normalizeBook({ id: 'a1', title: 'S1 Vol 1', status: 'unread', seriesType: 'duology', seriesName: 'Alpha', volumeNumber: 1 }),
    M.normalizeBook({ id: 'b1', title: 'S2 Vol 1', status: 'read', seriesType: 'duology', seriesName: 'Beta', volumeNumber: 1 }),
    M.normalizeBook({ id: 'b2', title: 'S2 Vol 2', status: 'unread', seriesType: 'duology', seriesName: 'Beta', volumeNumber: 2 }),
    M.normalizeBook({ id: 'c1', title: 'S3 Vol 1', status: 'read', seriesType: 'duology', seriesName: 'Gamma', volumeNumber: 1 }),
    M.normalizeBook({ id: 'c2', title: 'S3 Vol 2', status: 'read', seriesType: 'duology', seriesName: 'Gamma', volumeNumber: 2 }),
    M.normalizeBook({ id: 'd1', title: 'S4 Vol 1', status: 'read', seriesType: 'trilogy', seriesName: 'Delta', volumeNumber: 1 })
  ];

  const meta = {
    delta: { abandoned: true },
    alpha: { readingStatus: 'in_progress' }
  };

  const groups = M.groupSeries(books, meta, 'reading');
  const byName = Object.fromEntries(groups.map(g => [g.name, g]));

  // Explícito prevalece sobre derivado
  assert.equal(byName.Alpha.readingStatus, 'in_progress');
  assert.equal(byName.Alpha.abandoned, false);
  // Derivado por progresso
  assert.equal(byName.Beta.readingStatus, 'in_progress');
  assert.equal(byName.Gamma.readingStatus, 'completed');
  // Legado abandoned=true vira 'abandoned'
  assert.equal(byName.Delta.readingStatus, 'abandoned');
  assert.equal(byName.Delta.abandoned, true);
  // Sem livros lidos sem meta explícita vira 'not_started'
  assert.equal(M.resolveSeriesReadingStatus({}, 0, 3), 'not_started');
});

test('Models.evaluateRaffleEligibility suporta fontes Quero Ler, Acervo+Quero Ler e Estantes Personalizadas', () => {
  const M = loadModels();
  const books = [
    M.normalizeBook({ id: 'u1', title: 'Nao Lido', status: 'unread' }),
    M.normalizeBook({ id: 'sd1', title: 'Quero Ler Vol 1', status: 'someday', seriesType: 'trilogy', seriesName: 'Saga Q', volumeNumber: 1 }),
    M.normalizeBook({ id: 'sd2', title: 'Quero Ler Vol 2', status: 'someday', seriesType: 'trilogy', seriesName: 'Saga Q', volumeNumber: 2 }),
    M.normalizeBook({ id: 'r1', title: 'Ja Lido', status: 'read' })
  ];

  const onlySomeday = M.evaluateRaffleEligibility(books, { source: 'someday' });
  assert.deepEqual([...onlySomeday.eligible.map(b => b.id)], ['sd1']);
  assert.deepEqual([...onlySomeday.excluded.map(e => e.book.id)], ['sd2']);

  const both = M.evaluateRaffleEligibility(books, { source: 'unread_and_someday' });
  assert.deepEqual([...both.eligible.map(b => b.id)].sort(), ['sd1', 'u1']);
});
