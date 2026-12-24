(() => {
  "use strict";

  const client = window.appSupabase;
  if (!client) return;

  const byId = (id) => document.getElementById(id);

  function showMessage(element, message, type = "info") {
    if (!element) return;
    element.textContent = message;
    element.dataset.type = type;
    element.hidden = false;
  }

  function getSafeNextPath() {
    const params = new URLSearchParams(window.location.search);
    const candidate = params.get("next") || "estante.html";
    const allowed = new Set(["index.html", "estante.html", "catalogo.html"]);
    const path = candidate.split("?")[0].split("#")[0];
    return allowed.has(path) ? candidate : "estante.html";
  }

  function renderAuthLinks(signedIn) {
    document.querySelectorAll("[data-auth-link]").forEach((link) => {
      if (signedIn) {
        link.textContent = "Sair";
        link.href = "#sair";
        link.setAttribute("aria-label", "Sair da Minha Estante");
        link.onclick = async (event) => {
          event.preventDefault();
          await client.auth.signOut();
          window.location.href = "index.html";
        };
      } else {
        link.textContent = "Entrar";
        link.href = "entrar.html";
        link.setAttribute("aria-label", "Entrar na Minha Estante");
        link.onclick = null;
      }
    });
  }

  async function updateAuthLinks() {
    const { data, error } = await client.auth.getSession();
    renderAuthLinks(!error && Boolean(data.session));
  }

  window.requireLibrarySession = async function requireLibrarySession() {
    const { data, error } = await client.auth.getSession();

    if (error) {
      throw new Error("Não foi possível verificar sua sessão: " + error.message);
    }

    if (!data.session) {
      const currentFile = window.location.pathname.split("/").pop() || "estante.html";
      const target = currentFile + window.location.search;
      window.location.replace("entrar.html?next=" + encodeURIComponent(target));
      return null;
    }

    return data.session;
  };

  async function setupLoginPage() {
    const loginForm = byId("login-form");
    const recoveryButton = byId("recovery-button");
    const updatePasswordForm = byId("update-password-form");
    const loginMessage = byId("login-message");
    const recoveryMessage = byId("recovery-message");
    const passwordMessage = byId("password-message");

    if (!loginForm && !updatePasswordForm) return;

    const params = new URLSearchParams(window.location.search);
    const isPasswordRecovery = params.get("mode") === "update-password";

    if (isPasswordRecovery) {
      if (loginForm) loginForm.hidden = true;
      if (recoveryButton) recoveryButton.hidden = true;
      if (updatePasswordForm) updatePasswordForm.hidden = false;
      const { data } = await client.auth.getSession();
      if (!data.session) {
        showMessage(passwordMessage, "O link de recuperação não está ativo. Solicite um novo link.", "error");
      }
    }

    if (loginForm) {
      loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const button = loginForm.querySelector('button[type="submit"]');
        const email = byId("login-email")?.value.trim();
        const password = byId("login-password")?.value ?? "";

        if (!email || !password) {
          showMessage(loginMessage, "Informe seu e-mail e sua senha.", "error");
          return;
        }

        button.disabled = true;
        button.textContent = "Entrando...";
        try {
          const { error } = await client.auth.signInWithPassword({ email, password });
          if (error) throw error;
          window.location.replace(getSafeNextPath());
        } catch (error) {
          showMessage(loginMessage, error.message || "Não foi possível entrar. Confira os dados e tente novamente.", "error");
        } finally {
          button.disabled = false;
          button.textContent = "Entrar";
        }
      });
    }

    if (recoveryButton) {
      recoveryButton.addEventListener("click", async () => {
        const email = byId("login-email")?.value.trim();
        if (!email) {
          showMessage(recoveryMessage, "Digite seu e-mail no campo acima antes de solicitar a recuperação.", "error");
          return;
        }

        recoveryButton.disabled = true;
        recoveryButton.textContent = "Enviando...";
        try {
          const basePath = window.location.pathname.slice(0, window.location.pathname.lastIndexOf("/") + 1);
          const redirectTo = window.location.origin + basePath + "entrar.html?mode=update-password";
          const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo });
          if (error) throw error;
          showMessage(recoveryMessage, "Enviamos um link de recuperação para seu e-mail. Confira também a pasta de spam.", "success");
        } catch (error) {
          showMessage(recoveryMessage, error.message || "Não foi possível enviar o link de recuperação.", "error");
        } finally {
          recoveryButton.disabled = false;
          recoveryButton.textContent = "Esqueci minha senha";
        }
      });
    }

    if (updatePasswordForm) {
      updatePasswordForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const password = byId("new-password")?.value ?? "";
        const confirm = byId("confirm-password")?.value ?? "";
        if (password.length < 8) {
          showMessage(passwordMessage, "Use uma senha com pelo menos 8 caracteres.", "error");
          return;
        }
        if (password !== confirm) {
          showMessage(passwordMessage, "As senhas não coincidem.", "error");
          return;
        }

        const button = updatePasswordForm.querySelector('button[type="submit"]');
        button.disabled = true;
        button.textContent = "Salvando...";
        try {
          const { error } = await client.auth.updateUser({ password });
          if (error) throw error;
          showMessage(passwordMessage, "Senha atualizada. Você já pode acessar sua biblioteca.", "success");
          window.setTimeout(() => window.location.replace("estante.html"), 900);
        } catch (error) {
          showMessage(passwordMessage, error.message || "Não foi possível atualizar a senha.", "error");
        } finally {
          button.disabled = false;
          button.textContent = "Salvar nova senha";
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    updateAuthLinks();
    setupLoginPage();
    client.auth.onAuthStateChange((_event, session) => {
      renderAuthLinks(Boolean(session));
    });
  });
})();
