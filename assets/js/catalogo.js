(() => {
  "use strict";

  const client = window.appSupabase;
  const byId = (id) => document.getElementById(id);
  const escapeHttpUrl = (value) => {
    if (!value) return null;
    try {
      const url = new URL(value);
      return ["http:", "https:"].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  };

  function makeOption(select, value, label) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    select.append(option);
  }

  function makeBookCard(book) {
    const article = document.createElement("article");
    article.className = "catalog-book";

    const cover = document.createElement("div");
    cover.className = "catalog-book__cover";
    const imageUrl = escapeHttpUrl(book.capa_url);
    if (imageUrl) {
      const image = document.createElement("img");
      image.src = imageUrl;
      image.alt = "Capa de " + (book.titulo || "livro");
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

    const title = document.createElement("h3");
    title.textContent = book.titulo || "Título não informado";

    const author = document.createElement("p");
    author.className = "catalog-book__author";
    author.textContent = book.autor || "Autor não informado";

    const metadata = document.createElement("p");
    metadata.className = "catalog-book__metadata";
    metadata.textContent = [book.genero, book.ano_publicacao].filter(Boolean).join(" · ");

    const status = document.createElement("span");
    status.className = "catalog-book__status";
    status.textContent = book.status_leitura || "Sem situação";

    const details = document.createElement("button");
    details.type = "button";
    details.className = "catalog-book__details";
    details.textContent = "Ver detalhes";
    details.addEventListener("click", () => openBookDetails(book));

    article.append(cover, title, author, metadata, status, details);
    return article;
  }

  function openBookDetails(book) {
    const dialog = byId("book-dialog");
    const fields = [
      ["Autor", book.autor],
      ["Editora", book.editora],
      ["Ano", book.ano_publicacao],
      ["Edição", book.edicao],
      ["ISBN", book.isbn],
      ["Gênero", book.genero],
      ["Subgênero", book.subgenero],
      ["Idioma", book.idioma],
      ["Idioma original", book.idioma_original],
      ["Situação de leitura", book.status_leitura],
      ["Número de páginas", book.numero_paginas],
      ["País do autor", book.pais_autor],
    ];

    byId("book-dialog-title").textContent = book.titulo || "Detalhes do livro";
    const list = byId("book-dialog-fields");
    list.replaceChildren();
    fields.forEach(([label, value]) => {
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

  async function start() {
    const status = byId("catalog-status");
    const results = byId("catalog-results");
    const count = byId("catalog-count");
    const search = byId("search-books");
    const genre = byId("filter-genre");
    const readingStatus = byId("filter-status");
    const sort = byId("sort-books");

    try {
      const { data, error } = await client
        .from("livros_publicos")
        .select("titulo,subtitulo,autor,editora,ano_publicacao,edicao,isbn,genero,subgenero,idioma,idioma_original,status_leitura,numero_paginas,pais_autor,capa_url")
        .order("titulo", { ascending: true });

      if (error) throw error;
      const books = data || [];

      const genres = [...new Set(books.map((book) => book.genero).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, "pt-BR"));
      const statuses = [...new Set(books.map((book) => book.status_leitura).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, "pt-BR"));

      genres.forEach((value) => makeOption(genre, value, value));
      statuses.forEach((value) => makeOption(readingStatus, value, value));

      function render() {
        const query = search.value.trim().toLocaleLowerCase("pt-BR");
        const selectedGenre = genre.value;
        const selectedStatus = readingStatus.value;
        const order = sort.value;

        let filtered = books.filter((book) => {
          const searchable = [
            book.titulo, book.subtitulo, book.autor, book.editora,
            book.isbn, book.genero, book.subgenero
          ].filter(Boolean).join(" ").toLocaleLowerCase("pt-BR");

          return (!query || searchable.includes(query))
            && (!selectedGenre || book.genero === selectedGenre)
            && (!selectedStatus || book.status_leitura === selectedStatus);
        });

        filtered.sort((a, b) => {
          if (order === "autor") return (a.autor || "").localeCompare(b.autor || "", "pt-BR");
          if (order === "ano") return (Number(b.ano_publicacao) || 0) - (Number(a.ano_publicacao) || 0);
          return (a.titulo || "").localeCompare(b.titulo || "", "pt-BR");
        });

        count.textContent = filtered.length + (filtered.length === 1 ? " livro" : " livros");
        results.replaceChildren();

        if (!filtered.length) {
          const empty = document.createElement("p");
          empty.className = "empty-state";
          empty.textContent = "Nenhum livro corresponde aos filtros selecionados.";
          results.append(empty);
          return;
        }

        const fragment = document.createDocumentFragment();
        filtered.forEach((book) => fragment.append(makeBookCard(book)));
        results.append(fragment);
      }

      [search, genre, readingStatus, sort].forEach((control) => {
        control.addEventListener(control === search ? "input" : "change", render);
      });

      byId("clear-filters").addEventListener("click", () => {
        search.value = "";
        genre.value = "";
        readingStatus.value = "";
        sort.value = "titulo";
        render();
      });

      status.hidden = true;
      render();
    } catch (error) {
      status.hidden = false;
      status.dataset.type = "error";
      status.textContent = "Não foi possível carregar o catálogo: " + error.message;
    }
  }

  document.addEventListener("DOMContentLoaded", start);
})();
