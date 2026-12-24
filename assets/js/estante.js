(() => {
  "use strict";

  const client = window.appSupabase;
  const palette = ["#967B50", "#C6B99E", "#6E765F", "#8C6652", "#4F5D60", "#B09A70", "#5D5043", "#A9A18D"];
  const byId = (id) => document.getElementById(id);

  function openDetails(book) {
    const dialog = byId("shelf-book-dialog");
    byId("shelf-dialog-title").textContent = book.titulo || "Detalhes do livro";
    byId("shelf-dialog-author").textContent = book.autor || "Autor não informado";
    const metadata = [
      book.genero,
      book.subgenero,
      book.ano_publicacao,
      book.status_leitura
    ].filter(Boolean).join(" · ");
    byId("shelf-dialog-metadata").textContent = metadata;
    byId("shelf-dialog-notes").textContent = book.observacoes || "";
    if (typeof dialog.showModal === "function") dialog.showModal();
  }

  function createSpine(book, index) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "book-spine book-spine--dynamic";
    button.style.backgroundColor = palette[index % palette.length];
    button.title = [book.titulo, book.autor].filter(Boolean).join(" — ");
    button.setAttribute("aria-label", "Abrir " + (book.titulo || "livro"));

    const label = document.createElement("span");
    label.className = "book-spine__label";
    label.textContent = book.titulo || "Sem título";
    button.append(label);
    button.addEventListener("click", () => openDetails(book));
    return button;
  }

  async function start() {
    const status = byId("shelf-status");
    const container = byId("bookshelf-groups");

    try {
      const session = await window.requireLibrarySession();
      if (!session) return;

      const { data, error } = await client
        .from("livros")
        .select("*")
        .order("genero", { ascending: true })
        .order("titulo", { ascending: true });

      if (error) throw error;
      const books = data || [];
      const groups = new Map();

      books.forEach((book) => {
        const name = book.genero || "Sem gênero";
        if (!groups.has(name)) groups.set(name, []);
        groups.get(name).push(book);
      });

      container.replaceChildren();

      if (!books.length) {
        status.hidden = false;
        status.dataset.type = "info";
        status.textContent = "Sua biblioteca ainda não tem livros sincronizados.";
        return;
      }

      [...groups.entries()].forEach(([name, groupBooks]) => {
        const section = document.createElement("section");
        section.className = "bookshelf-group";

        const heading = document.createElement("header");
        heading.className = "bookshelf-group__heading";

        const title = document.createElement("h2");
        title.textContent = name;

        const total = document.createElement("span");
        total.textContent = groupBooks.length + (groupBooks.length === 1 ? " livro" : " livros");
        heading.append(title, total);

        const shelf = document.createElement("div");
        shelf.className = "bookshelf bookshelf--digital";
        shelf.setAttribute("aria-label", "Livros do gênero " + name);

        for (let start = 0; start < groupBooks.length; start += 9) {
          const row = document.createElement("div");
          row.className = "bookshelf__shelf bookshelf__shelf--digital";
          groupBooks.slice(start, start + 9).forEach((book, index) => {
            row.append(createSpine(book, start + index));
          });
          shelf.append(row);
        }

        section.append(heading, shelf);
        container.append(section);
      });

      status.hidden = false;
      status.dataset.type = "success";
      status.textContent = books.length + " livros carregados da sua biblioteca.";
    } catch (error) {
      status.hidden = false;
      status.dataset.type = "error";
      status.textContent = "Não foi possível carregar sua estante: " + error.message;
    }
  }

  document.addEventListener("DOMContentLoaded", start);
})();
