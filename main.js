(() => {
  "use strict";

  const { discord, links, games } = window.SITE;
  const local = ["localhost", "127.0.0.1", ""].includes(location.hostname);
  const preview = local && !new URLSearchParams(location.search).has("live");

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  // Links to the real games
  for (const [key, href] of Object.entries(games)) {
    const card = document.querySelector(`[data-game="${key}"]`);
    if (!href || !card) continue;
    const a = el("a", "", "Play it on Roblox");
    a.href = href;
    card.querySelector(".caption > div").append(a);
  }

  // Contact
  const names = { email: "Email", twitch: "Twitch", youtube: "YouTube", tiktok: "TikTok", roblox: "Roblox", github: "GitHub" };
  const active = Object.keys(names).filter((key) => links[key]);
  const contact = document.getElementById("contact-body");
  if (discord) {
    const copy = el("button", "handle", discord);
    copy.type = "button";
    const hint = el("p", "hint", "");
    hint.setAttribute("role", "status");
    const idle = discord === "i1ck" ? "Click to copy. The second character is the number 1." : "Click to copy.";
    hint.textContent = idle;
    let timer = 0;
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(discord);
        hint.textContent = "Copied. Paste it into “Add Friend” on Discord.";
      } catch {
        getSelection().selectAllChildren(copy);
        hint.textContent = "Your browser blocked copying. The name is selected, press Ctrl+C.";
      }
      clearTimeout(timer);
      timer = setTimeout(() => { hint.textContent = idle; }, 5000);
    });
    contact.append(copy, hint);
  }
  if (active.length) {
    const ul = el("ul");
    for (const key of active) {
      const a = el("a", "", names[key]);
      a.href = key === "email" ? `mailto:${links.email}` : links[key];
      const li = el("li");
      li.append(a);
      ul.append(li);
    }
    contact.append(ul);
  }
  if (!discord && !active.length && preview) {
    contact.append(el("p", "draft", "Only you see this: add a contact in content.js. Without one, this section stays hidden on the live site."));
  }
  const showContact = preview || Boolean(discord) || active.length > 0;
  document.querySelectorAll('[data-needs="contact"]').forEach((node) => { node.hidden = !showContact; });

  // The curse swaps the colours of the whole page, 3D scenes included.
  window.toggleCurse = () => {
    const on = document.documentElement.toggleAttribute("data-cursed");
    document.querySelector("meta[name=theme-color]").content = on ? "#180b0d" : "#0e161d";
    dispatchEvent(new CustomEvent("curse", { detail: on }));
    return on;
  };
  const curse = () => (window.curse || window.toggleCurse)();
  document.getElementById("topple").addEventListener("click", curse);

  // The bar gets a background once it leaves the hero
  const nav = document.querySelector(".nav");
  const bar = () => nav.classList.toggle("solid", scrollY > innerHeight * .6);
  addEventListener("scroll", bar, { passive: true });
  bar();

  // Bot
  const log = document.getElementById("log");
  const say = (from, text) => {
    const msg = el("div", from === "bot" ? "msg from-bot" : "msg");
    msg.append(el("b", "", from === "bot" ? "CursedBot" : "You"), el("p", "", text));
    log.append(msg);
    log.scrollTop = log.scrollHeight;
  };
  const commands = {
    "/help": () => `Here’s what I can do:\n${Object.keys(commands).join("\n")}`,
    "/about": () => "CursedMR, 21, developer and streamer. Makes Roblox games, Discord bots and more.",
    "/games": () => "Swing for Brainrot (helped build it), Farm Tycoon, several clicker games and +1 games. You can play a miniature of each further up.",
    "/bots": () => "KryptaMC, Krypta Security and Krypta Support, all built for the KryptaMC server.",
    "/contact": () => [
      discord && `Add ${discord} on Discord.`,
      active.length && `More links at the bottom of the page: ${active.map((key) => names[key]).join(", ")}.`,
    ].filter(Boolean).join(" ") || "No contact details yet. Check back soon.",
    "/roll": () => `You rolled a ${1 + Math.floor(Math.random() * 6)}.`,
    "/curse": () => curse()
      ? "The page is cursed now. Run /curse again to lift it."
      : "The curse is lifted.",
  };
  const run = (raw) => {
    const text = raw.trim();
    if (!text) return;
    say("user", text);
    const key = `/${text.toLowerCase().replace(/^\//, "")}`;
    say("bot", Object.hasOwn(commands, key) ? commands[key]() : "I don’t know that command. Try /help to see them all.");
  };
  for (const name of Object.keys(commands)) {
    const button = el("button", "", name);
    button.type = "button";
    button.addEventListener("click", () => run(name));
    document.getElementById("commands").append(button);
  }
  document.getElementById("chat-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = document.getElementById("chat-input");
    run(input.value);
    input.value = "";
  });
  say("bot", "Hi! I run right here on the page. Try /help.");
})();
