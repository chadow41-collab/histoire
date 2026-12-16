import { createResponse, readJsonBody, sendJson, textValue } from "../lib/openai.js";

export const config = {
  maxDuration: 60,
  api: { bodyParser: { sizeLimit: "1mb" } }
};

const allowedGenres = ["fantasy", "science-fiction", "mystere", "aventure", "romance", "conte", "thriller", "drame", "historique", "libre"];
const allowedLengths = {
  short: "une nouvelle de 500 à 800 mots, avec une intrigue complète et une fin satisfaisante",
  medium: "un récit de 1 000 à 1 400 mots, avec une progression dramatique riche et une vraie conclusion",
  long: "une grande histoire de 1 800 à 2 400 mots, avec plusieurs scènes, des personnages nuancés et un dénouement développé"
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { ok: false, error: "Méthode non autorisée." });
  }

  const body = readJsonBody(req);
  const idea = textValue(body.idea, 1800);
  if (idea.length < 8) return sendJson(res, 400, { ok: false, error: "Décrivez votre idée en au moins quelques mots." });

  const genre = allowedGenres.includes(body.genre) ? body.genre : "fantasy";
  const length = allowedLengths[body.length] ? body.length : "medium";
  const style = textValue(body.style, 100) || "Poétique et imagé";
  const audience = textValue(body.audience, 100) || "Adolescents et adultes";
  const tone = textValue(body.tone, 100) || "Émerveillante et pleine d'espoir";
  const useWebSearch = body.useWebSearch === true;
  const variation = body.variation === true;
  const previousStory = variation ? textValue(body.previousStory, 5000) : "";

  const instructions = [
    "Tu es Plume, une romancière et éditrice francophone expérimentée. Tu écris des histoires originales, incarnées, précises et agréables à lire.",
    "Écris exclusivement en français naturel, avec une grammaire irréprochable. Montre les émotions par les gestes, les choix, les détails sensoriels et les dialogues plutôt que par des explications abstraites.",
    "Construis une véritable intrigue : un personnage identifiable, un désir, un obstacle, une progression, des enjeux, des surprises cohérentes et une conclusion satisfaisante. Évite les clichés faciles, les répétitions et les fins expédiées.",
    "Respecte strictement le public visé et l'ambiance demandée. Ne copie aucun texte existant et n'imite pas le style exact d'un auteur vivant. Une référence d'ambiance doit rester générale.",
    "Commence par un titre original au format Markdown « # Titre ». Puis écris le récit avec des paragraphes aérés et, lorsque c'est utile, des dialogues bien présentés. Ne mets pas de commentaire sur ton processus et ne présente pas de plan à la place de l'histoire.",
    "Si une recherche web est activée, utilise-la pour vérifier les éléments factuels utiles au décor ou à l'époque. Ne transforme pas les informations recherchées en faits inventés. Le récit reste une fiction ; les références consultées seront montrées séparément dans l'interface."
  ].join("\n");

  const variationInstruction = variation && previousStory
    ? "\nÉcris une nouvelle version réellement différente de la précédente : change le déroulement, les scènes, les dialogues et les rebondissements tout en gardant l'idée de départ. Ne résume pas et ne reformule pas simplement le même texte.\nAncienne version (pour contexte uniquement) :\n" + previousStory
    : "";

  const input = [
    "Écris une histoire avec les paramètres suivants :",
    "Idée de départ : " + idea,
    "Genre : " + genre,
    "Style : " + style,
    "Public : " + audience,
    "Ambiance : " + tone,
    "Longueur : " + allowedLengths[length] + ".",
    "Le texte doit être prêt à lire, cohérent du début à la fin, sans préambule ni explication.",
    variationInstruction
  ].join("\n\n");

  const tools = useWebSearch ? [{ type: "web_search", search_context_size: "medium" }] : [];
  try {
    const result = await createResponse({
      model: useWebSearch ? (process.env.OPENAI_RESEARCH_MODEL || "gpt-6.3-astra") : (process.env.OPENAI_MODEL || "gpt-6.2-sol"),
      instructions,
      input,
      tools,
      maxOutputTokens: length === "long" ? 6200 : length === "medium" ? 4200 : 2600
    });
    if (!result.text) return sendJson(res, 502, { ok: false, error: "Le modèle n'a pas renvoyé de récit. Réessayez." });
    return sendJson(res, 200, {
      ok: true,
      text: result.text,
      citations: result.citations,
      researched: useWebSearch
    });
  } catch (error) {
    return sendJson(res, error.status || 500, {
      ok: false,
      error: error.message || "Une erreur est survenue pendant la génération."
    });
  }
}
