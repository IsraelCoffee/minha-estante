(() => {
  "use strict";

  const client = window.appSupabase;
  const fields = "titulo,subtitulo,autor,editora,ano_publicacao,edicao,isbn,genero,subgenero,idioma,idioma_original,status_leitura,numero_paginas,pais_autor,capa_url";
  const palette = ["#713f36", "#53634f", "#9a7547", "#394e58", "#74614b", "#8a6255", "#8b8065", "#3e3d34"];
  const byId = (id) => document.getElementById(id);

  function openDetails(book) {
    const dialog = byId("shelf-book-dialog");
    byId("shelf-dialog-title").textContent = book.titulo || "Detalhes do livro";
    byId("shelf-dialog-author").textContent = book.autor || "Autor não informado";
    const rows = [
      ["Editora", book.editora], ["Ano", book.ano_publicacao], ["Edição", book.edicao],
      ["Gênero", book.genero], ["Subgênero", book.subgenero], ["Idioma", book.idioma],
      ["Situação de leitura", book.status_leitura], ["Páginas", book.numero_paginas], ["ISBN", book.isbn]
    ];
    const list = byId("shelf-dialog-fields");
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
    button.className = "book-spine book-spine--shelf";
    button.style.setProperty("--spine-color", palette[index % palette.length]);
    button.style.setProperty("--spine-height", `${104 + ((index * 17) % 45)}px`);
    button.title = [book.titulo, book.autor].filter(Boolean).join(" — ");
    button.setAttribute("aria-label", `Ver detalhes de ${book.titulo || "livro"}`);
    const label = document.createElement("span");
    label.className = "book-spine__title";
    label.textContent = book.titulo || "Sem título";
    button.append(label);
    button.addEventListener("click", () => openDetails(book));
    return button;
  }

  function renderGroups(books) {
    const container = byId("bookshelf-groups");
    container.replaceChildren();
    const groups = new Map();
    books.forEach((book) => {
      const name = book.genero || "Outros livros";
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(book);
    });

    [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b, "pt-BR"))
      .forEach(([name, groupBooks], groupIndex) => {
        const section = document.createElement("section");
        section.className = "bookshelf-group";
        const heading = document.createElement("header");
        heading.className = "bookshelf-group__heading";
        const titleWrap = document.createElement("div");
        const eyebrow = document.createElement("p");
        eyebrow.className = "section-eyebrow";
        eyebrow.textContent = `Seção ${String(groupIndex + 1).padStart(2, "0")}`;
        const title = document.createElement("h2");
        title.textContent = name;
        titleWrap.append(eyebrow, title);
        const ornament = document.createElement("span");
        ornament.className = "bookshelf-group__ornament";
        ornament.setAttribute("aria-hidden", "true");
        ornament.textContent = "✦";
        heading.append(titleWrap, ornament);

        const shelf = document.createElement("div");
        shelf.className = "bookshelf-frame bookshelf-frame--group";
        for (let start = 0; start < groupBooks.length; start += 10) {
          const row = document.createElement("div");
          row.className = "home-bookshelf__row home-bookshelf__row--group";
          groupBooks.slice(start, start + 10).forEach((book, index) => {
            row.append(createSpine(book, start + index + groupIndex));
          });
          shelf.append(row);
        }
        section.append(heading, shelf);
        container.append(section);
      });
  }

  async function start() {
    const status = byId("shelf-status");
    const container = byId("bookshelf-groups");
    if (!client) {
      status.dataset.type = "error";
      status.textContent = "Não foi possível conectar à biblioteca.";
      return;
    }
    try {
      const { data, error } = await client.from("livros_publicos").select(fields).order("genero", { ascending: true }).order("titulo", { ascending: true });
      if (error) throw error;
      const books = data || [];
      if (!books.length) {
        status.dataset.type = "info";
        status.textContent = "Sua biblioteca ainda não tem livros cadastrados.";
        return;
      }
      renderGroups(books);
      status.hidden = true;
    } catch (error) {
      console.error("Erro ao carregar a estante:", error);
      status.dataset.type = "error";
      status.textContent = "Não foi possível carregar sua estante. Tente novamente mais tarde.";
      container.replaceChildren();
    }
  }

  document.addEventListener("DOMContentLoaded", start);
})();
