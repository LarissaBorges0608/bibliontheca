<div align="center">

<img src="favicon.svg" alt="Bibliontheca" width="88" height="88" />

# Bibliontheca

**Gerenciador de Biblioteca Pessoal, Estante Visual Interativa, Desafios Literários & Estatísticas**

<br />

<a href="https://github.com/LarissaBorges0608/bibliontheca/releases/download/windows-latest/bibliontheca-windows-setup.exe">
  <img src="https://img.shields.io/badge/BAIXAR_PARA_PC-Windows_(.exe)-C5A059?style=for-the-badge&logo=windows&logoColor=12100E&labelColor=12100E" alt="Baixar para PC (Windows .exe)" height="42" />
</a>
&nbsp;
<a href="https://github.com/LarissaBorges0608/bibliontheca/releases/download/android-latest/bibliontheca-android.apk">
  <img src="https://img.shields.io/badge/BAIXAR_PARA_ANDROID-Celular_(.apk)-C5A059?style=for-the-badge&logo=android&logoColor=C5A059&labelColor=12100E" alt="Baixar para Android (.apk)" height="42" />
</a>
&nbsp;
<a href="https://larissaborges0608.github.io/bibliontheca/">
  <img src="https://img.shields.io/badge/ABRIR_NO_NAVEGADOR-Vers%C3%A3o_Web-2A211B?style=for-the-badge&logo=googlechrome&logoColor=C5A059&labelColor=12100E" alt="Abrir no Navegador (Web)" height="42" />
</a>

</div>

---

## Downloads Diretos

| Plataforma | Arquivo / Acesso | Link Direto | Como Instalar |
| :--- | :--- | :--- | :--- |
| **Windows (PC)** | `bibliontheca-windows-setup.exe` | [**Baixar Instalador PC (.exe)**](https://github.com/LarissaBorges0608/bibliontheca/releases/download/windows-latest/bibliontheca-windows-setup.exe) | Execute o `.exe` (se o SmartScreen avisar, clique em *Mais informações → Executar assim mesmo*). Cria atalho na Área de Trabalho e Menu Iniciar. |
| **Android (Celular)** | `bibliontheca-android.apk` | [**Baixar App Android (.apk)**](https://github.com/LarissaBorges0608/bibliontheca/releases/download/android-latest/bibliontheca-android.apk) | Baixe no celular, toque no `.apk` e permita a instalação de fontes desconhecidas quando solicitado. |
| **Web / PWA** | GitHub Pages | [**Abrir Bibliontheca Online**](https://larissaborges0608.github.io/bibliontheca/) | Funciona direto no navegador e pode ser instalado na tela inicial pelo Chrome ou Edge. |

> Os instaladores de **PC** e **Android** são recompilados automaticamente pelo GitHub Actions sempre que há novas atualizações. Você também pode ver todas as versões em [**Releases**](https://github.com/LarissaBorges0608/bibliontheca/releases).

---

## Principais Recursos

- **Acervos Separados:** **Estante Física**, **Acervo Digital** (Kindle, EPUB, PDF e Audiolivros) e **Livros Lidos** (em **Grade Limpa** sem texto sobre as capas ou em **Lombadas** com proporção real por páginas).
- **Estante Visual Interativa:** ordenação por **Arco-íris (Cor)**, Autor, Título, Gênero, Saga/Volume, Páginas e **Manual (arrastar e soltar)**, além de extração automática da cor da lombada pela capa.
- **Cadastro Inteligente & Importação:** importação de livros por **link da Amazon** e **Skoob**, importação em massa do **Goodreads (`.csv`)**, **Skoob (`.csv` / `.json`)** e **Estante (`.json`)**, alerta de duplicidade, origem detalhada da aquisição, selo independente de **Favoritado** e avaliação com meia estrela (`0,5`).
- **O Pote das Leituras (Sorteio):** sorteio animado que ignora automaticamente continuações de séries cujos volumes anteriores ainda não foram lidos.
- **Sagas & Leitura Conjunta:** ordem de leitura/publicação, volumes decimais (`0.5`, `1.5`), importação em lote de sagas via Texto/CSV, coleções personalizadas e registro de parceiros/clubes de leitura.
- **Autores & Mapa-Múndi Cartográfico Real:** perfis com foto, bio e busca automática via Wikipedia/Open Library, integrados a um mapa-múndi interativo real (`d3-geo` + `world-atlas`).
- **Desafios & Metas (com Renovação Anual):** 10 cards visuais (*A a Z*, *Arco-íris*, *12 Meses*, *Onda das Décadas*, *4 Elementos*, *Roda das Estações*, *Escala de Páginas*, *Passaporte de Gêneros*, *Estante dos Tijolões*, *Volta ao Mundo*), **Bingo Literário 5×5**, banco sorteável de 190+ desafios e histórico navegável por ano (`◄ 2026 ►`).
- **Backup, Nuvem Supabase & Sincronização com o Estante:** salvamento automático local (`localStorage` + `IndexedDB`), sincronização gratuita por e-mail no **Supabase**, integração automática via webhook + importação `.json` com o app **Estante**, exportação/importação em `.json` e opção de **Resetar Conta** com confirmação.

---

## Integração & Créditos

- **Estante** — Organizador de biblioteca pessoal criado por **José Carlos** ([`jCarlos-netdev/Estante`](https://github.com/jCarlos-netdev/Estante)), distribuído sob a **Licença MIT** (`Copyright (c) 2026 José Carlos`). O Bibliontheca oferece suporte ao formato de backup JSON do Estante e sincronização automática de livros concluídos. Veja a licença completa em [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md).
