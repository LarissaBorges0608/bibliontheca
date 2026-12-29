/* ============================================================
   ÍNDICE — Checklist Base de Desafios de 1 Livro (190 itens / 11 categorias)
   + Desafios personalizados do usuário, progresso e destaques fixados
   ============================================================ */
window.LibApp = window.LibApp || {};

window.LibApp.ChallengesBank = (function () {
  const BASE_CATEGORIES = [
    'Estética, Capas e Lombadas',
    'Estrutura, Tamanho e Formato',
    'Origem, Autores e Representatividade',
    'Tempo, Épocas e Publicação',
    'Sagas, Desencalha e Acervo',
    'Títulos (Estrutura e Palavras)',
    'Cenários & Ambientações',
    'Gêneros Literários',
    'Temas & Elementos da História',
    'Recomendações, Adaptações e Curiosidades',
    'Fora da Caixinha / Aleatórios'
  ];

  const RAW_BY_CATEGORY = [
    [
      'Estética, Capas e Lombadas',
      [
        'Um livro com capa preta.',
        'Um livro com capa vermelha ou bordô.',
        'Um livro com capa verde-musgo ou esmeralda.',
        'Um livro com capa azul-marinho ou estrelada.',
        'Um livro com capa branca ou marfim.',
        'Um livro com capa amarela ou dourada.',
        'Um livro com capa roxa ou lilás.',
        'Um livro com capa rosa.',
        'Um livro com capa laranja.',
        'Um livro com uma cor que você quase não tem na estante.',
        'Um livro com detalhes em foil (dourado, prateado ou metalizado) na capa.',
        'Um livro com uma pessoa de costas na capa.',
        'Um livro com uma ilustração de planta, flor ou árvore na capa.',
        'Um livro com um animal na capa.',
        'Um livro com um objeto antigo (chave, relógio, adaga, carta) na capa.',
        'Um livro com uma casa, castelo ou mansão na capa.',
        'Um livro com lua, sol ou estrelas na capa.',
        'Um livro com uma fonte de letra cursiva ou serifada bem ornamentada na capa.',
        'Um livro que você comprou (ou salvou na wishlist) puramente pela capa.',
        'Um livro com uma capa que você acha feia, mas dizem que a história é incrível.'
      ]
    ],
    [
      'Estrutura, Tamanho e Formato',
      [
        'Um "tijolão" com mais de 500 páginas.',
        'Um livro épico com mais de 700 páginas.',
        'Um livro curtinho (menos de 150 páginas) para ler em uma sentada.',
        'Uma novela literária (entre 100 e 200 páginas).',
        'Uma coletânea de contos ou crônicas.',
        'Um livro de poesia.',
        'Um livro em formato epistolar (contado por cartas, diários ou e-mails).',
        'Um livro com capítulos alternados entre dois ou mais pontos de vista (POV).',
        'Um livro narrado em primeira pessoa por um narrador não confiável.',
        'Um livro narrado em segunda pessoa ("você").',
        'Um livro que contenha um mapa nas primeiras páginas.',
        'Um livro com ilustrações internas.',
        'Um livro com notas de rodapé importantes ou divertidas.',
        'Um livro que tenha um glossário ou apêndice no final.',
        'Um livro com linha do tempo não linear (idas e vindas no passado e presente).',
        'Um livro em capa dura (ou edição especial de colecionador).',
        'Um livro em formato digital (eBook/Kindle).',
        'Um audiolivro.',
        'Um quadrinho, HQ, mangá ou graphic novel.',
        'Um livro único (standalone) — sem continuação.'
      ]
    ],
    [
      'Origem, Autores e Representatividade',
      [
        'Um livro de um autor ou autora brasileira.',
        'Um livro de um autor do seu próprio estado (Minas Gerais).',
        'Um livro de um autor de outro país da América Latina.',
        'Um livro de um autor asiático (Japão, Coreia, China, etc.).',
        'Um livro de um autor africano.',
        'Um livro de um autor europeu (fora do Reino Unido).',
        'Um livro de um autor do Oriente Médio.',
        'Um livro de um autor indígena.',
        'Um livro de um autor que você nunca leu nada antes.',
        'Um livro de um autor que você já ama.',
        'Um livro escrito por uma mulher.',
        'Um livro escrito por um autor LGBTQIA+.',
        'Um livro escrito por dois ou mais autores em coautoria.',
        'Um livro de um autor que usa pseudônimo.',
        'Um livro traduzido originalmente de um idioma diferente do inglês.',
        'Um livro de um autor que nasceu no mesmo mês que você.',
        'Um livro de um autor que já faleceu.',
        'Um livro de estreia (debut novel) de um autor.',
        'Um livro de um autor premiado (Nobel, Pulitzer, Booker, Jabuti ou Prêmio Camões).',
        'Um livro que se passa em um país que você sonha em visitar.'
      ]
    ],
    [
      'Tempo, Épocas e Publicação',
      [
        'Um clássico publicado antes de 1900.',
        'Um clássico do século XX (1901–1999).',
        'Um livro publicado na década em que você nasceu.',
        'Um livro publicado no exato ano do seu nascimento.',
        'Um livro publicado há mais de 100 anos.',
        'Um lançamento do ano atual.',
        'Um lançamento do ano passado que você ainda não leu.',
        'Um livro que se passa na Antiguidade ou Idade Média.',
        'Um livro que se passa na Era Vitoriana (século XIX).',
        'Um livro que se passa nos anos 1920 ou 1950.',
        'Um livro que se passa no futuro (distopia ou ficção científica).',
        'Um livro cuja história acontece inteira em um único dia (24 horas).',
        'Um livro cuja história abrange várias gerações de uma mesma família.',
        'Um livro que se passa no inverno ou na neve.',
        'Um livro que se passa no verão ou na praia.',
        'Um livro com clima de outono (perfeito para ler com café/chá).',
        'Um livro que se passa durante o Natal ou fim de ano.',
        'Um livro que se passa no Halloween / Dia das Bruxas.'
      ]
    ],
    [
      'Sagas, Desencalha e Acervo',
      [
        'O livro mais antigo parado na sua estante física (maior tempo sem ler).',
        'O último livro que entrou para o seu acervo.',
        'Um livro que você ganhou de presente.',
        'Um livro que você comprou em um sebo ou seminovo.',
        'O primeiro volume de uma saga ou trilogia que você nunca começou.',
        'O último volume de uma saga para finalmente concluí-la.',
        'Uma novela extra (.5) de uma saga que você já leu.',
        'Uma releitura de um livro favorito de anos atrás.',
        'Um livro que você abandonou no passado e quer dar uma segunda chance.',
        'Um livro emprestado de um amigo ou familiar.',
        'Um livro lido em leitura conjunta (com o José ou em grupo).',
        'Um livro que estava na sua Wishlist há mais de um ano.',
        'Um livro de um autor do qual você já tem outro volume na estante.',
        'Um livro que você escolheu usando o Pote de Sorteio do app.',
        'Um livro que você tem em dois formatos (ex.: físico e digital).',
        'Um livro de uma duologia que você ainda não começou.',
        'Um livro de um gênero que você quase nunca lê.'
      ]
    ],
    [
      'Títulos (Estrutura e Palavras)',
      [
        'Um livro com apenas uma palavra no título.',
        'Um livro com um título muito longo (6 palavras ou mais).',
        'Um livro com um número no título.',
        'Um livro com uma cor no título.',
        'Um livro com um nome próprio de pessoa no título.',
        'Um livro com um verbo no título.',
        'Um livro com uma pergunta no título.',
        'Um livro com a palavra "noite", "sombra", "lua" ou "estrela" no título.',
        'Um livro com a palavra "sangue", "fogo", "gelo" ou "cinzas" no título.',
        'Um livro com a palavra "casa", "palácio", "castelo" ou "biblioteca" no título.',
        'Um livro com uma estação do ano (primavera, verão, outono, inverno) no título.',
        'Um livro com um dia da semana ou mês no título.',
        'Um livro cujo título tem a mesma letra inicial do seu nome.',
        'Um livro com um título que difere bastante do título original em inglês/outro idioma.',
        'Um livro com uma planta, flor ou fruta no título.'
      ]
    ],
    [
      'Cenários & Ambientações',
      [
        'Um livro que se passa em uma cidade pequena onde todo mundo se conhece.',
        'Um livro que se passa em uma metrópole movimentada (ex.: Nova York, Londres, Tóquio ou São Paulo).',
        'Um livro ambientado em uma ilha isolada ou perto do mar.',
        'Um livro que se passa em uma viagem de estrada (road trip), trem ou navio.',
        'Um livro que se passa em uma cafeteria, padaria ou restaurante.',
        'Um livro que se passa em uma fazenda, sítio ou no meio do campo.',
        'Um livro que se passa na floresta, montanha ou em meio à natureza selvagem.',
        'Um livro ambientado em um hotel, pousada ou mansão isolada.',
        'Um livro que se passa em uma universidade, colégio ou ambiente acadêmico.',
        'Um livro que se passa em uma biblioteca, livraria ou sebo.',
        'Um livro ambientado em um ambiente de trabalho (escritório, hospital, estúdio, redação).',
        'Um livro que se passa em um teatro, museu, galeria de arte ou bastidores de um filme.',
        'Um livro que se passa em um reino ou mundo totalmente inventado.',
        'Um livro ambientado no espaço, em outro planeta ou em uma estação espacial.',
        'Um livro que se passa em um deserto ou em uma região extremamente gelada.'
      ]
    ],
    [
      'Gêneros Literários',
      [
        'Um romance contemporâneo ou comédia romântica.',
        'Um romance histórico.',
        'Uma fantasia (alta fantasia, urbana ou sombria).',
        'Uma ficção científica (sci-fi) ou distopia.',
        'Um suspense psicológico ou thriller.',
        'Um livro de mistério ou investigação policial.',
        'Um cozy mystery (mistério aconchegante/leve).',
        'Um livro de terror, horror cósmico ou sobrenatural.',
        'Uma ficção literária / drama contemporâneo.',
        'Um livro de realismo mágico.',
        'Um clássico da literatura mundial ou brasileira.',
        'Uma aventura ou ficção de ação.',
        'Um livro de não ficção (ciência, história, psicologia ou atualidades).',
        'Uma biografia, autobiografia ou livro de memórias (memoir).',
        'Uma coletânea de humor, crônicas ou sátira.'
      ]
    ],
    [
      'Temas & Elementos da História',
      [
        'Um livro que envolve uma sociedade secreta ou culto misterioso.',
        'Um livro com um assassinato ou mistério em "ambiente fechado" (ex.: mansão isolada, trem, ilha).',
        'Um livro baseado em mitologia (grega, nórdica, egípcia, brasileira, etc.).',
        'Um livro que seja uma releitura (retelling) de um conto de fadas ou clássico.',
        'Um livro com dragões, fadas ou criaturas mágicas.',
        'Um livro sobre fantasmas, casas mal-assombradas ou sobrenatural leve.',
        'Um livro com uma grande reviravolta (plot twist).',
        'Um livro em que a comida ou a culinária tem um papel importante.',
        'Um livro com protagonistas irmãos ou foco em laços familiares.',
        'Um livro sobre amizade profunda ou grupo de amigos (found family).',
        'Um livro com inimigos que se tornam amantes (enemies to lovers).',
        'Um livro com um protagonista cientista, botânico, historiador ou pesquisador.',
        'Um livro em que um livro (ou manuscrito antigo) é parte central do mistério.',
        'Um livro sobre arte, pintura, música ou teatro.',
        'Um livro com viagem no tempo.'
      ]
    ],
    [
      'Recomendações, Adaptações e Curiosidades',
      [
        'Um livro que vai ganhar (ou já ganhou) filme ou série.',
        'Um livro que você leu depois de já ter visto a adaptação.',
        'Um livro indicado por um amigo próximo.',
        'Um livro que você viu muito no BookTok / Bookstagram / BookTube (hype).',
        'Um livro pouco conhecido (menos de 1.000 avaliações no Goodreads/Skoob).',
        'Um livro que fez todo mundo chorar (famoso por ser emocionante).',
        'Um livro de não ficção sobre um assunto que você ama.',
        'Uma biografia ou livro de memórias (memoir).',
        'Um livro com final agridoce ou em aberto.',
        'Um livro que te tire completamente da sua zona de conforto.'
      ]
    ],
    [
      'Fora da Caixinha / Aleatórios',
      [
        'Peça para alguém da sua família escolher o seu próximo livro na sua estante (só pela capa ou título, sem dar dicas).',
        'Peça para um amigo mandar um número de 1 a 50 e leia o livro correspondente na sua lista de desejos ou estante.',
        'Pesquise uma palavra aleatória na Amazon (ou Kindle Unlimited) e leia o primeiro livro de ficção que aparecer.',
        'Feche os olhos, ande até a estante (ou role sua biblioteca digital rápido) e pare o dedo: esse é o livro.',
        'Leia um livro sem ler a sinopse antes (só pela capa, título ou recomendação cega).',
        'Abra o aplicativo de música no modo aleatório e escolha um livro cuja capa ou vibe combine com a primeira música que tocar.',
        'Pergunte para alguém (sem contexto): "me diz uma cor". Leia um livro cuja capa seja principalmente dessa cor.',
        'Escolha um livro em que o sobrenome do autor comece com a última letra do seu nome.',
        'Leia um livro que alguém abandonou, criticou ou disse que "não gostou muito" (para tirar a prova).',
        'Leia um livro que esteja disponível no Kindle Unlimited e tenha menos de 50 avaliações na Amazon.',
        'Use o sorteio de um "livro às cegas" (ou peça para alguém embrulhar um livro seu e escrever 3 pistas).',
        'Leia o livro que está mais próximo da cor do seu celular, da sua roupa atual ou de uma planta da sua casa.',
        'Leia um livro cuja capa você nunca reparou direito ou que está escondido atrás de outros.',
        'Deixe o José escolher um livro seu (ou da wishlist) com base apenas no que ele acha que combina com você.',
        'Entre em uma livraria ou sebo e compre/escolha o primeiro livro com menos de R$ 20 (ou o primeiro em promoção) que chamar sua atenção.',
        'Pesquise o seu mês de nascimento + a palavra "livro" no Google/Amazon e leia o primeiro resultado que te interessar.',
        'Leia um livro cujo título forme uma frase que parece um conselho ou uma fofoca.',
        'Abra o primeiro livro que encontrar na sua estante na página 17, leia a primeira frase e decida ler o livro inteiro a partir dali.',
        'Peça para alguém escolher uma página aleatória de um livro seu: se a frase for intrigante, você lê o livro.',
        'Leia um livro de um gênero que você jura que não gosta.',
        'Leia o livro com a nota média mais baixa da sua lista de desejos ou da sua estante.',
        'Leia um livro que tenha um número exato de letras no título igual à sua idade (ou um número bem parecido).',
        'Escolha um livro baseado no último filme ou série que você assistiu (mesma vibe, época ou cenário).',
        'Leia um livro cujo autor tenha o mesmo primeiro nome de alguém que você conhece bem.',
        'Leia um livro que você baixou/comprou numa promoção maluca e nem lembra sobre o que é.'
      ]
    ]
  ];

  const BASE_ITEMS = [];
  let seq = 1;
  RAW_BY_CATEGORY.forEach(([category, titles]) => {
    titles.forEach(title => {
      BASE_ITEMS.push({
        id: 'chk_' + seq,
        number: seq,
        title,
        category,
        isCustom: false
      });
      seq++;
    });
  });

  function defaultState() {
    return {
      customItems: [],
      progress: {},   // { [itemId]: { completed: boolean, linkedBookId: string, completedAt: string } }
      pinnedIds: []   // Desafios destacados no topo do checklist
    };
  }

  function migrateLegacyCategory(category, title) {
    const rawCat = String(category || '').trim();
    if (!/vibe\s*dark\s*academia/i.test(rawCat)) return rawCat;
    const t = String(title || '').toLowerCase();
    if (/universidade|colégio|biblioteca|livraria|cidade|ilha|hotel|mansão|floresta|espaço|mundo|deserto|cafeteria|fazenda|teatro/.test(t)) {
      return 'Cenários & Ambientações';
    }
    if (/romance|fantasia|ficção|suspense|mistério|terror|clássico|aventura|biografia|humor/.test(t)) {
      return 'Gêneros Literários';
    }
    return 'Temas & Elementos da História';
  }

  function normalizeState(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const baseTitlesSet = new Set(BASE_ITEMS.map(b => b.title.toLowerCase()));
    const seenCustomTitles = new Set();

    const customItems = Array.isArray(src.customItems)
      ? src.customItems
          .filter(it => it && it.title && it.category)
          .map(it => {
            const title = String(it.title).trim();
            const category = migrateLegacyCategory(it.category, title);
            return {
              id: String(it.id || ('cbank_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6))),
              title,
              category,
              isCustom: true,
              createdAt: it.createdAt || new Date().toISOString()
            };
          })
          .filter(it => {
            const key = it.title.toLowerCase();
            if (baseTitlesSet.has(key) || seenCustomTitles.has(key)) return false;
            seenCustomTitles.add(key);
            return true;
          })
      : [];

    const progress = {};
    if (src.progress && typeof src.progress === 'object') {
      Object.entries(src.progress).forEach(([id, entry]) => {
        if (!entry || typeof entry !== 'object') return;
        progress[id] = {
          completed: Boolean(entry.completed),
          linkedBookId: entry.linkedBookId ? String(entry.linkedBookId) : '',
          completedAt: entry.completedAt || ''
        };
      });
    }

    const pinnedSet = new Set(Array.isArray(src.pinnedIds) ? src.pinnedIds.map(String) : []);

    // Migração suave de dados anteriores (accepted -> progress/pinnedIds)
    if (Array.isArray(src.accepted) && src.accepted.length > 0) {
      src.accepted.forEach(acc => {
        if (!acc || !acc.title) return;
        const match = BASE_ITEMS.find(b => b.title.toLowerCase() === acc.title.toLowerCase())
          || customItems.find(c => c.id === acc.bankId || c.title.toLowerCase() === acc.title.toLowerCase());
        if (!match) return;
        if (!progress[match.id]) {
          progress[match.id] = {
            completed: acc.status === 'completed',
            linkedBookId: Array.isArray(acc.linkedBookIds) && acc.linkedBookIds[0] ? acc.linkedBookIds[0] : '',
            completedAt: acc.completedAt || ''
          };
        }
        if (acc.status !== 'completed') pinnedSet.add(match.id);
      });
    }

    return {
      customItems,
      progress,
      pinnedIds: [...pinnedSet]
    };
  }

  function getAllItems(bankState) {
    const norm = normalizeState(bankState);
    return [...BASE_ITEMS, ...norm.customItems];
  }

  function getAllCategories(bankState) {
    const set = new Set(BASE_CATEGORIES);
    getAllItems(bankState).forEach(it => {
      if (it.category) set.add(it.category);
    });
    return [...set];
  }

  function getItemProgress(bankState, itemId) {
    const p = bankState && bankState.progress && bankState.progress[itemId];
    return p || { completed: false, linkedBookId: '', completedAt: '' };
  }

  // Sorteio exclusivo entre desafios de 1 livro que AINDA NÃO foram concluídos no checklist
  function getAvailableForRaffle(bankState, selectedCategories) {
    const norm = normalizeState(bankState);
    const all = getAllItems(norm);
    const catSet = Array.isArray(selectedCategories) && selectedCategories.length > 0
      ? new Set(selectedCategories)
      : null;

    return all.filter(item => {
      const p = norm.progress[item.id];
      if (p && p.completed) return false;
      if (catSet && !catSet.has(item.category)) return false;
      return true;
    });
  }

  return {
    BASE_CATEGORIES,
    BASE_ITEMS,
    defaultState,
    normalizeState,
    getAllItems,
    getAllCategories,
    getItemProgress,
    getAvailableForRaffle
  };
})();
