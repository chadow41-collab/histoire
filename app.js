const STORAGE_KEY = "plumeai.stories.v1";
const pageNames = { home: "Découvrir", writer: "Atelier d'écriture", research: "Recherche web", library: "Ma bibliothèque" };
const genreNames = {
  fantasy: "Fantasy", "science-fiction": "Science-fiction", mystere: "Mystère", aventure: "Aventure",
  romance: "Romance", conte: "Conte merveilleux", thriller: "Thriller", drame: "Drame",
  historique: "Historique", libre: "Libre"
};

let stories = loadStories();
let activeStory = null;
let loadingResearch = false;

function loadStories() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((item) => item && item.id && item.text) : [];
  } catch {
    return [];
  }
}

function persistStories() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stories));
    updateStats();
    renderRecentStories();
    renderLibrary();
    document.getElementById("libraryCount").textContent = String(stories.length);
  } catch {
    showToast("Le navigateur ne peut plus enregistrer vos histoires. Libérez un peu d'espace.", true);
  }
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function inlineMarkdown(value) {
  let text = escapeHTML(value);
  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  text = text.replace(/_([^_]+)_/g, "<em>$1</em>");
  return text;
}

function renderMarkdown(markdown) {
  const lines = String(markdown || "").replace(/\r/g, "").split("\n");
  const blocks = [];
  let paragraph = [];
  let list = [];
  let listType = "";

  function flushParagraph() {
    if (paragraph.length) {
      blocks.push("<p>" + paragraph.map(inlineMarkdown).join("<br>") + "</p>");
      paragraph = [];
    }
  }
  function flushList() {
    if (list.length) {
      const tag = listType === "ol" ? "ol" : "ul";
      blocks.push("<" + tag + ">" + list.map((item) => "<li>" + inlineMarkdown(item) + "</li>").join("") + "</" + tag + ">");
      list = [];
      listType = "";
    }
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    const bullet = line.match(/^[-*•]\s+(.+)$/);
    const numbered = line.match(/^\d+[.)]\s+(.+)$/);
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    if (heading) {
      flushParagraph(); flushList();
      const level = Math.min(heading[1].length + 1, 4);
      blocks.push("<h" + level + ">" + inlineMarkdown(heading[2]) + "</h" + level + ">");
    } else if (bullet || numbered) {
      flushParagraph();
      const type = numbered ? "ol" : "ul";
      if (listType && listType !== type) flushList();
      listType = type;
      list.push((bullet || numbered)[1]);
    } else if (line.startsWith(">")) {
      flushParagraph(); flushList();
      blocks.push("<blockquote>" + inlineMarkdown(line.replace(/^>\s?/, "")) + "</blockquote>");
    } else if (/^---+$/.test(line)) {
      flushParagraph(); flushList();
      blocks.push("<hr>");
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  return blocks.join("");
}

function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

function renderSources(container, citations) {
  if (!Array.isArray(citations) || !citations.length) {
    container.innerHTML = "";
    return false;
  }
  const clean = citations.map((item) => ({
    title: String(item.title || item.url || "Source web").slice(0, 180),
    url: safeHttpUrl(item.url)
  })).filter((item) => item.url);
  container.innerHTML = clean.map((item, index) =>
    '<a class="source-item" href="' + escapeHTML(item.url) + '" target="_blank" rel="noopener noreferrer">' +
      '<span class="source-number">' + (index + 1) + '</span><span>' + escapeHTML(item.title) + '<br><small>' + escapeHTML(new URL(item.url).hostname) + '</small></span></a>'
  ).join("");
  return clean.length > 0;
}

function showToast(message, isError) {
  const region = document.getElementById("toastRegion");
  const toast = document.createElement("div");
  toast.className = "toast" + (isError ? " error" : "");
  toast.textContent = message;
  region.appendChild(toast);
  window.setTimeout(() => toast.remove(), 3800);
}

function setPage(page) {
  const target = pageNames[page] ? page : "home";
  document.querySelectorAll(".page").forEach((section) => {
    section.classList.toggle("active", section.dataset.page === target);
  });
  document.querySelectorAll(".nav-item").forEach((button) => {
    button.classList.toggle("active", button.dataset.pageLink === target);
  });
  document.getElementById("currentSection").textContent = pageNames[target];
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("mobileScrim").classList.remove("visible");
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (target === "library") renderLibrary();
}

function updateStats() {
  document.getElementById("statStories").textContent = String(stories.length);
  const words = stories.reduce((total, item) => total + (Number(item.words) || countWords(item.text)), 0);
  document.getElementById("statWords").textContent = words.toLocaleString("fr-FR");
  document.getElementById("libraryCount").textContent = String(stories.length);
}

function countWords(text) {
  return String(text || "").trim().split(/\s+/).filter(Boolean).length;
}

function getExcerpt(text, maxLength) {
  const plain = String(text || "").replace(/^#+\s*/gm, "").replace(/[*_>#]/g, "").replace(/\s+/g, " ").trim();
  return plain.length > maxLength ? plain.slice(0, maxLength).trim() + "…" : plain;
}

function renderRecentStories() {
  const holder = document.getElementById("recentStories");
  if (!stories.length) {
    holder.innerHTML = '<div class="empty-recent"><span>✧</span><div><strong>Votre première histoire vous attend</strong><p>Les récits que vous créez apparaîtront ici.</p></div><button type="button" data-page-link="writer">Commencer →</button></div>';
    return;
  }
  holder.innerHTML = stories.slice(0, 3).map((story) =>
    '<button class="story-mini-card" type="button" data-story-id="' + escapeHTML(story.id) + '">' +
      '<span class="mini-card-kicker">' + escapeHTML(genreNames[story.genre] || "Récit") + '</span>' +
      '<strong>' + escapeHTML(story.title || "Sans titre") + '</strong>' +
      '<p>' + escapeHTML(getExcerpt(story.text, 92)) + '</p></button>'
  ).join("");
}

function renderLibrary() {
  const holder = document.getElementById("libraryGrid");
  const query = (document.getElementById("librarySearch")?.value || "").trim().toLocaleLowerCase("fr");
  const filtered = stories.filter((story) => (story.title + " " + story.text + " " + (genreNames[story.genre] || "")).toLocaleLowerCase("fr").includes(query));
  document.getElementById("libraryHeading").textContent = query ? "Résultats de recherche" : "Vos histoires";
  document.getElementById("librarySubtitle").textContent = filtered.length + (filtered.length > 1 ? " récits sauvegardés" : " récit sauvegardé");
  if (!filtered.length) {
    holder.innerHTML = '<div class="library-empty"><span>✧</span><strong>' + (query ? "Aucune histoire trouvée" : "Votre bibliothèque est encore vide") + '</strong><p>' + (query ? "Essayez un autre mot-clé." : "Enregistrez une histoire depuis l'atelier pour la retrouver ici.") + '</p>' + (query ? "" : '<button type="button" data-page-link="writer">Créer mon premier récit</button>') + '</div>';
    return;
  }
  holder.innerHTML = filtered.map((story) =>
    '<article class="library-card"><div class="library-card-top"><span class="library-card-genre">' + escapeHTML(genreNames[story.genre] || "Récit") + '</span><span class="library-card-date">' + escapeHTML(formatDate(story.createdAt)) + '</span></div>' +
    '<h3>' + escapeHTML(story.title || "Sans titre") + '</h3><p>' + escapeHTML(getExcerpt(story.text, 105)) + '</p>' +
    '<div class="library-card-bottom"><span>' + countWords(story.text).toLocaleString("fr-FR") + ' mots</span><button class="library-card-open" type="button" data-story-id="' + escapeHTML(story.id) + '">Ouvrir le récit →</button></div></article>'
  ).join("");
}

function formatDate(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "Récemment";
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function showLoadingStory() {
  document.getElementById("storyEmpty").hidden = true;
  document.getElementById("storyResult").hidden = true;
  const previous = document.getElementById("storyLoading");
  if (previous) previous.remove();
  const loading = document.createElement("div");
  loading.id = "storyLoading";
  loading.className = "loading-state";
  loading.innerHTML = '<div class="loading-orbit">✦</div><strong>Les mots prennent leur envol…</strong><span>Votre histoire s'écrit, phrase après phrase.</span>';
  document.getElementById("storyPanel").appendChild(loading);
}

function hideLoadingStory() {
  document.getElementById("storyLoading")?.remove();
}

function extractTitle(text) {
  const firstLine = String(text || "").trim().split("\n").find((line) => line.trim());
  if (!firstLine) return "Une histoire à découvrir";
  const match = firstLine.trim().match(/^#{1,2}\s+(.+)$/);
  return match ? match[1].replace(/[*_]/g, "").trim() : "Une histoire à découvrir";
}

function storyBodyWithoutTitle(text) {
  const clean = String(text || "").trim();
  return clean.replace(/^#{1,2}\s+.+(?:\r?\n)+/, "").trim() || clean;
}

function renderActiveStory(story) {
  activeStory = story;
  hideLoadingStory();
  document.getElementById("storyEmpty").hidden = true;
  const result = document.getElementById("storyResult");
  result.hidden = false;
  document.getElementById("storyMeta").textContent =
    (genreNames[story.genre] || "Récit") + "  ·  " + (story.style || "Style libre") + "  ·  " + formatDate(story.createdAt);
  document.getElementById("storyTitle").textContent = story.title || "Une histoire à découvrir";
  document.getElementById("storyBody").innerHTML = renderMarkdown(storyBodyWithoutTitle(story.text));
  document.getElementById("storyWordCount").textContent = countWords(story.text).toLocaleString("fr-FR") + " mots · " + (story.saved ? "Enregistré dans votre bibliothèque" : "Non enregistré");
  const sourceHolder = document.getElementById("storySourcesList");
  const hasSources = renderSources(sourceHolder, story.citations);
  document.getElementById("storySources").hidden = !hasSources;
  document.getElementById("saveStoryButton").textContent = story.saved ? "♥" : "♡";
  document.getElementById("saveStoryButton").title = story.saved ? "Retirer de la bibliothèque" : "Enregistrer dans la bibliothèque";
}

async function generateStory(variation) {
  const idea = document.getElementById("storyIdea").value.trim();
  if (idea.length < 8) {
    showToast("Ajoutez quelques mots à votre idée pour commencer.", true);
    document.getElementById("storyIdea").focus();
    return;
  }
  const button = document.getElementById("generateButton");
  const original = button.innerHTML;
  button.disabled = true;
  button.innerHTML = '<span class="generate-star">✧</span><span>La plume s’active…</span>';
  showLoadingStory();

  const payload = {
    idea,
    genre: document.getElementById("genreSelect").value,
    style: document.getElementById("styleSelect").value,
    audience: document.getElementById("audienceSelect").value,
    tone: document.getElementById("toneSelect").value,
    length: document.querySelector('input[name="length"]:checked')?.value || "medium",
    useWebSearch: document.getElementById("researchToggle").checked,
    variation: Boolean(variation),
    previousStory: variation && activeStory ? activeStory.text.slice(0, 5000) : ""
  };

  try {
    const response = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error(data.error || "La génération a échoué. Vérifiez la configuration du serveur.");
    const text = String(data.text || "").trim();
    if (!text) throw new Error("L'IA n'a pas renvoyé de texte. Réessayez.");
    const story = {
      id: "story-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
      title: extractTitle(text),
      text,
      genre: payload.genre,
      style: payload.style,
      createdAt: new Date().toISOString(),
      citations: Array.isArray(data.citations) ? data.citations : [],
      words: countWords(text),
      saved: false
    };
    renderActiveStory(story);
    showToast(payload.useWebSearch ? "Histoire créée avec recherche web." : "Votre histoire est prête !");
  } catch (error) {
    hideLoadingStory();
    document.getElementById("storyEmpty").hidden = false;
    showToast(error.message || "Une erreur est survenue.", true);
  } finally {
    button.disabled = false;
    button.innerHTML = original;
  }
}

function saveActiveStory() {
  if (!activeStory) return;
  const existingIndex = stories.findIndex((item) => item.id === activeStory.id);
  if (existingIndex >= 0) {
    stories.splice(existingIndex, 1);
    activeStory.saved = false;
    showToast("Histoire retirée de votre bibliothèque.");
  } else {
    activeStory.saved = true;
    stories.unshift({ ...activeStory, citations: activeStory.citations || [] });
    showToast("Histoire enregistrée dans votre bibliothèque.");
  }
  persistStories();
  renderActiveStory(activeStory);
}

function openSavedStory(id) {
  const story = stories.find((item) => item.id === id);
  if (!story) return;
  activeStory = { ...story, saved: true };
  document.getElementById("storyIdea").value = getExcerpt(story.text, 1400);
  document.getElementById("ideaCounter").textContent = document.getElementById("storyIdea").value.length + " / 1800";
  document.getElementById("genreSelect").value = story.genre || "fantasy";
  setPage("writer");
  renderActiveStory(activeStory);
}

async function copyActiveStory() {
  if (!activeStory) return;
  try {
    await navigator.clipboard.writeText(activeStory.title + "\n\n" + activeStory.text);
    showToast("Histoire copiée dans le presse-papiers.");
  } catch {
    showToast("La copie n'est pas disponible dans ce navigateur.", true);
  }
}

function downloadActiveStory() {
  if (!activeStory) return;
  const blob = new Blob([activeStory.title + "\n\n" + activeStory.text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = (activeStory.title || "mon-histoire").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() + ".txt";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  showToast("Téléchargement de votre histoire lancé.");
}

async function submitResearch(event) {
  event.preventDefault();
  const query = document.getElementById("researchQuery").value.trim();
  if (query.length < 3 || loadingResearch) return;
  loadingResearch = true;
  const button = document.getElementById("researchButton");
  button.disabled = true;
  button.textContent = "Recherche…";
  const results = document.getElementById("researchResults");
  const answer = document.getElementById("researchAnswer");
  results.hidden = false;
  answer.innerHTML = '<div class="loading-state" style="min-height:145px"><div class="loading-orbit">⌕</div><strong>Exploration du web en cours…</strong><span>Nous rassemblons des informations et des sources fiables.</span></div>';
  document.getElementById("researchSourcesList").innerHTML = "";
  try {
    const response = await fetch("/api/research", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error(data.error || "La recherche a échoué.");
    answer.innerHTML = renderMarkdown(data.text || "Aucun résultat disponible.");
    renderSources(document.getElementById("researchSourcesList"), data.citations);
    results.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    answer.textContent = error.message || "Une erreur est survenue.";
    showToast(error.message || "La recherche a échoué.", true);
  } finally {
    loadingResearch = false;
    button.disabled = false;
    button.innerHTML = 'Rechercher <span>↗</span>';
  }
}

document.addEventListener("click", (event) => {
  const pageLink = event.target.closest("[data-page-link]");
  if (pageLink) {
    event.preventDefault();
    setPage(pageLink.dataset.pageLink);
    return;
  }
  const storyLink = event.target.closest("[data-story-id]");
  if (storyLink) {
    openSavedStory(storyLink.dataset.storyId);
    return;
  }
  const genreCard = event.target.closest("[data-prompt]");
  if (genreCard) {
    document.getElementById("storyIdea").value = genreCard.dataset.prompt;
    document.getElementById("genreSelect").value = genreCard.dataset.genre;
    document.getElementById("ideaCounter").textContent = genreCard.dataset.prompt.length + " / 1800";
    setPage("writer");
    return;
  }
  const researchSuggestion = event.target.closest("[data-research]");
  if (researchSuggestion) {
    document.getElementById("researchQuery").value = researchSuggestion.dataset.research;
    document.getElementById("researchQuery").focus();
    return;
  }
});

document.getElementById("newStoryButton").addEventListener("click", () => {
  activeStory = null;
  document.getElementById("storyIdea").value = "";
  document.getElementById("ideaCounter").textContent = "0 / 1800";
  document.getElementById("storyEmpty").hidden = false;
  document.getElementById("storyResult").hidden = true;
  hideLoadingStory();
  setPage("writer");
  document.getElementById("storyIdea").focus();
});
document.getElementById("generateButton").addEventListener("click", () => generateStory(false));
document.getElementById("saveStoryButton").addEventListener("click", saveActiveStory);
document.getElementById("copyStoryButton").addEventListener("click", copyActiveStory);
document.getElementById("downloadStoryButton").addEventListener("click", downloadActiveStory);
document.getElementById("rewriteButton").addEventListener("click", () => generateStory(true));
document.getElementById("storyIdea").addEventListener("input", (event) => {
  document.getElementById("ideaCounter").textContent = event.target.value.length + " / 1800";
});
document.querySelectorAll('input[name="length"]').forEach((input) => {
  input.addEventListener("change", () => {
    document.querySelectorAll(".length-option").forEach((option) => option.classList.toggle("selected", option.querySelector("input").checked));
  });
});
document.getElementById("researchForm").addEventListener("submit", submitResearch);
document.getElementById("librarySearch").addEventListener("input", renderLibrary);
document.getElementById("mobileMenu").addEventListener("click", () => {
  document.getElementById("sidebar").classList.add("open");
  document.getElementById("mobileScrim").classList.add("visible");
});
document.getElementById("mobileScrim").addEventListener("click", () => {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("mobileScrim").classList.remove("visible");
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "n") {
    event.preventDefault();
    document.getElementById("newStoryButton").click();
  }
});

updateStats();
renderRecentStories();
renderLibrary();
