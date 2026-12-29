/* ============================================================
   ÍNDICE — Banco Interno de 150 Desafios Literários + Personalizados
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
    'Cenários, Vibe Dark Academia e Temas',
    'Recomendações, Adaptações e Curiosidades',
    'Experiências & Rituais de Leitura'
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
        'Um livro de um autor que você já ama (para reler ou completar a obra dele).',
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
        'Um lançamento do ano passado que você ainda não conseguiu ler.',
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
        'Um livro com o qual você já tem outro volume do mesmo autor na estante.',
        'Um livro que você escolheu usando o Pote de Sorteio do app.',
        'Um livro que você tem em dois formatos (ex.: físico e digital).',
        'Uma duologia inteira no mesmo mês.',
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
      'Cenários, Vibe Dark Academia e Temas',
      [
        'Um livro ambientado em uma universidade, colégio interno ou academia secreta (Dark Academia).',
        'Um livro que se passa dentro ou ao redor de uma biblioteca ou livraria.',
        'Um livro que envolve uma sociedade secreta ou culto misterioso.',
        'Um livro com um assassinato ou mistério em "ambiente fechado" (ex.: mansão isolada, trem, ilha).',
        'Um livro de realismo mágico ou fantasia urbana.',
        'Um livro baseado em mitologia (grega, nórdica, egípcia, brasileira, etc.).',
        'Um livro que seja uma releitura (retelling) de um conto de fadas ou clássico.',
        'Um livro com dragões, fadas ou criaturas mágicas.',
        'Um livro sobre fantasmas, casas mal-assombradas ou sobrenatural leve.',
        'Um livro de suspense psicológico com uma grande reviravolta (plot twist).',
        'Um livro que se passa em uma cidade real que você conhece.',
        'Um livro que se passa em um mundo totalmente inventado.',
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
      'Experiências & Rituais de Leitura',
      [
        'Um livro lido em um dia de chuva acompanhado de chá ou café.',
        'Um livro em que você faz marcações, grifos ou anotações nas margens.',
        'Um livro que você escolhe sem ler a sinopse antes.',
        'Um livro lido no idioma original (ou em outro idioma que você estuda).',
        'Um livro cujo prólogo ou primeira frase te fisgou imediatamente.',
        'Um livro lido durante uma viagem, feriado ou fim de semana fora.',
        'Um livro que você começa e termina no mesmo fim de semana.',
        'Um livro de uma editora independente ou pequena que você admira.',
        'Um livro que conversa com outro livro que você leu recentemente.',
        'Um livro para ler à luz de abajur antes de dormir.'
      ]
    ]
  ];

  const BASE_ITEMS = [];
  let seq = 1;
  RAW_BY_CATEGORY.forEach(([category, titles]) => {
    titles.forEach(title => {
      BASE_ITEMS.push({
        id: 'bank_' + seq,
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
      accepted: []
    };
  }

  function normalizeState(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const customItems = Array.isArray(src.customItems)
      ? src.customItems
          .filter(it => it && it.title && it.category)
          .map(it => ({
            id: String(it.id || ('cbank_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6))),
            title: String(it.title).trim(),
            category: String(it.category).trim(),
            isCustom: true,
            createdAt: it.createdAt || new Date().toISOString()
          }))
      : [];

    const accepted = Array.isArray(src.accepted)
      ? src.accepted
          .filter(a => a && a.title)
          .map(a => ({
            id: String(a.id || ('acc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6))),
            bankId: a.bankId ? String(a.bankId) : null,
            title: String(a.title).trim(),
            category: String(a.category || 'Personalizado').trim(),
            status: a.status === 'completed' ? 'completed' : 'active',
            linkedBookIds: Array.isArray(a.linkedBookIds) ? [...new Set(a.linkedBookIds)] : [],
            durationType: a.durationType || 'continuous',
            deadlineDate: a.deadlineDate || '',
            acceptedAt: a.acceptedAt || new Date().toISOString(),
            completedAt: a.completedAt || ''
          }))
      : [];

    return { customItems, accepted };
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

  function getAcceptedByBankId(bankState) {
    const norm = normalizeState(bankState);
    const map = new Map();
    norm.accepted.forEach(a => {
      if (a.bankId) map.set(a.bankId, a);
    });
    return map;
  }

  // Retorna desafios do banco disponíveis para sorteio (exclui já ativos ou concluídos)
  function getAvailableForRaffle(bankState, selectedCategories) {
    const all = getAllItems(bankState);
    const taken = getAcceptedByBankId(bankState);
    const catSet = Array.isArray(selectedCategories) && selectedCategories.length > 0
      ? new Set(selectedCategories)
      : null;

    return all.filter(item => {
      if (taken.has(item.id)) return false;
      if (catSet && !catSet.has(item.category)) return false;
      return true;
    });
  }

  function formatAcceptedDeadline(acc) {
    const M = window.LibApp.Models;
    if (!acc) return 'Sem prazo';
    switch (acc.durationType) {
      case 'recurring_annual':
        return 'Recorrente anual';
      case 'recurring_monthly':
        return 'Recorrente mensal';
      case 'recurring_semestral':
        return 'Recorrente semestral';
      case 'specific_dates':
        return acc.deadlineDate ? `Até ${M.formatDateBR(acc.deadlineDate)}` : 'Prazo específico';
      default:
        return 'Sem prazo';
    }
  }

  return {
    BASE_CATEGORIES,
    BASE_ITEMS,
    defaultState,
    normalizeState,
    getAllItems,
    getAllCategories,
    getAcceptedByBankId,
    getAvailableForRaffle,
    formatAcceptedDeadline
  };
})();
