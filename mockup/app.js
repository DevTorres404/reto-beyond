/* RutaStock — Mockup UI
   Hash-based screen switching, active navigation state and small interactions.
   No dependencies, no network requests. */
(function () {
  "use strict";

  var SCREENS = ["login", "home", "order", "track", "confirm", "history"];
  var NAV_SCREENS = ["home", "order", "track", "history"];
  var DEFAULT_SCREEN = "login";
  var TITLES = {
    login: "Acceso",
    home: "Mi ruta",
    order: "Pedido #1042",
    track: "Ruta",
    confirm: "Confirmar entrega",
    history: "Historial"
  };

  var app = document.getElementById("app");
  var sections = {};
  SCREENS.forEach(function (id) {
    sections[id] = document.getElementById(id);
  });
  var navLinks = Array.prototype.slice.call(
    document.querySelectorAll(".bottom-nav .nav-item")
  );

  /* Read a screen id from the hash, falling back to login */
  function screenFromHash() {
    var hash = window.location.hash.replace(/^#\/?/, "").toLowerCase();
    return SCREENS.indexOf(hash) !== -1 ? hash : DEFAULT_SCREEN;
  }

  /* Show one screen, sync nav state and remember scroll position */
  function applyScreen(screen) {
    SCREENS.forEach(function (id) {
      var section = sections[id];
      if (!section) {
        return;
      }
      var active = id === screen;
      section.classList.toggle("is-active", active);
      section.setAttribute("aria-hidden", active ? "false" : "true");
      if (active) {
        var scroller = section.querySelector(".screen-scroll");
        if (scroller) {
          scroller.scrollTop = 0;
        }
      }
    });

    var showNav = NAV_SCREENS.indexOf(screen) !== -1;
    app.dataset.nav = showNav ? "visible" : "hidden";

    navLinks.forEach(function (link) {
      if (link.dataset.nav === screen) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    document.title = "RutaStock — " + TITLES[screen];
  }

  /* Navigate through buttons and cards that carry data-go */
  document.addEventListener("click", function (event) {
    var trigger = event.target.closest("[data-go]");
    if (!trigger) {
      return;
    }
    var target = trigger.getAttribute("data-go");
    if (target) {
      event.preventDefault();
      window.location.hash = target;
    }
  });

  /* Login form is a mockup: it opens the home screen */
  var loginForm = document.getElementById("login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", function (event) {
      event.preventDefault();
      window.location.hash = "#home";
    });
  }

  /* Exclusive chip selection inside each group */
  Array.prototype.forEach.call(
    document.querySelectorAll("[data-chip-group]"),
    function (group) {
      var chips = Array.prototype.slice.call(group.querySelectorAll(".chip"));
      group.addEventListener("click", function (event) {
        var chip = event.target.closest(".chip");
        if (!chip || chips.indexOf(chip) === -1) {
          return;
        }
        chips.forEach(function (item) {
          item.setAttribute("aria-pressed", item === chip ? "true" : "false");
        });
      });
    }
  );

  /* Live counter for the delivery checklist */
  var checklist = document.querySelector("[data-checklist]");
  var progress = document.querySelector("[data-check-progress]");
  if (checklist && progress) {
    var boxes = Array.prototype.slice.call(
      checklist.querySelectorAll('input[type="checkbox"]')
    );
    var updateProgress = function () {
      var checked = boxes.filter(function (box) {
        return box.checked;
      }).length;
      progress.textContent = checked + " de " + boxes.length + " completados";
      progress.dataset.state = checked === boxes.length ? "done" : "pending";
    };
    checklist.addEventListener("change", updateProgress);
    updateProgress();
  }

  window.addEventListener("hashchange", function () {
    applyScreen(screenFromHash());
  });

  applyScreen(screenFromHash());
})();
