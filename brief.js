// Turns a few choices into a message the visitor can paste into Discord.
// Nothing leaves the page.
(() => {
  "use strict";
  const form = document.getElementById("brief");
  const out = document.getElementById("message");
  const status = document.getElementById("copy-status");
  const { discord } = window.SITE;

  const NEEDS = {
    game: ["Start from scratch", "Help with an existing game", "Map", "Menus and UI", "Shop", "Saved progress"],
    bot: ["Custom commands", "Support tickets", "Moderation", "Server security", "Roles", "Fix an existing bot"],
    other: [],
  };
  const LABEL = { game: "a Roblox game", bot: "a Discord bot", other: "something else" };
  const needs = document.getElementById("needs");

  function options() {
    const kind = form.elements.kind.value;
    needs.hidden = !NEEDS[kind].length;
    needs.querySelector(".chips").replaceChildren(...NEEDS[kind].map((text) => {
      const label = document.createElement("label"), input = document.createElement("input"), span = document.createElement("span");
      input.type = "checkbox"; input.name = "need"; input.value = text;
      span.textContent = text;
      label.append(input, span);
      return label;
    }));
  }
  function write() {
    const picked = [...form.querySelectorAll("[name=need]:checked")].map((i) => i.value.toLowerCase().replace("ui", "UI"));
    const about = form.elements.about.value.trim();
    const kind = form.elements.kind.value;
    out.textContent = [
      kind === "other" ? "Hi CursedMR! I have a project that isn’t a game or a bot." : `Hi CursedMR! I’m looking for ${LABEL[kind]}.`,
      picked.length && `What I need: ${picked.join(", ")}.`,
      `Where I am: ${form.elements.stage.value}.`,
      about && `About it: ${about}`,
    ].filter(Boolean).join("\n");
    status.textContent = "";
  }
  form.addEventListener("change", (event) => { if (event.target.name === "kind") options(); write(); });
  form.addEventListener("input", write);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      await navigator.clipboard.writeText(out.textContent);
      status.textContent = discord ? `Copied. Now add ${discord} on Discord and paste it.` : "Copied.";
    } catch {
      getSelection().selectAllChildren(out);
      status.textContent = "Your browser blocked copying. The message is selected, so you can copy it yourself.";
    }
  });
  // "What do you need?" links preselect the matching option
  document.querySelectorAll("[data-pick]").forEach((link) => link.addEventListener("click", () => {
    form.elements.kind.value = link.dataset.pick;
    options();
    write();
  }));
  options();
  write();
})();
