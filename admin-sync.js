/* SHIVAGAME: optional live game-card sync. Existing game launch handlers are preserved. */
(() => {
  "use strict";
  const API = "https://shivagame-admin.ramnareshm640.workers.dev";
  async function syncCards() {
    try {
      const res = await fetch(API + "/games", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (!data || !Array.isArray(data.games)) return;
      const grid = document.querySelector("#home .game-grid");
      if (!grid) return;
      const existing = new Map([...grid.querySelectorAll(".game-card[data-game-id]")].map(card => [card.dataset.gameId, card]));
      const known = new Set();
      data.games.forEach(g => {
        const id = String(g.id || "");
        if (!id) return;
        let card = existing.get(id);
        if (card) {
          known.add(id);
          card.style.display = g.visible === false ? "none" : "flex";
          const title = card.querySelector("h2");
          const desc = card.querySelector("p");
          const img = card.querySelector(".game-icon img");
          if (title) title.textContent = g.title || "";
          if (desc) desc.textContent = g.description || "";
          if (img && g.image) img.src = g.image;
        } else if (g.visible !== false) {
          card = document.createElement("div");
          card.className = "game-card";
          card.dataset.gameId = id;
          const media = document.createElement("div"); media.className = "game-icon";
          if (g.image) { const img = document.createElement("img"); img.alt = g.title || "Game"; img.loading = "lazy"; img.src = g.image; media.appendChild(img); }
          const h = document.createElement("h2"); h.textContent = g.title || "New Game";
          const p = document.createElement("p"); p.textContent = g.description || "";
          const a = document.createElement("a"); a.className = "main-btn"; a.textContent = "PLAY GAME";
          a.href = g.playUrl || "#"; a.rel = "noopener";
          card.append(media, h, p, a); grid.appendChild(card);
        }
      });
      // Hide only original cards removed from the saved list; do not alter game code.
      existing.forEach((card, id) => { if (!known.has(id)) card.style.display = "none"; });
    } catch (e) {
      // Keep the original page working if the admin API is unavailable.
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", syncCards, { once: true });
  else syncCards();
})();