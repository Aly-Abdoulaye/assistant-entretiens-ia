# 🎯 InterviewPro — Assistant d'entraînement aux entretiens

> Projet d'application IA · **Projet 4** : simuler un recruteur spécialisé dans un domaine précis, qui pose des questions et évalue la pertinence des réponses.

InterviewPro est une **application web** qui fait passer au candidat un entretien d'embauche réaliste avec un **recruteur virtuel propulsé par l'IA** (Google Gemini). Le candidat répond **par écrit, à l'oral ou en vidéo live**. Chaque réponse est notée et commentée. À la fin, il reçoit un **bilan détaillé**. Toutes ses sessions sont conservées dans un **historique** et suivies dans un **tableau de bord statistique**.

---

## ✨ Fonctionnalités

| Catégorie | Détail |
|---|---|
| **Tous les domaines** | Informatique, commerce, finance, marketing, RH, santé, ingénierie, droit, éducation, logistique, hôtellerie… et « Autre domaine » libre |
| **Personnalisation** | Poste, entreprise, niveau (stage → direction), type d'entretien (mixte, RH, technique), personnalité du recruteur (bienveillant, professionnel, exigeant), nombre de questions, **offre d'emploi** et **CV** à coller, langue (FR/EN) |
| **IA (Gemini)** | Génération du plan d'entretien, évaluation de chaque réponse (note /10, points forts, axes d'amélioration, réponse modèle), **questions de relance** adaptées, bilan final avec 5 critères |
| **Entretien en temps réel** | Conversation **voix à voix** comme un vrai entretien (Gemini Live API) : vous parlez naturellement, le recruteur répond avec sa voix, on peut **lui couper la parole**, transcription en direct des deux voix, le recruteur **voit** le candidat via la webcam |
| **Avatar humain réaliste** | Visages photoréalistes de recruteurs fictifs **générés par IA** (Gemini), fournis avec l'app (`assets/avatars`) ; import d'un autre portrait ou génération par l'API possibles, animé : respiration, mouvements de tête, **lèvres synchronisées** sur la voix |
| **Fichiers joints** | Offre d'emploi / appel d'offres et CV à **joindre** (PDF, Word .docx, texte, photo ou PDF scanné lu par l'IA) ou à coller |
| **Texte** | Réponse écrite, raccourci `Ctrl + Entrée` pour envoyer |
| **Voix** | Le recruteur **parle** (synthèse vocale) et le candidat **répond à l'oral** (reconnaissance vocale), mode **mains libres** |
| **Vidéo live** | Webcam du candidat en incrustation façon visioconférence, avatar animé du recruteur, **enregistrement vidéo** de la session à revoir ou télécharger |
| **Statistiques** | Score global /100, radar des compétences, score par question, durée, débit oral (mots/min), mots de remplissage (« euh », « du coup »…), part des réponses orales |
| **Historique** | Liste filtrable et triable des sessions, consultation des anciens bilans, suppression, **export / import JSON** |
| **Tableau de bord** | Évolution du score, progression, moyenne par domaine, compétences moyennes, thèmes à travailler en priorité |
| **Export** | Bilan en **PDF** (impression), données en JSON, vidéo en WebM |
| **Mode hors ligne** | Sans clé API : banque de questions par domaine et évaluation heuristique, pour pouvoir faire une démo partout |

## 🎨 Expérience utilisateur

L'interface est **sombre, premium et immersive**, tout en restant pensée pour **mettre le candidat à l'aise** :

- **Ambiance « futuriste »** : fond aurore animé, cartes en verre dépoli avec halo qui suit la souris, dégradés néon violet / cyan, boutons lumineux. Un **thème clair** reste disponible en un clic.
- **Recruteur IA holographique** : un orbe animé avec anneaux lumineux qui **parle** (barres de voix), **écoute** (il réagit en direct au volume de votre micro) et **réfléchit** (anneaux accélérés).
- **Accueil spectaculaire** : salutation par prénom, orbe flottant entouré de cartes d'indicateurs, résumé de progression, derniers entretiens, conseil du jour, entraînement express en 3 questions.
- **Configuration en 3 étapes** (domaine → poste et profil → style) avec récapitulatif permanent et suggestions de postes.
- **Salle d'attente** : test de la caméra, vumètre du micro, écoute de la voix du recruteur, **respiration guidée** pour réduire le stress.
- **Entretien en mode visio** : webcam du candidat, **bouton pause** qui arrête le chronomètre, conseils à la demande, raccourcis clavier (M micro, R répéter, H conseil, P pause, C caméra).
- **Bilan encourageant** : jauge lumineuse, radar des compétences, comparaison avec la session précédente du même domaine.
- **Accessibilité** : taille du texte réglable, réduction des animations, navigation au clavier.

## 🌐 Démo en ligne

- **Application (IA intégrée)** : https://assistant-entretiens-ia.vercel.app/
- Version GitHub Pages : https://aly-abdoulaye.github.io/assistant-entretiens-ia/

## 🔐 IA intégrée (aucune clé à saisir)

L'application fournit l'IA **par défaut** : l'utilisateur n'a rien à configurer.
La clé Gemini n'est **jamais** dans le code ni dans le navigateur : elle reste sur le serveur,
dans un petit relais sécurisé (`api/gemini.js`, fonction serverless Vercel).

```
Navigateur ──▶ /api/gemini (Vercel, clé secrète en variable d'environnement) ──▶ Google Gemini
```

Protections du relais : liste blanche des modèles, taille des requêtes limitée, nombre de réponses
limité par adresse IP (60 par heure par défaut), filtrage des origines autorisées, aucune fuite de la clé dans les erreurs.
Un utilisateur peut toujours coller **sa propre clé** dans ⚙️ Paramètres (elle est alors prioritaire).

### Déployer sur Vercel (gratuit)

1. Créez une clé gratuite sur [Google AI Studio](https://aistudio.google.com/apikey).
2. Sur [vercel.com](https://vercel.com), connectez-vous avec GitHub puis **Add New → Project** et importez ce dépôt (aucun réglage de build).
3. Dans **Environment Variables**, ajoutez `GEMINI_API_KEY` = votre clé, puis **Deploy**.
4. L'application est en ligne sur `https://<nom-du-projet>.vercel.app` avec l'IA déjà active.

Variables optionnelles : `GEMINI_MODEL` (modèle par défaut), `RATE_LIMIT` et `RATE_WINDOW_MIN`
(limite par IP), `ALLOWED_ORIGINS` (ex. `https://aly-abdoulaye.github.io`).
Pour que la version **GitHub Pages** utilise aussi l'IA intégrée, renseignez `proxyUrl` dans `js/config.js`
avec l'adresse `https://<nom-du-projet>.vercel.app/api/gemini`.

## 🚀 Démarrage rapide

Aucune installation et aucun serveur ne sont nécessaires : c'est une application 100 % front-end (HTML, CSS, JavaScript).

```bash
git clone https://github.com/<votre-compte>/assistant-entretiens-ia.git
cd assistant-entretiens-ia
# Option 1 : ouvrir index.html dans Chrome ou Edge
# Option 2 (recommandé, nécessaire pour la caméra et le micro sur certains navigateurs) :
python -m http.server 8000
# puis ouvrir http://localhost:8000
```

### Activer l'IA

1. Créez une clé API gratuite sur [Google AI Studio](https://aistudio.google.com/apikey).
2. Dans l'application, cliquez sur ⚙️ **Paramètres**, collez la clé et cliquez sur **Tester**.
3. Choisissez le modèle (par défaut `gemini-3.5-flash` ; un modèle retiré par Google est remplacé automatiquement) puis **Enregistrer**.

La clé est stockée uniquement dans le navigateur (`localStorage`) et n'est envoyée qu'à l'API Google.

### Mettre en ligne avec GitHub Pages

Dans le dépôt GitHub : **Settings → Pages → Source : Deploy from a branch → `main` / `(root)`**. L'application est alors accessible sur `https://<votre-compte>.github.io/assistant-entretiens-ia/` (HTTPS, donc caméra et micro autorisés).

## 🧭 Utilisation

1. **Configuration** : choisissez le domaine, le poste, le niveau, le type d'entretien et le style du recruteur. Collez éventuellement l'offre d'emploi et votre CV.
2. **Plan** : l'IA prépare les questions (masquées par défaut pour plus de réalisme). Activez la vidéo, l'enregistrement, le mode mains libres, le retour immédiat et les relances.
3. **Entretien live** : le recruteur vous accueille puis pose les questions à voix haute. Répondez au micro 🎙️ ou au clavier. Les boutons permettent de couper la caméra ou la voix, de répéter la question, d'afficher un conseil et de terminer l'entretien.
4. **Bilan** : score global, verdict, radar des compétences, indicateurs, points forts, axes d'amélioration, plan d'action, détail et réponse modèle pour chaque question, vidéo à revoir.
5. **Historique et Statistiques** : suivez votre progression au fil des sessions.

## 🛠️ Technologies

| Besoin | Technologie |
|---|---|
| Interface | HTML5, CSS3 (glassmorphism, animations, responsive), JavaScript ES2020 sans framework |
| IA | API **Google Gemini** (`generateContent`, sortie JSON structurée via `responseSchema`) |
| Temps réel | **Gemini Live API** (WebSocket, audio PCM 16 kHz → 24 kHz, `AudioWorklet`), jetons temporaires créés par le serveur |
| Avatar | Modèle d'image Gemini + animation `canvas` pilotée par le volume de la voix (`AnalyserNode`) |
| Fichiers | `pdf.js` (PDF), `mammoth.js` (Word), lecture IA pour les images |
| Serveur | Fonctions serverless **Vercel** (`api/`) : relais IA, jetons temps réel, avatar ; la clé reste secrète |
| Voix du recruteur | Web Speech API : `speechSynthesis` |
| Réponse orale | Web Speech API : `SpeechRecognition` (Chrome, Edge) |
| Vidéo live | `getUserMedia` + `MediaRecorder` |
| Persistance | `localStorage` (paramètres, sessions) + `IndexedDB` (vidéos) |
| Graphiques | SVG natif (jauge, courbe, radar, barres), sans librairie |

## 📁 Structure du projet

```
assistant-entretiens-ia/
├── index.html          # Structure des écrans (configuration, plan, entretien, bilan, historique, stats)
├── css/style.css       # Thème sombre, composants, responsive, styles d'impression PDF
├── js/
│   ├── config.js       # Domaines, niveaux, styles, critères, banque de questions hors ligne
│   ├── util.js         # Échappement HTML, toasts, modales, formatage
│   ├── storage.js      # localStorage + IndexedDB
│   ├── ai.js           # Client Gemini, prompts, schémas JSON, moteur hors ligne
│   ├── media.js        # Synthèse vocale, reconnaissance vocale, webcam, enregistrement
│   ├── live.js         # Entretien voix à voix en temps réel (Gemini Live, WebSocket)
│   ├── avatar.js       # Avatar humain généré par IA et animation des lèvres
│   ├── files.js        # Import de CV / offre (PDF, Word, texte, image)
│   ├── vendor/         # pdf.js et mammoth.js (licences incluses)
│   ├── analytics.js    # Indicateurs d'une session et statistiques globales
│   ├── charts.js       # Graphiques SVG
│   └── app.js          # Contrôleur : navigation, déroulé de l'entretien, rendu
├── api/                # Fonctions serveur Vercel : gemini.js, live-token.js, avatar.js
├── docs/conception.md  # Dossier de conception (cas d'utilisation, diagrammes UML, contraintes)
└── assets/favicon.svg
```

## 🌐 Compatibilité

| Navigateur | Texte | Voix du recruteur | Réponse orale | Vidéo |
|---|---|---|---|---|
| Chrome / Edge (ordinateur) | ✅ | ✅ | ✅ | ✅ |
| Safari | ✅ | ✅ | ⚠️ partiel | ✅ |
| Firefox | ✅ | ✅ | ❌ (réponse écrite) | ✅ |

La caméra et le micro exigent une page servie en **HTTPS** ou sur **localhost**.

## 🔒 Confidentialité

- Aucune base de données distante : tout reste dans le navigateur de l'utilisateur.
- Seuls les textes de l'entretien (questions et réponses) sont envoyés à l'API Gemini lorsque l'IA est activée. La vidéo et l'audio ne quittent jamais l'appareil (la transcription vocale est gérée par le navigateur).

## 📄 Documentation

Le dossier de conception (cas d'utilisation, diagrammes de classes, de séquence et d'activité, architecture et contraintes) se trouve dans [`docs/conception.md`](docs/conception.md).

## 📜 Licence

Projet académique distribué sous licence MIT.
