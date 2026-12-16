# Plume AI — Version 1.0

Plume AI est un atelier d'écriture francophone pour imaginer des récits, effectuer des recherches web documentées et conserver ses créations.

## Fonctionnalités

- Génération d'histoires : genre, style, public, ambiance et longueur personnalisables.
- Recherche web intégrée à la génération, avec liens des sources consultées.
- Espace de recherche indépendant pour explorer un sujet et obtenir une synthèse sourcée.
- Variantes de récits pour explorer d'autres intrigues à partir de la même idée.
- Bibliothèque locale : enregistrer, retrouver, rechercher, copier et télécharger ses histoires.
- Interface responsive, adaptée aux ordinateurs, tablettes et mobiles.
- Clé OpenAI conservée côté serveur, jamais dans le navigateur.
- Limitation basique du nombre de requêtes et en-têtes HTTP de sécurité.

## Démarrage en local

Prérequis : Node.js 20 ou plus récent.

~~~bash
git clone https://github.com/chadow41-collab/histoire.git
cd histoire
~~~

Créez un fichier .env à partir de .env.example, puis renseignez votre clé API :

~~~env
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-6.2-sol
OPENAI_RESEARCH_MODEL=gpt-6.3-astra
PORT=3000
~~~

Démarrez ensuite le serveur :

~~~bash
npm install
npm start
~~~

Ouvrez http://localhost:3000.

Pour vérifier la syntaxe du projet : npm test.

## Déploiement Render

Le dépôt est compatible avec un service web Node.js Render.

- Repository : https://github.com/chadow41-collab/histoire
- Branch : main
- Runtime : Node
- Build command : npm install
- Start command : npm start
- Health check path : /api/health
- Region : Frankfurt (Europe)

Ajoutez ces variables d'environnement dans Render :

| Variable | Valeur |
| --- | --- |
| OPENAI_API_KEY | Votre clé API OpenAI (secrète) |
| OPENAI_MODEL | gpt-6.2-sol |
| OPENAI_RESEARCH_MODEL | gpt-6.3-astra |

Ne publiez jamais votre clé API dans GitHub ni dans le code JavaScript exécuté dans le navigateur.

## Déploiement Vercel

Le projet garde aussi ses fonctions serverless dans le dossier api/ et sa configuration vercel.json. Vous pouvez importer le dépôt dans Vercel et définir les mêmes variables d'environnement dans Project Settings → Environment Variables. Après tout changement de variable, relancez un déploiement.

## API

- GET /api/health : indique si le serveur répond et si une clé API est configurée.
- POST /api/generate : génère une histoire. Accepte idea, genre, style, audience, tone, length, useWebSearch et variation.
- POST /api/research : recherche un sujet sur le web et produit une synthèse avec ses citations.

La recherche web utilise l'outil web_search de l'API OpenAI Responses.

## Coûts et limites

L'API OpenAI est facturée séparément de l'abonnement ChatGPT. Les générations consomment des jetons et les recherches web peuvent ajouter des frais d'outil. Consultez la tarification de l'API : https://platform.openai.com/pricing.

La bibliothèque de cette première version utilise le stockage local du navigateur : elle n'est pas synchronisée entre plusieurs appareils et peut être perdue si les données du navigateur sont effacées.

Avant une ouverture publique à grande échelle, ajoutez une authentification, un quota utilisateur et une base de données distante. Protégez aussi votre compte API avec des plafonds de dépenses.

## Arborescence

~~~text
.
├── api/
│   ├── generate.js
│   └── research.js
├── lib/
│   └── openai.js
├── app.js
├── index.html
├── styles.css
├── favicon.svg
├── server.js
├── package.json
├── vercel.json
└── README.md
~~~
