# Bibliotheca — Gerenciador de Biblioteca Pessoal

Aplicativo web responsivo de **Catálogo de Acervo, Estante Visual Interativa e Estatísticas da Biblioteca** (estética moderna / Dark Academia), focado 100% na organização da coleção — livros físicos, digitais (PDF, EPUB, Kindle/MOBI) e audiolivros.

## Principais Recursos

- **Estante Visual Interativa:** prateleiras virtuais com modos *Lombadas* (com opção de **proporção real** por páginas) e *Capas*, filtros por formato/favoritados, 7 ordenações incluindo **Arco-íris (Cor)** e **Manual (drag-and-drop)**.
- **Ficha Completa & Cadastro Inteligente:** múltiplos formatos por título, extração automática da cor da lombada pela capa (Canvas API) + ajuste manual, alerta de duplicidade, origem da aquisição (incluindo memória afetiva de presentes), selo independente de **Favoritado** e avaliação com meia estrela (`0,5`).
- **Catálogo Completo & Backup:** tabela e grade com busca instantânea, filtros combináveis (incluindo autor dinâmico, coleções, desapego e leitura individual/conjunta) e exportação/importação **CSV/JSON**.
- **Desejos, Encalhados, Desapego & Histórico:** wishlist com botão *"Já adquiri!"*, controle de encalhados configurável, lista de desapego/venda/troca e arquivo histórico *"Já foram meus"*.
- **Radar de Lançamentos:** controle de pré-vendas e datas previstas.
- **Sorteio Inteligente da Estante:** ignora automaticamente continuações de séries cujos volumes anteriores ainda não foram lidos.
- **Sagas, Universos & Coleções:** ordem de leitura vs. publicação vs. recomendada, volumes decimais/extras (`0.5`, `1.5`), status da série, universos compartilhados, coleções personalizadas e **leitura individual ou conjunta** sincronizada.
- **Galeria de Autores & Mapa-Múndi Cartográfico Real:** perfis personalizáveis com foto, biografia e ordem de leitura do universo (sincronizada bidirecionalmente com Sagas), além de **mapa-múndi real** (`d3-geo` `geoNaturalEarth1` + `topojson-client` + `world-atlas/countries-110m.json`).
- **Desafios & Metas (Dark Academia):** metas recorrentes (anual, mensal, semestral com histórico de ciclos), prazos específicos, duração por dias/meses, desafios prontos (*A a Z*, *Volta ao Mundo*, *Arco-íris*, *Desencalha*, *Maratona de Sagas*, *Tijolão*, *Nacionais*, *Variedade*) e criador de desafios personalizados.
- **Estatísticas (Dark Academia):** 11 gráficos SVG interativos e mapa-múndi literário.

## Como usar

Basta abrir `index.html` diretamente no navegador ou acessar via **GitHub Pages**. Todos os dados são salvos localmente no `localStorage` do navegador com exportação/importação em JSON e CSV.
