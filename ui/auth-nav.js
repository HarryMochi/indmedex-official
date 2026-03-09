import { clearSession, consumeAuthSessionFromUrl, fetchCurrentUser } from "./auth-client.js";

const AUTH_PAGES = new Set(["auth.html", "login.html", "signup.html", "forgot-password.html"]);

function getCurrentPageName() {
  const parts = window.location.pathname.split("/");
  return parts[parts.length - 1] || "index.html";
}

function resolvePostAuthPath(redirectParam) {
  if (redirectParam === "checkout") {
    return "./checkout.html";
  }

  return "./index.html";
}

function getAuthElements() {
  return {
    signupLinks: [...document.querySelectorAll('[data-auth="signup"]')],
    loginLinks: [...document.querySelectorAll('[data-auth="login"]')],
    accountLinks: [...document.querySelectorAll('[data-auth="account"]')],
    logoutLinks: [...document.querySelectorAll('[data-auth="logout"]')]
  };
}

function setVisibility(elements, isLoggedIn, userEmail) {
  elements.signupLinks.forEach((link) => {
    link.hidden = isLoggedIn;
  });

  elements.loginLinks.forEach((link) => {
    link.hidden = isLoggedIn;
  });

  elements.accountLinks.forEach((link) => {
    link.hidden = !isLoggedIn;
    if (isLoggedIn && userEmail) {
      link.textContent = userEmail;
      link.title = userEmail;
    }
  });

  elements.logoutLinks.forEach((link) => {
    link.hidden = !isLoggedIn;
  });
}

async function initAuthNav() {
  const elements = getAuthElements();
  const pageName = getCurrentPageName();
  const queryParams = new URLSearchParams(window.location.search);
  const redirectParam = queryParams.get("redirect");
  const callback = consumeAuthSessionFromUrl();

  if (callback?.error) {
    console.error("Auth callback error:", callback.error);
  }

  if (callback?.type === "recovery" && pageName !== "reset-password.html") {
    const target = redirectParam === "checkout" ? "./reset-password.html?redirect=checkout" : "./reset-password.html";
    window.location.replace(target);
    return;
  }

  if (callback?.session && AUTH_PAGES.has(pageName)) {
    window.location.replace(resolvePostAuthPath(redirectParam));
    return;
  }

  let user = null;
  try {
    user = await fetchCurrentUser();
  } catch {
    user = null;
  }

  setVisibility(elements, Boolean(user), user?.email ?? "");

  elements.logoutLinks.forEach((link) => {
    link.addEventListener("click", async (event) => {
      event.preventDefault();
      await clearSession();
      setVisibility(elements, false, "");
      if (window.location.pathname.endsWith("/account.html")) {
        window.location.href = "./login.html";
        return;
      }

      window.location.href = "./index.html";
    });
  });
}

initAuthNav();
