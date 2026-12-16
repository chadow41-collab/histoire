import { createResponse, readJsonBody, sendJson, textValue } from "../lib/openai.js";

export const config = {
  maxDuration: 60,
  api: { bodyParser: { sizeLimit: "1mb" } }
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { ok: false, error: "Méthode non autorisée." });
  }

  const body = readJsonBody(req);
  const query = textValue(body.query, 500);
  if (query.length < 3) return sendJson(res, 400, { ok: false, error: "Entrez une question ou un sujet à explorer." });

  const instructions = [
    "Tu es Plume Recherche, un assistant de recherche francophone rigoureux et pédagogique.",
    "Tu dois utiliser la recherche web pour répondre à la question. Privilégie les sources primaires, institutions, publications reconnues et documents de référence.",
    "Distingue clairement les faits établis des interprétations ou incertitudes. Pour les sujets qui évoluent, précise les dates et le contexte temporel. Ne fabrique jamais une source, une citation ou un chiffre.",
    "Rédige une synthèse claire en français avec un titre court, des sections et des points concrets. Ajoute à la fin une courte section « À retenir pour une histoire » avec des idées de détails, de décors ou de conflits que l'auteur pourrait exploiter.",
    "Les liens des sources seront affichés séparément par l'interface ; ne crée pas de bibliographie avec des URL inventées."
  ].join("\n");

  try {
    const result = await createResponse({
      model: process.env.OPENAI_RESEARCH_MODEL || "gpt-6.3-astra",
      instructions,
      input: "Fais une recherche documentée sur ce sujet et réponds en français :\n\n" + query,
      tools: [{ type: "web_search", search_context_size: "high" }],
      maxOutputTokens: 3000
    });
    if (!result.text) return sendJson(res, 502, { ok: false, error: "La recherche n'a produit aucun résultat. Réessayez." });
    return sendJson(res, 200, { ok: true, text: result.text, citations: result.citations });
  } catch (error) {
    return sendJson(res, error.status || 500, {
      ok: false,
      error: error.message || "Une erreur est survenue pendant la recherche."
    });
  }
}
