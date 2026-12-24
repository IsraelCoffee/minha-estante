(() => {
  "use strict";

  const client = window.appSupabase;
  const fields = "id_excel,titulo,subtitulo,autor,editora,ano_publicacao,edicao,isbn,genero,subgenero,idioma,idioma_original,status_leitura,numero_paginas,pais_autor,capa_url";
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

  function coverUrl(book) {
    const id = Number(book.id_excel);
    if (!Number.isInteger(id) || id < 1 || id > 38) return null;
    return `https://raw.githubusercontent.com/IsraelCoffee/acervo-minha-estante/main/livros/${String(id).padStart(3, "0")}/capa.webp`;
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
    const imageUrl = safeImageUrl(book.capa_url) || safeImageUrl(coverUrl(book));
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
