(() => {
  "use strict";

  const client = window.appSupabase;
  const fields = "titulo,subtitulo,autor,editora,ano_publicacao,edicao,isbn,genero,subgenero,idioma,idioma_original,status_leitura,numero_paginas,pais_autor,capa_url";
  const palette = ["#713f36", "#53634f", "#9a7547", "#394e58", "#74614b", "#8a6255", "#8b8065", "#3e3d34"];
  const byId = (id) => document.getElementById(id);

  function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  const coverIdsByIsbn = {
    "9788535232769": "001",
    "9788578601843": "002",
    "9788576845058": "003",
    "9786501170220": "004",
    "9788593751257": "005",
    "9786584784048": "006",
    "9786586041460": "007",
    "9786555665550": "008",
    "9786587518435": "009",
    "9786550971298": "010",
    "9786559575114": "011",
    "9788539007431": "012",
    "9788522127917": "013",
    "9788597024531": "014",
    "9786550477073": "015",
    "9786598327804": "016",
    "9788535218664": "017",
    "9788593751462": "018",
    "9786587138572": "019",
    "9788552101291": "020",
    "9788534612555": "021",
    "9788563137272": "022",
    "9788595070073": "023",
    "9786586618679": "024",
    "9786587518503": "025",
    "9788562409974": "026",
    "9788595070622": "027",
    "9788535909524": "028",
    "9788595071858": "029",
    "9788571440142": "030",
    "9788546207336": "031",
    "9788581190761": "032",
    "9788582305218": "033",
    "9786554700009": "034",
    "9786554700016": "035",
    "9786554700078": "036",
    "9788577801657": "037",
    "9788502175396": "038"
  };

  function coverUrl(book) {
    const isbn = String(book.isbn || "").replace(/\\D/g, "");
    const id = coverIdsByIsbn[isbn];
    return id ? `https://raw.githubusercontent.com/IsraelCoffee/acervo-minha-estante/main/livros/${id}/capa.webp` : null;
  }

  function safeImageUrl(value) {
    if (!value) return null;
    try {
      const url = new URL(value);
      return ["http:", "https:"].includes(url.protocol) ? url.href : null;
    } catch { return null; }
  }

  function openDetails(book) {
    const dialog = byId("home-book-dialog");
    byId("home-dialog-title").textContent = book.titulo || "Detalhes do livro";
    byId("home-dialog-author").textContent = book.autor || "Autor não informado";
    const rows = [
      ["Editora", book.editora], ["Ano", book.ano_publicacao], ["Gênero", book.genero],
      ["Subgênero", book.subgenero], ["Idioma", book.idioma], ["Situação de leitura", book.status_leitura],
      ["Páginas", book.numero_paginas], ["ISBN", book.isbn]
    ];
    const list = byId("home-dialog-fields");
    list.replaceChildren();
    rows.forEach(([label, value]) => {
      if (value === null || value === undefined || value === "") return;
      const row = document.createElement("div");
      row.className = "book-dialog__row";
      const term = document.createElement("strong");
      term.textContent = label;
      const description = document.createElement("span");
      description.textContent = String(value);
      row.append(term, description);
      list.append(row);
    });
    if (typeof dialog.showModal === "function") dialog.showModal();
  }

  function createSpine(book, index) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "book-spine book-spine--home";
    button.style.setProperty("--spine-color", palette[index % palette.length]);
    button.style.setProperty("--spine-height", `${104 + Math.floor(Math.random() * 48)}px`);
    button.style.setProperty("--book-delay", `${Math.min(index, 22) * 38}ms`);
    button.title = [book.titulo, book.autor].filter(Boolean).join(" — ");
    button.setAttribute("aria-label", `Ver detalhes de ${book.titulo || "livro"}`);
    const label = document.createElement("span");
    label.className = "book-spine__title";
    label.textContent = book.titulo || "Sem título";
    button.append(label);
    button.addEventListener("click", () => openDetails(book));
    return button;
  }

  function renderShelf(books) {
    const shelf = byId("home-bookshelf");
    shelf.replaceChildren();
    const chosen = shuffle(books).slice(0, 27);
    const rows = Math.max(1, Math.ceil(chosen.length / 9));
    for (let rowIndex = 0; rowIndex < rows; rowIndex += 1) {
      const row = document.createElement("div");
      row.className = "home-bookshelf__row";
      chosen.slice(rowIndex * 9, (rowIndex + 1) * 9).forEach((book, index) => {
        const spine = createSpine(book, rowIndex * 9 + index);
        row.append(spine);
      });
      shelf.append(row);
    }
  }

  function renderFeatured(book) {
    const container = byId("featured-book");
    container.replaceChildren();
    const cover = document.createElement("div");
    cover.className = "featured-book__cover";
    const imageUrl = safeImageUrl(coverUrl(book)) || safeImageUrl(book.capa_url);
    if (imageUrl) {
      const image = document.createElement("img");
      image.src = imageUrl;
      image.alt = `Capa de ${book.titulo || "livro"}`;
      image.loading = "lazy";
      image.onerror = () => {
        image.remove();
        cover.classList.add("featured-book__cover--fallback");
        cover.textContent = (book.titulo || "Livro").slice(0, 1).toLocaleUpperCase("pt-BR");
      };
      cover.append(image);
    } else {
      cover.classList.add("featured-book__cover--fallback");
      cover.textContent = (book.titulo || "Livro").slice(0, 1).toLocaleUpperCase("pt-BR");
    }

    const copy = document.createElement("div");
    copy.className = "featured-book__copy";
    const kicker = document.createElement("p");
    kicker.className = "section-eyebrow";
    kicker.textContent = "Escolha da estante";
    const title = document.createElement("h3");
    title.textContent = book.titulo || "Título não informado";
    const author = document.createElement("p");
    author.className = "featured-book__author";
    author.textContent = book.autor || "Autor não informado";
    const description = document.createElement("p");
    description.className = "featured-book__metadata";
    description.textContent = [book.genero, book.ano_publicacao, book.editora].filter(Boolean).join(" · ");
    const action = document.createElement("button");
    action.type = "button";
    action.className = "inline-link inline-link--button";
    action.textContent = "Conhecer este livro →";
    action.addEventListener("click", () => openDetails(book));
    copy.append(kicker, title, author, description, action);
    container.append(cover, copy);
  }

  async function start() {
    const searchForm = byId("home-search-form");
    const searchInput = byId("home-search-input");
    searchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const query = searchInput.value.trim();
      window.location.href = "catalogo.html" + (query ? `?q=${encodeURIComponent(query)}` : "");
    });

    const shelf = byId("home-bookshelf");
    const featured = byId("featured-book");
    if (!client) {
      shelf.innerHTML = '<p class="quiet-message">Não foi possível conectar à biblioteca.</p>';
      featured.innerHTML = '<p class="quiet-message">O livro em destaque aparecerá quando a biblioteca estiver disponível.</p>';
      return;
    }

    try {
      const { data, error } = await client.from("livros_publicos").select(fields).order("titulo", { ascending: true });
      if (error) throw error;
      const books = data || [];
      if (!books.length) {
        shelf.innerHTML = '<p class="quiet-message">Sua estante está esperando pelas primeiras histórias.</p>';
        featured.innerHTML = '<p class="quiet-message">Adicione livros à coleção para escolher um destaque.</p>';
        return;
      }
      renderShelf(books);
      renderFeatured(shuffle(books)[0]);
    } catch (error) {
      console.error("Erro ao carregar a página inicial:", error);
      shelf.innerHTML = '<p class="quiet-message">Não foi possível carregar sua estante agora.</p>';
      featured.innerHTML = '<p class="quiet-message">Tente novamente em alguns instantes.</p>';
    }
  }

  document.addEventListener("DOMContentLoaded", start);
})();
