'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadAppModules } = require('./helpers/load-app');

function loadSyncEnv(mockSupabaseClient) {
  const extra = {};
  if (mockSupabaseClient) {
    extra.supabase = {
      createClient: () => mockSupabaseClient
    };
  }
  return loadAppModules(
    ['js/icons.js', 'js/models.js', 'js/challenges-bank.js', 'js/supabase-config.js', 'js/supabase-sync.js'],
    extra
  );
}

test('SupabaseSync preserva todos os campos do livro na ida e volta (buildRelationalRows -> assembleSnapshotFromTables)', () => {
  const { LibApp } = loadSyncEnv();
  const M = LibApp.Models;
  const Sync = LibApp.SupabaseSync;

  const fullBook = M.normalizeBook({
    id: 'bk_full',
    title: 'O Caminho dos Reis',
    author: 'Brandon Sanderson',
    publisher: 'Trama',
    year: 2022,
    isbn: '9786589132646',
    amazonUrl: 'https://www.amazon.com.br/dp/6589132645',
    synopsis: 'Sinopse completa em\nduas linhas.',
    status: 'loaned',
    formats: ['physical', 'audiobook'],
    location: 'Estante Sala 2',
    audioDuration: '45h 30m',
    audioListened: '12h 10m',
    audioNarrator: 'Michael Kramer',
    audioPlatform: 'Audible',
    pages: 1256,
    coverUrl: 'https://example.test/cover.jpg',
    spineColor: '#1d4ed8',
    genre: 'Fantasia',
    tags: ['alta-fantasia', 'tijolao'],
    language: 'Português',
    origin: 'international',
    country: 'Estados Unidos',
    seriesType: 'saga',
    seriesName: 'Os Relatos da Guerra das Tempestades',
    volumeNumber: 1.5,
    seriesTotalVolumes: 10,
    readingOrder: 2,
    publicationOrder: 3,
    recommendedOrder: 4,
    isSeriesExtra: true,
    extraLabel: 'Novela',
    universe: 'Cosmere',
    collections: ['Favoritos Épicos'],
    acquisitionDate: '2024-05-10',
    acquisitionSource: 'other',
    acquisitionSourceOther: 'Feira do Livro',
    giftFrom: 'Ana',
    tradeDetails: 'Troca no clube',
    arrivalCondition: 'like_new',
    price: 129.9,
    purchaseLocation: 'Bienal SP',
    readDate: '2025-01-20',
    readingSessions: [
      { id: 'rs_1', startDate: '2025-01-01', endDate: '2025-01-20', format: 'physical', rating: 4.5, notes: 'Primeira leitura' },
      { id: 'rs_2', startDate: '2026-06-01', endDate: '2026-06-18', format: 'audiobook', rating: 5, notes: 'Releitura em áudio' }
    ],
    readingMode: 'shared',
    readingPartners: ['Clube Cosmere'],
    specialEdition: true,
    favorite: true,
    autographed: true,
    rating: 4.5,
    loanedTo: 'Carlos',
    loanedDate: '2025-02-01',
    wishlistPriority: 'this_month',
    wishlistDesiredFormat: 'physical',
    somedayPriority: 'asap',
    forDeclutter: true,
    declutterType: 'both',
    declutterPrice: 95,
    declutterReservedTrade: true,
    notes: 'Anotações importantes',
    manualOrder: 3,
    createdAt: '2024-05-10T10:00:00.000Z'
  });

  const customShelves = [
    M.normalizeCustomShelf({ id: 'sh_vac', name: 'Para ler nas férias', description: 'Leituras leves', bookIds: ['bk_full'], sortOrder: 0, createdAt: '2026-01-01T00:00:00.000Z' }, 0)
  ];

  const seriesMeta = {
    stormlight: { displayName: 'Stormlight', readingStatus: 'in_progress', abandoned: false },
    legacyab: { displayName: 'Legacy', abandoned: true }
  };

  const rows = Sync.buildRelationalRows({ data: { books: [fullBook], customShelves, seriesMeta } }, 'user-123');
  assert.equal(rows.bookRows.length, 1);
  assert.equal(rows.loanRows.length, 1);
  assert.equal(rows.readingSessionRows.length, 2);
  assert.equal(rows.customShelfRows.length, 1);
  assert.equal(rows.extrasRow.series_meta.stormlight.readingStatus, 'in_progress');
  assert.equal(rows.extrasRow.series_meta.legacyab.readingStatus, 'abandoned');

  const assembled = Sync.assembleSnapshotFromTables({
    books: rows.bookRows,
    authors: rows.authorRows,
    loans: rows.loanRows,
    goals: rows.goalRows,
    challenges: rows.challengeRows,
    bingo: rows.bingoRows,
    readingSessions: rows.readingSessionRows,
    customShelves: rows.customShelfRows,
    extras: rows.extrasRow
  });

  const restored = assembled.data.books[0];
  assert.deepEqual(restored, fullBook);
  assert.equal(assembled.data.customShelves.length, 1);
  assert.equal(assembled.data.customShelves[0].name, 'Para ler nas férias');
  assert.deepEqual(Array.from(assembled.data.customShelves[0].bookIds), ['bk_full']);
  assert.equal(assembled.data.seriesMeta.stormlight.readingStatus, 'in_progress');
  assert.equal(assembled.data.seriesMeta.legacyab.readingStatus, 'abandoned');
});

test('SupabaseSync mantém compatibilidade retroativa com registros legados da nuvem', () => {
  const { LibApp } = loadSyncEnv();
  const Sync = LibApp.SupabaseSync;

  const legacyRow = {
    id: 'bk_legacy',
    title: 'Dom Casmurro',
    author: 'Machado de Assis',
    formats: ['physical_paperback'],
    acquisition_source: 'gift',
    acquisition_source_detail: 'Sebo Central',
    acquisition_condition: 'used_marks',
    gifted_by: 'Maria',
    extra_data: {
      seriesTotal: 4,
      declutterTradeReserved: true
    }
  };

  const assembled = Sync.assembleSnapshotFromTables({ books: [legacyRow] });
  const book = assembled.data.books[0];

  assert.equal(book.acquisitionSourceOther, 'Sebo Central');
  assert.equal(book.arrivalCondition, 'used_marks');
  assert.equal(book.giftFrom, 'Maria');
  assert.equal(book.seriesTotalVolumes, 4);
  assert.equal(book.declutterReservedTrade, true);
});

test('SupabaseSync.pushSnapshot serializa pushes concorrentes sem sobreposição e pagina >1000 livros no pullSnapshot', async () => {
  const db = new Map();
  let activeUpserts = 0;
  let maxConcurrentBookUpserts = 0;

  function makeTableApi(tableName) {
    if (!db.has(tableName)) db.set(tableName, []);
    return {
      async upsert(rows) {
        const list = Array.isArray(rows) ? rows : [rows];
        if (tableName === 'books') {
          activeUpserts += 1;
          maxConcurrentBookUpserts = Math.max(maxConcurrentBookUpserts, activeUpserts);
          await new Promise(r => setTimeout(r, 25));
          activeUpserts -= 1;
        }
        const pk = tableName === 'authors' ? 'author_key'
          : tableName === 'loans' ? 'book_id'
          : tableName === 'literary_challenges' ? 'challenge_key'
          : tableName === 'bingo_boards' ? 'cycle_year'
          : tableName === 'library_extras' ? 'user_id'
          : 'id';
        const cur = db.get(tableName);
        for (const item of list) {
          const idx = cur.findIndex(r => String(r[pk]) === String(item[pk]) && r.user_id === item.user_id);
          if (idx >= 0) cur[idx] = { ...item };
          else cur.push({ ...item });
        }
        return { error: null };
      },
      select() {
        const api = {
          _userId: null,
          _range: null,
          eq(col, val) {
            if (col === 'user_id') api._userId = val;
            return api;
          },
          range(from, to) {
            api._range = [from, to];
            return api;
          },
          async maybeSingle() {
            const items = db.get(tableName).filter(r => r.user_id === api._userId);
            return { data: items[0] || null, error: null };
          },
          then(resolve) {
            let items = db.get(tableName).filter(r => r.user_id === api._userId);
            if (api._range) {
              items = items.slice(api._range[0], api._range[1] + 1);
            } else {
              items = items.slice(0, 1000);
            }
            resolve({ data: items, error: null });
          }
        };
        return api;
      },
      delete() {
        const api = {
          _userId: null,
          eq(col, val) {
            if (col === 'user_id') api._userId = val;
            return api;
          },
          async in(pkCol, ids) {
            const idSet = new Set(ids.map(String));
            const next = db.get(tableName).filter(r => !(r.user_id === api._userId && idSet.has(String(r[pkCol]))));
            db.set(tableName, next);
            return { error: null };
          }
        };
        return api;
      }
    };
  }

  const mockClient = {
    auth: {
      async getSession() {
        return { data: { session: { user: { id: 'uid-1', email: 'leitor@example.test' } } } };
      },
      onAuthStateChange() {}
    },
    from: makeTableApi
  };

  const { LibApp } = loadSyncEnv(mockClient);
  const Sync = LibApp.SupabaseSync;
  await Sync.initSession();

  // Dispara dois pushes concorrentes: o segundo adiciona bk_2 e não pode ser perdido pelo primeiro
  const snap1 = { data: { books: [{ id: 'bk_1', title: 'Primeiro', author: 'A', formats: ['physical'] }] } };
  const snap2 = {
    data: {
      books: [
        { id: 'bk_1', title: 'Primeiro', author: 'A', formats: ['physical'] },
        { id: 'bk_2', title: 'Segundo', author: 'B', formats: ['ebook'] }
      ]
    }
  };

  const [r1, r2] = await Promise.all([Sync.pushSnapshot(snap1), Sync.pushSnapshot(snap2)]);
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  assert.equal(maxConcurrentBookUpserts, 1);
  assert.deepEqual(db.get('books').map(r => r.id).sort(), ['bk_1', 'bk_2']);

  // Testa paginação acima de 1000 livros no pullSnapshot
  const bigBooks = Array.from({ length: 1205 }, (_, i) => ({
    id: `bk_${i}`,
    title: `Livro ${i}`,
    author: 'Autor',
    formats: ['physical'],
    manualOrder: i
  }));
  const pushBig = await Sync.pushSnapshot({ data: { books: bigBooks } });
  assert.equal(pushBig.ok, true);

  const pulled = await Sync.pullSnapshot();
  assert.equal(pulled.ok, true);
  assert.equal(pulled.payload.data.books.length, 1205);
});

test('SupabaseSync.SCHEMA_SQL inclui triggers de updated_at e índices de performance', () => {
  const { LibApp } = loadSyncEnv();
  const sql = LibApp.SupabaseSync.SCHEMA_SQL;
  for (const trigger of [
    'trg_books_updated_at',
    'trg_authors_updated_at',
    'trg_loans_updated_at',
    'trg_annual_goals_updated_at',
    'trg_literary_challenges_updated_at',
    'trg_bingo_boards_updated_at',
    'trg_library_extras_updated_at',
    'trg_reading_sessions_updated_at',
    'trg_custom_shelves_updated_at'
  ]) {
    assert.ok(sql.includes(trigger), `Trigger ausente no SCHEMA_SQL: ${trigger}`);
  }
  assert.ok(sql.includes('idx_books_user_space'));
  assert.ok(sql.includes('idx_challenges_user_type_year'));
  assert.ok(sql.includes('idx_reading_sessions_user_book'));
  assert.ok(sql.includes('idx_custom_shelves_user_order'));
});
