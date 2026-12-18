# Dossier de conception — InterviewPro

Assistant d'entraînement aux entretiens (Projet 4).

## 1. Présentation

### 1.1 Problématique
Les candidats manquent d'occasions de s'entraîner à l'entretien d'embauche dans des conditions réalistes et d'obtenir un retour objectif sur leurs réponses. Les simulations avec un proche sont rares, peu spécialisées et rarement évaluées.

### 1.2 Objectif
Fournir une application web qui simule un **recruteur spécialisé dans un domaine précis**, qui **pose des questions adaptées** au poste et au niveau, **évalue la pertinence** de chaque réponse et restitue un **bilan chiffré**, avec un suivi de la progression dans le temps.

### 1.3 Périmètre
- Tous les domaines professionnels (12 domaines prédéfinis + domaine libre).
- Interaction en texte, voix et vidéo live.
- Niveau de réalisation « professionnel » : IA, voix, statistiques et historique.

## 2. Acteurs

| Acteur | Type | Rôle |
|---|---|---|
| Candidat | Principal (humain) | Configure, passe l'entretien, consulte ses résultats |
| Recruteur IA (Google Gemini) | Secondaire (système externe) | Génère les questions, évalue les réponses, rédige le bilan |
| Navigateur | Secondaire (système) | Fournit la synthèse et la reconnaissance vocales, la caméra, le stockage local |

## 3. Cas d'utilisation

```mermaid
flowchart LR
    C((Candidat))
    IA((Recruteur IA<br/>Gemini))
    subgraph Système InterviewPro
        UC1[Configurer l'entretien]
        UC2[Générer le plan d'entretien]
        UC3[Passer l'entretien live]
        UC4[Répondre par écrit]
        UC5[Répondre à l'oral]
        UC6[Activer la vidéo live / enregistrer]
        UC7[Évaluer une réponse]
        UC8[Poser une question de relance]
        UC9[Consulter le bilan]
        UC10[Exporter le bilan PDF / JSON / vidéo]
        UC11[Consulter l'historique]
        UC12[Consulter les statistiques]
        UC13[Gérer les paramètres / clé API]
    end
    C --> UC1 --> UC2
    C --> UC3
    UC3 -. include .-> UC7
    UC3 -. extend .-> UC4
    UC3 -. extend .-> UC5
    UC3 -. extend .-> UC6
    UC7 -. extend .-> UC8
    C --> UC9 -. extend .-> UC10
    C --> UC11
    C --> UC12
    C --> UC13
    UC2 --- IA
    UC7 --- IA
    UC9 --- IA
```

### Description textuelle du cas principal : « Passer l'entretien live »

| Élément | Description |
|---|---|
| Acteur principal | Candidat |
| Préconditions | Un plan d'entretien a été généré |
| Scénario nominal | 1. Le candidat rejoint l'entretien. 2. Le système active la caméra (si demandé) et démarre le chronomètre. 3. Le recruteur se présente oralement. 4. Le recruteur pose la question courante (texte + voix). 5. Le candidat répond par écrit ou à l'oral. 6. Le système envoie la réponse à l'IA qui renvoie une note, un commentaire et éventuellement une relance. 7. Le système affiche le retour et enchaîne (relance ou question suivante). 8. Après la dernière question, le système calcule les indicateurs, demande le bilan à l'IA, enregistre la session et affiche le bilan. |
| Scénarios alternatifs | 5a. Le candidat passe la question : note 0, pas d'appel à l'IA. 5b. Le candidat termine l'entretien plus tôt : le bilan est calculé sur les réponses données. 6a. L'API est indisponible (quota, réseau, clé invalide) : le moteur hors ligne prend le relais et l'utilisateur est averti. 2a. Caméra refusée : l'entretien continue sans vidéo. |
| Postconditions | La session (réponses, évaluations, indicateurs, bilan) est enregistrée dans l'historique ; la vidéo éventuelle est stockée dans IndexedDB. |

## 4. Architecture

Application **monopage (SPA) sans serveur** : toute la logique s'exécute dans le navigateur, seul l'appel au modèle d'IA sort vers l'API Google.

```mermaid
flowchart TB
    subgraph Navigateur
        UI[index.html + style.css<br/>Vues : configuration, plan, entretien, bilan, historique, stats]
        APP[app.js<br/>Contrôleur et machine à états]
        AI[ai.js<br/>Client Gemini + moteur hors ligne]
        MEDIA[media.js<br/>TTS · STT · Webcam · MediaRecorder]
        AN[analytics.js<br/>Indicateurs et statistiques]
        CH[charts.js<br/>Graphiques SVG]
        ST[storage.js]
        LS[(localStorage<br/>paramètres, sessions)]
        IDB[(IndexedDB<br/>vidéos)]
        WS[[Web Speech API]]
        CAM[[getUserMedia]]
    end
    GEM[(API Google Gemini<br/>generateContent)]
    UI <--> APP
    APP --> AI --> GEM
    APP --> MEDIA
    MEDIA --> WS
    MEDIA --> CAM
    APP --> AN
    APP --> CH
    APP --> ST
    ST --> LS
    ST --> IDB
```

## 5. Diagramme de classes (modèle de données)

```mermaid
classDiagram
    class Settings {
        +string apiKey
        +string model
        +string recruiterName
        +string voiceName
        +number voiceRate
        +bool handsFree
        +bool recordVideo
        +bool instantFeedback
        +bool followUps
    }
    class Setup {
        +string domain
        +string customDomain
        +string role
        +string company
        +string level
        +string type
        +string style
        +int count
        +string jobOffer
        +string cv
        +string language
    }
    class Plan {
        +string roleTitle
        +string intro
        +Question[] questions
        +string source
    }
    class Question {
        +string category
        +string question
        +string tip
        +string[] keyPoints
    }
    class Session {
        +string id
        +number date
        +string roleTitle
        +string source
        +string model
        +bool hasVideo
    }
    class Turn {
        +string category
        +string question
        +string answer
        +string mode
        +bool isFollowUp
        +int speakingSec
        +int responseSec
    }
    class Evaluation {
        +number score
        +string reaction
        +string feedback
        +string[] strengths
        +string[] improvements
        +string idealAnswer
        +string followUp
    }
    class Metrics {
        +int duration
        +int answered
        +int totalWords
        +int fillerCount
        +int wpm
        +int voiceShare
        +int avgResponseSec
    }
    class Report {
        +int globalScore
        +string verdict
        +string summary
        +Criteria criteria
        +string[] strengths
        +string[] improvements
        +string[] recommendations
    }
    class Criteria {
        +int pertinence
        +int clarte
        +int structure
        +int expertise
        +int communication
    }
    Plan "1" *-- "3..10" Question
    Session "1" *-- "1" Setup
    Session "1" *-- "*" Turn
    Turn "1" *-- "1" Evaluation
    Session "1" *-- "1" Metrics
    Session "1" *-- "1" Report
    Report "1" *-- "1" Criteria
```

## 6. Diagramme de séquence — une question

```mermaid
sequenceDiagram
    actor C as Candidat
    participant UI as Interface (app.js)
    participant V as Voix (media.js)
    participant IA as ai.js
    participant G as API Gemini
    participant S as storage.js

    UI->>V: speak(question)
    V-->>C: Voix du recruteur + avatar animé
    alt Mode mains libres
        UI->>V: startListening()
        C->>V: Réponse orale
        V-->>UI: Transcription en temps réel
    else Réponse écrite
        C->>UI: Saisie au clavier
    end
    C->>UI: Envoyer
    UI->>IA: evaluateAnswer(setup, turn, historique)
    IA->>G: generateContent (prompt + responseSchema)
    alt Réponse OK
        G-->>IA: JSON {score, feedback, followUp…}
    else Erreur (quota, réseau, clé)
        IA-->>UI: Erreur
        UI->>IA: évaluation hors ligne
    end
    IA-->>UI: Évaluation
    UI-->>C: Retour du coach (note /10)
    alt Relance proposée
        UI->>V: speak(réaction + relance)
    else Question suivante
        UI->>V: speak(réaction + question suivante)
    end
    Note over UI,S: En fin d'entretien : finalReport() puis saveSession()
```

## 7. Diagramme d'activité — déroulé complet

```mermaid
flowchart TD
    A([Début]) --> B[Configurer domaine, poste, niveau, type, style]
    B --> C{"IA disponible ? (clé perso ou relais intégré)"}
    C -- Oui --> D[Générer le plan avec Gemini]
    C -- Non --> E[Plan depuis la banque de questions]
    D -- Erreur --> E
    D --> F[Afficher le plan et les options]
    E --> F
    F --> G[Démarrer : caméra, chrono, introduction]
    G --> H[Poser la question]
    H --> I{Réponse ?}
    I -- Passer --> K
    I -- Texte / Voix --> J[Évaluer la réponse]
    J --> L{Relance proposée et autorisée ?}
    L -- Oui --> M[Poser la relance] --> I
    L -- Non --> K{Dernière question ?}
    K -- Non --> H
    K -- Oui --> N[Calculer les indicateurs]
    N --> O[Générer le bilan]
    O --> P[Enregistrer session et vidéo]
    P --> Q[Afficher le bilan]
    Q --> R([Fin])
```

## 8. Diagramme d'états — écran d'entretien

```mermaid
stateDiagram-v2
    [*] --> Parle : question posée
    Parle --> Écoute : fin de la synthèse (mains libres)
    Parle --> Attente : fin de la synthèse
    Attente --> Écoute : clic micro
    Écoute --> Attente : clic micro / silence
    Attente --> Analyse : Envoyer
    Écoute --> Analyse : Envoyer
    Analyse --> Parle : question suivante / relance
    Analyse --> Bilan : dernière question
    Bilan --> [*]
```

## 9. Évaluation des réponses

### 9.1 Avec l'IA
Chaque appel à Gemini combine :
- une **instruction système** qui définit le rôle (recruteur expert du domaine, ton selon le style, langue, sortie JSON uniquement) ;
- un **contexte** (domaine, poste, niveau, type, entreprise, offre d'emploi, CV) ;
- un **schéma JSON** (`responseSchema`) qui garantit une sortie exploitable directement.

La note /10 prend en compte la pertinence, la précision, la structure (méthode STAR) et les exemples concrets. Le bilan final note 5 critères sur 100 : pertinence, clarté, structure, maîtrise du métier, communication.

### 9.2 Hors ligne (secours)
Score heuristique sur 10 :
- développement de la réponse (nombre de mots) : jusqu'à 4 points ;
- notions clés attendues repérées : jusqu'à 3 points ;
- marqueurs de structure et d'exemples (STAR) : jusqu'à 2 points ;
- présence de résultats chiffrés : 1 point ;
- pénalité pour les mots de remplissage : jusqu'à −1,5 point.

### 9.3 Indicateurs calculés localement
Durée, temps de réponse, mots par réponse, débit oral (mots par minute de parole), nombre de mots de remplissage, part des réponses orales.

## 10. Contraintes

### 10.1 Contraintes fonctionnelles
- Couvrir tous les domaines professionnels, y compris un domaine libre.
- Trois modes d'interaction : texte, voix, vidéo live.
- Évaluer chaque réponse et produire un bilan global.
- Conserver un historique et des statistiques de progression.

### 10.2 Contraintes techniques
| Contrainte | Réponse apportée |
|---|---|
| Caméra et micro exigent un contexte sécurisé | Servir en HTTPS (GitHub Pages) ou sur `localhost` |
| Reconnaissance vocale absente de Firefox | Détection de la fonctionnalité, repli sur la réponse écrite |
| Chrome coupe la reconnaissance après un silence | Redémarrage automatique tant que le candidat écoute |
| `onend` de la synthèse vocale parfois non déclenché | Minuteur de sécurité proportionnel à la longueur du texte |
| Quotas et erreurs de l'API | Nouvelles tentatives avec délai croissant (429, 5xx), puis bascule sur le moteur hors ligne |
| Sortie du modèle non structurée | `responseMimeType: application/json` + `responseSchema` |
| Vidéos trop lourdes pour `localStorage` | Stockage des vidéos dans IndexedDB |

### 10.3 Contraintes non fonctionnelles
- **Ergonomie** : interface en français, responsive (ordinateur, tablette, mobile), retours visuels (toasts, états de l'avatar).
- **Performance** : aucune dépendance lourde, graphiques en SVG natif.
- **Temps réel** : l'entretien vocal passe par la Gemini Live API. Le serveur crée un jeton temporaire (quelques minutes, 2 utilisations) verrouillé sur la configuration de l'entretien ; le navigateur se connecte en WebSocket avec ce jeton, jamais avec la clé.
- **Avatar** : portrait photoréaliste d'une personne fictive généré par IA ; la bouche est localisée par l'IA puis animée en canvas selon le volume de la voix (pas de vidéo générée, pour rester gratuit et instantané).
- **Sécurité** : échappement systématique des contenus générés par l'IA avant affichage (protection XSS), clé API de l'application gardée côté serveur dans un relais (`api/gemini.js`, variable d'environnement), jamais dans le code client ; relais protégé par une limite de requêtes par IP, une liste blanche de modèles et un contrôle des origines ; clé personnelle optionnelle envoyée dans l'en-tête `x-goog-api-key` et jamais dans l'URL.
- **Confidentialité** : aucune donnée sur un serveur tiers hormis le texte transmis à Gemini ; la vidéo reste sur l'appareil.
- **Portabilité** : application statique, sans installation, hébergeable gratuitement.

### 10.4 Limites connues et évolutions possibles
- L'IA intégrée dépend du quota gratuit de la clé du serveur, partagé entre tous les utilisateurs : la limite par adresse IP évite qu'un seul utilisateur l'épuise.
- L'analyse vidéo se limite à l'enregistrement ; une évolution serait d'analyser le regard, la posture ou les émotions (MediaPipe, TensorFlow.js).
- Synchronisation multi-appareils via un compte utilisateur et une base de données.
