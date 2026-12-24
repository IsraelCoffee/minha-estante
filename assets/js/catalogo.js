(() => {
  "use strict";

  const client = window.appSupabase;
  const fields = "titulo,subtitulo,autor,editora,ano_publicacao,edicao,isbn,genero,subgenero,idioma,idioma_original,status_leitura,numero_paginas,pais_autor,capa_url";
  const byId = (id) => document.getElementById(id);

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

  function addOption(select, value) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.append(option);
  }

  function humanize(value) {
    if (!value) return "Não informado";
    return String(value).replaceAll("_", " ").replace(/^\p{L}/u, (letter) => letter.toLocaleUpperCase("pt-BR"));
  }

  function openBookDetails(book) {
    const dialog = byId("book-dialog");
    byId("book-dialog-title").textContent = book.titulo || "Detalhes do livro";
    const fieldsToShow = [
      ["Autor", book.autor], ["Editora", book.editora], ["Ano", book.ano_publicacao],
      ["Edição", book.edicao], ["ISBN", book.isbn], ["Gênero", book.genero],
      ["Subgênero", book.subgenero], ["Idioma", book.idioma], ["Idioma original", book.idioma_original],
      ["Situação de leitura", humanize(book.status_leitura)], ["Número de páginas", book.numero_paginas],
      ["País do autor", book.pais_autor]
    ];
    const list = byId("book-dialog-fields");
    list.replaceChildren();
    fieldsToShow.forEach(([label, value]) => {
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

  function makeBookCard(book, index) {
    const article = document.createElement("article");
    article.className = "catalog-book";
    article.style.setProperty("--card-delay", `${Math.min(index, 18) * 28}ms`);

    const cover = document.createElement("div");
    cover.className = "catalog-book__cover";
    const imageUrl = safeImageUrl(coverUrl(book)) || safeImageUrl(book.capa_url);
    if (imageUrl) {
      const image = document.createElement("img");
      image.src = imageUrl;
      image.alt = `Capa de ${book.titulo || "livro"}`;
      image.loading = "lazy";
      image.onerror = () => {
        image.remove();
        cover.classList.add("catalog-book__cover--fallback");
        cover.textContent = (book.titulo || "Livro").slice(0, 1).toLocaleUpperCase("pt-BR");
      };
      cover.append(image);
    } else {
      cover.classList.add("catalog-book__cover--fallback");
      const initial = document.createElement("span");
      initial.textContent = (book.titulo || "Livro").slice(0, 1).toLocaleUpperCase("pt-BR");
      cover.append(initial);
    }

    const body = document.createElement("div");
    body.className = "catalog-book__body";
    const genre = document.createElement("p");
    genre.className = "catalog-book__genre";
    genre.textContent = book.genero || "Coleção";
    const title = document.createElement("h3");
    title.textContent = book.titulo || "Título não informado";
    const author = document.createElement("p");
    author.className = "catalog-book__author";
    author.textContent = book.autor || "Autor não informado";
    const meta = document.createElement("p");
    meta.className = "catalog-book__meta";
    meta.textContent = [book.editora, book.ano_publicacao].filter(Boolean).join(" · ");
    const footer = document.createElement("div");
    footer.className = "catalog-book__footer";
    const status = document.createElement("span");
    status.className = "catalog-book__status";
    status.textContent = humanize(book.status_leitura);
    const details = document.createElement("button");
    details.type = "button";
    details.className = "catalog-book__details";
    details.textContent = "Detalhes →";
    details.addEventListener("click", () => openBookDetails(book));
    footer.append(status, details);
    body.append(genre, title, author, meta, footer);
    article.append(cover, body);
    return article;
  }

  async function start() {
    const status = byId("catalog-status");
    const results = byId("catalog-results");
    const count = byId("catalog-count");
    const search = byId("search-books");
    const genre = byId("filter-genre");
    const readingStatus = byId("filter-status");
    const sort = byId("sort-books");
    const clear = byId("clear-filters");

    const initialQuery = new URLSearchParams(window.location.search).get("q") || "";
    search.value = initialQuery;

    if (!client) {
      status.dataset.type = "error";
      status.textContent = "Não foi possível conectar à biblioteca.";
      return;
    }

    try {
      const { data, error } = await client.from("livros_publicos").select(fields).order("titulo", { ascending: true });
      if (error) throw error;
      const books = data || [];
      [...new Set(books.map((book) => book.genero).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, "pt-BR")).forEach((value) => addOption(genre, value));
      [...new Set(books.map((book) => book.status_leitura).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, "pt-BR")).forEach((value) => addOption(readingStatus, value));

      function render() {
        const query = search.value.trim().toLocaleLowerCase("pt-BR");
        const selectedGenre = genre.value;
        const selectedStatus = readingStatus.value;
        let filtered = books.filter((book) => {
          const searchable = [book.titulo, book.subtitulo, book.autor, book.editora, book.isbn, book.genero, book.subgenero]
            .filter(Boolean).join(" ").toLocaleLowerCase("pt-BR");
          return (!query || searchable.includes(query))
            && (!selectedGenre || book.genero === selectedGenre)
            && (!selectedStatus || book.status_leitura === selectedStatus);
        });

        if (sort.value === "autor") {
          filtered.sort((a, b) => (a.autor || "").localeCompare(b.autor || "", "pt-BR"));
        } else if (sort.value === "ano-desc") {
          filtered.sort((a, b) => (Number(b.ano_publicacao) || 0) - (Number(a.ano_publicacao) || 0));
        } else if (sort.value === "ano-asc") {
          filtered.sort((a, b) => (Number(a.ano_publicacao) || 0) - (Number(b.ano_publicacao) || 0));
        } else {
          filtered.sort((a, b) => (a.titulo || "").localeCompare(b.titulo || "", "pt-BR"));
        }

        count.textContent = `${filtered.length} ${filtered.length === 1 ? "livro encontrado" : "livros encontrados"}`;
        results.replaceChildren();
        if (!filtered.length) {
          const empty = document.createElement("div");
          empty.className = "empty-state";
          const title = document.createElement("h3");
          title.textContent = "Nenhum livro encontrado";
          const message = document.createElement("p");
          message.textContent = "Experimente mudar os termos da busca ou limpar os filtros.";
          empty.append(title, message);
          results.append(empty);
          return;
        }
        const fragment = document.createDocumentFragment();
        filtered.forEach((book, index) => fragment.append(makeBookCard(book, index)));
        results.append(fragment);
      }

      [search, genre, readingStatus, sort].forEach((control) => {
        control.addEventListener(control === search ? "input" : "change", render);
      });
      clear.addEventListener("click", () => {
        search.value = "";
        genre.value = "";
        readingStatus.value = "";
        sort.value = "titulo";
        render();
        try {
          const url = new URL(window.location.href);
          url.searchParams.delete("q");
          window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
        } catch (historyError) {
          // A limpeza dos filtros deve funcionar mesmo em prévias locais sem histórico navegável.
        }
        search.focus();
      });
      status.hidden = true;
      render();
    } catch (error) {
      console.error("Erro ao carregar o catálogo:", error);
      status.dataset.type = "error";
      status.textContent = "Não foi possível carregar o catálogo. Tente novamente mais tarde.";
      results.replaceChildren();
    }
  }

  document.addEventListener("DOMContentLoaded", start);
})();
