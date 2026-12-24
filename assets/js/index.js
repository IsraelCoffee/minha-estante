(() => {
  "use strict";

  const client = window.appSupabase;

  document.addEventListener("DOMContentLoaded", async () => {
    const count = document.getElementById("home-book-count");
    const message = document.getElementById("home-library-message");
    const searchForm = document.getElementById("home-search-form");
    const searchInput = document.getElementById("home-search-input");

    if (searchForm) {
      searchForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const query = searchInput?.value.trim() || "";
        window.location.href = "catalogo.html" + (query ? "?q=" + encodeURIComponent(query) : "");
      });
    }

    if (!client) return;
    const { count: total, error: queryError } = await client
      .from("livros_publicos")
      .select("titulo", { count: "exact", head: true });

    if (queryError) {
      if (message) message.textContent = "Não foi possível consultar sua coleção neste momento.";
      return;
    }

    if (count) count.textContent = String(total ?? 0);
    if (message) message.textContent = "Acervo público atualizado.";
  });
})();
