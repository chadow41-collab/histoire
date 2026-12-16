# Plume AI — L'atelier des histoires

Plume AI est une application web francophone pour imaginer, écrire, documenter et conserver des histoires avec l'IA. Elle propose une interface responsive, un atelier d'écriture paramétrable, une recherche web avec sources, une bibliothèque locale et l'export des récits en texte brut.

## Fonctionnalités

- **Génération d'histoires** : idée de départ, genre, style, public, ambiance et longueur personnalisables.
- **Recherche web** : recherche intégrée à la génération, ou recherche documentaire indépendante depuis l'espace Recherche.
- **Sources consultables** : les annotations de citation de l'API sont transformées en liens cliquables.
- **Variantes** : demander une autre version d'un récit sans simplement reformuler le premier.
- **Bibliothèque personnelle** : sauvegarde dans le stockage local du navigateur, recherche dans les titres et les textes.
- **Export et copie** : télécharger un récit en fichier .txt ou le copier.
- **Interface responsive** : navigation latérale sur ordinateur, menu adapté aux mobiles.
- **Clé protégée** : les appels OpenAI sont effectués depuis les fonctions serveur, jamais depuis le JavaScript du navigateur.

## Architecture

- index.html, styles.css, app.js : interface front-end sans framework ni étape de compilation.
- api/generate.js : fonction serveur de génération de récits.
- api/research.js : fonction serveur de recherche documentaire.
- lib/openai.js : client serveur minimal pour l'API OpenAI Responses.
- vercel.json : configuration du déploiement et des en-têtes HTTP.

La recherche web s'appuie sur l'outil web_search de l'API Responses. Les références renvoyées dans les annotations de l'API sont affichées sous la réponse.

## Déploiement recommandé : Vercel

1. Ouvrez [Vercel](https://vercel.com/) et importez le dépôt GitHub chadow41-collab/histoire.
2. Gardez les paramètres de déploiement par défaut : aucune commande de build n'est nécessaire.
3. Dans **Project Settings → Environment Variables**, ajoutez :
   - OPENAI_API_KEY : votre clé API OpenAI.
   - OPENAI_MODEL : facultatif, modèle de rédaction. Par défaut : gpt-6.2-sol.
   - OPENAI_RESEARCH_MODEL : facultatif, modèle de recherche. Par défaut : gpt-6.3-astra.
4. Déployez le projet. Les fonctions présentes dans le dossier api/ seront publiées en même temps que le site.

Après avoir modifié les variables d'environnement, relancez un déploiement pour appliquer les changements.

## Lancer en local

Prérequis : Node.js 20 ou plus récent et un compte Vercel.

1. Clonez le dépôt.
2. Installez la CLI Vercel : npm install -g vercel.
3. Copiez .env.example vers .env.local, puis renseignez OPENAI_API_KEY.
4. Lancez npm run dev.
5. Ouvrez l'adresse locale affichée par Vercel.

La commande npm run check vérifie la syntaxe JavaScript des fichiers du projet.

## Coûts et sécurité

- L'API OpenAI est facturée séparément de l'abonnement ChatGPT. Le compte API doit disposer d'un moyen de paiement ou d'un crédit utilisable.
- Les recherches web peuvent entraîner des frais d'outil et de jetons supplémentaires. Consultez la tarification de l'API : https://platform.openai.com/pricing.
- Ne placez jamais votre clé API dans app.js, dans une variable JavaScript publique ou dans un fichier versionné.
- Les histoires sont enregistrées dans localStorage : elles restent dans le navigateur qui les a créées et ne sont pas synchronisées entre appareils.
- Cette première version ne comporte pas de compte utilisateur ni de base de données distante. Toute personne pouvant accéder au site déployé peut appeler les fonctions IA ; configurez des limites de dépenses dans votre compte API et ajoutez une authentification avant une ouverture publique à grande échelle.

## Personnalisation

Le front-end est volontairement léger pour faciliter les modifications. Les modèles peuvent être changés via les variables d'environnement. Les textes, genres, styles et choix de longueur de l'atelier sont définis dans index.html, app.js et api/generate.js.
