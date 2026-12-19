/* ============================================================
   InterviewPro — Configuration & données de référence
   ============================================================ */
window.IP = window.IP || {};

IP.config = {
  appName: "InterviewPro",
  defaultModel: "gemini-3.5-flash",
  models: [
    { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash (recommandé)" },
    { id: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash-Lite (rapide, quota élevé)" },
    { id: "gemini-3-flash-preview", label: "Gemini 3 Flash (preview)" },
    { id: "gemini-3.1-pro-preview", label: "Gemini 3.1 Pro (preview, plus précis)" }
  ],
  /* Modèles retirés par Google : remplacés automatiquement. */
  retiredModels: ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.5-pro", "gemini-2.0-flash", "gemini-2.0-flash-lite", "gemini-3-pro-preview", "gemini-3.1-flash-lite-preview"],
  apiBase: "https://generativelanguage.googleapis.com/v1beta",
  /* Relais IA intégré (clé cachée côté serveur, voir api/gemini.js).
     Laisser vide = "/api/gemini" sur le même site (déploiement Vercel).
     Pour GitHub Pages, mettre l'adresse complète du relais, ex. :
     "https://assistant-entretiens-ia.vercel.app/api/gemini" */
  proxyUrl: "https://assistant-entretiens-ia.vercel.app/api/gemini",
  /* Visages réalistes fournis avec l'application (portraits générés par IA). */
  builtinAvatars: {
    femme: { src: "assets/avatars/femme.jpg",
      visemes: { half: "assets/avatars/femme-half.jpg", a: "assets/avatars/femme-a.jpg", o: "assets/avatars/femme-o.jpg" },
      landmarks: { mouthX: 0.5, mouthY: 0.498, mouthWidth: 0.117, chinY: 0.586, eyesY: 0.355 } },
    homme: { src: "assets/avatars/homme.jpg",
      visemes: { half: "assets/avatars/homme-half.jpg", a: "assets/avatars/homme-a.jpg", o: "assets/avatars/homme-o.jpg" },
      landmarks: { mouthX: 0.5, mouthY: 0.486, mouthWidth: 0.112, chinY: 0.572, eyesY: 0.344 } }
  },
  storageKeys: {
    settings: "ip.settings.v1",
    sessions: "ip.sessions.v1"
  },
  criteria: [
    { id: "pertinence", label: "Pertinence" },
    { id: "clarte", label: "Clarté" },
    { id: "structure", label: "Structure" },
    { id: "expertise", label: "Maîtrise du métier" },
    { id: "communication", label: "Communication" }
  ],
  fillerWords: {
    fr: ["euh", "heu", "bah", "ben", "genre", "du coup", "en fait", "voilà", "quoi", "bref", "tu vois", "hum"],
    en: ["um", "uh", "like", "you know", "basically", "actually", "so yeah", "kind of", "sort of", "hmm"]
  }
};

IP.domains = [
  { id: "informatique", label: "Informatique & Numérique", icon: "💻",
    roles: ["Développeur Full-Stack", "Data Scientist", "Administrateur systèmes et réseaux", "Ingénieur DevOps", "Analyste cybersécurité"],
    keywords: ["code", "architecture", "test", "api", "base de données", "sécurité", "performance", "git", "agile", "cloud", "algorithme", "déploiement"] },
  { id: "commerce", label: "Commerce & Vente", icon: "🛒",
    roles: ["Commercial B2B", "Chargé de clientèle", "Business Developer", "Responsable de magasin", "Key Account Manager"],
    keywords: ["client", "prospection", "objectif", "chiffre d'affaires", "négociation", "fidélisation", "besoin", "argumentaire", "marge", "crm", "relation"] },
  { id: "finance", label: "Finance, Banque & Comptabilité", icon: "💰",
    roles: ["Analyste financier", "Comptable", "Contrôleur de gestion", "Conseiller bancaire", "Auditeur"],
    keywords: ["bilan", "trésorerie", "budget", "risque", "rentabilité", "audit", "conformité", "reporting", "excel", "analyse", "ifrs", "marge"] },
  { id: "marketing", label: "Marketing & Communication", icon: "📣",
    roles: ["Chargé de marketing digital", "Community Manager", "Chef de produit", "Responsable communication", "Growth Marketer"],
    keywords: ["cible", "campagne", "marque", "kpi", "contenu", "réseaux sociaux", "seo", "conversion", "persona", "budget", "positionnement"] },
  { id: "rh", label: "Ressources Humaines", icon: "🤝",
    roles: ["Chargé de recrutement", "Gestionnaire de paie", "Responsable RH", "Chargé de formation", "HR Business Partner"],
    keywords: ["recrutement", "collaborateur", "formation", "droit du travail", "paie", "entretien", "onboarding", "climat social", "compétence", "talent"] },
  { id: "sante", label: "Santé & Social", icon: "🩺",
    roles: ["Infirmier(ère)", "Aide-soignant(e)", "Pharmacien(ne)", "Assistant(e) social(e)", "Cadre de santé"],
    keywords: ["patient", "soin", "protocole", "hygiène", "équipe", "urgence", "écoute", "éthique", "sécurité", "dossier", "bienveillance"] },
  { id: "ingenierie", label: "Ingénierie & Industrie", icon: "⚙️",
    roles: ["Ingénieur méthodes", "Ingénieur qualité", "Chef de projet industriel", "Technicien de maintenance", "Ingénieur BTP"],
    keywords: ["qualité", "sécurité", "processus", "norme", "maintenance", "planning", "coût", "amélioration continue", "lean", "projet", "production"] },
  { id: "droit", label: "Droit & Juridique", icon: "⚖️",
    roles: ["Juriste d'entreprise", "Avocat collaborateur", "Assistant juridique", "Juriste conformité", "Notaire assistant"],
    keywords: ["contrat", "jurisprudence", "conformité", "risque", "réglementation", "litige", "rédaction", "conseil", "rgpd", "procédure"] },
  { id: "education", label: "Éducation & Formation", icon: "🎓",
    roles: ["Enseignant(e)", "Formateur(trice)", "Conseiller pédagogique", "Responsable de formation", "Éducateur(trice)"],
    keywords: ["élève", "pédagogie", "évaluation", "programme", "différenciation", "classe", "objectif", "motivation", "progression", "parents"] },
  { id: "logistique", label: "Logistique & Transport", icon: "🚚",
    roles: ["Responsable logistique", "Gestionnaire des stocks", "Supply Chain Analyst", "Chef d'entrepôt", "Planificateur transport"],
    keywords: ["stock", "flux", "délai", "fournisseur", "coût", "planning", "inventaire", "wms", "livraison", "optimisation", "sécurité"] },
  { id: "hotellerie", label: "Hôtellerie, Restauration & Tourisme", icon: "🏨",
    roles: ["Réceptionniste", "Chef de rang", "Responsable hébergement", "Conseiller voyage", "Chef cuisinier"],
    keywords: ["client", "service", "accueil", "qualité", "hygiène", "équipe", "réclamation", "langue", "satisfaction", "rush"] },
  { id: "autre", label: "Autre domaine", icon: "✨",
    roles: [],
    keywords: [] }
];

IP.levels = [
  { id: "stage", label: "Stage / Alternance" },
  { id: "junior", label: "Junior (0–2 ans)" },
  { id: "confirme", label: "Confirmé (3–5 ans)" },
  { id: "senior", label: "Senior (6 ans et +)" },
  { id: "manager", label: "Manager / Direction" }
];

IP.interviewTypes = [
  { id: "mixte", label: "Mixte", desc: "Motivation, compétences métier et mises en situation." },
  { id: "rh", label: "RH / Comportemental", desc: "Personnalité, motivation, soft skills, méthode STAR." },
  { id: "technique", label: "Technique / Métier", desc: "Connaissances et cas pratiques du domaine." }
];

IP.styles = [
  { id: "bienveillant", label: "Bienveillant", emoji: "😊", desc: "Encourageant, idéal pour débuter." },
  { id: "neutre", label: "Professionnel", emoji: "🧑‍💼", desc: "Ton neutre, comme un vrai entretien." },
  { id: "exigeant", label: "Exigeant", emoji: "🔥", desc: "Questions pointues et relances fréquentes." }
];

/* Banque de questions utilisée en mode hors ligne (sans clé API). */
IP.questionBank = {
  generic: [
    { category: "Présentation", question: "Pour commencer, pouvez-vous vous présenter et me résumer votre parcours ?", tip: "Parcours en 3 temps : formation, expériences clés, pourquoi ce poste aujourd'hui.", keyPoints: ["parcours", "expérience", "formation", "poste", "motivation"] },
    { category: "Motivation", question: "Pourquoi souhaitez-vous rejoindre notre entreprise et occuper ce poste ?", tip: "Reliez vos objectifs à la mission de l'entreprise, montrez que vous vous êtes renseigné.", keyPoints: ["entreprise", "valeurs", "projet", "mission", "apporter"] },
    { category: "Qualités", question: "Quelles sont vos principales qualités et un point que vous cherchez à améliorer ?", tip: "Illustrez chaque qualité par un exemple et montrez une action concrète pour le point faible.", keyPoints: ["exemple", "qualité", "améliorer", "progrès", "concret"] },
    { category: "Mise en situation", question: "Racontez-moi une situation difficile que vous avez dû gérer et comment vous l'avez résolue.", tip: "Utilisez la méthode STAR : Situation, Tâche, Action, Résultat.", keyPoints: ["situation", "action", "résultat", "solution", "appris"] },
    { category: "Travail d'équipe", question: "Comment réagissez-vous en cas de désaccord avec un collègue ou un responsable ?", tip: "Montrez écoute, argumentation factuelle et recherche d'un compromis.", keyPoints: ["écoute", "dialogue", "compromis", "équipe", "respect"] },
    { category: "Projection", question: "Où vous voyez-vous dans trois à cinq ans ?", tip: "Montrez une ambition réaliste et cohérente avec l'évolution possible dans l'entreprise.", keyPoints: ["évoluer", "compétences", "responsabilités", "entreprise", "objectif"] },
    { category: "Conclusion", question: "Avez-vous des questions à me poser sur le poste ou l'entreprise ?", tip: "Préparez 2 questions pertinentes : équipe, objectifs du poste, intégration.", keyPoints: ["équipe", "objectifs", "intégration", "évolution", "question"] }
  ],
  informatique: [
    { category: "Compétences techniques", question: "Décrivez un projet technique dont vous êtes fier : l'architecture, les technologies et votre rôle précis.", tip: "Soyez précis sur vos choix techniques et leurs raisons.", keyPoints: ["architecture", "technologie", "rôle", "choix", "résultat"] },
    { category: "Qualité du code", question: "Comment garantissez-vous la qualité et la maintenabilité de votre code ?", tip: "Parlez de tests, revues de code, conventions et intégration continue.", keyPoints: ["tests", "revue", "ci", "lisibilité", "documentation"] },
    { category: "Résolution de problèmes", question: "Une application en production devient soudainement très lente. Quelle est votre démarche ?", tip: "Méthode : observer, mesurer, isoler la cause, corriger, prévenir.", keyPoints: ["logs", "monitoring", "mesurer", "cause", "base de données"] },
    { category: "Veille", question: "Comment vous tenez-vous à jour sur les évolutions technologiques ?", tip: "Citez des sources et une technologie apprise récemment.", keyPoints: ["veille", "documentation", "projet personnel", "communauté", "apprendre"] }
  ],
  commerce: [
    { category: "Prospection", question: "Comment organisez-vous votre prospection pour atteindre vos objectifs ?", tip: "Ciblage, outils (CRM), rythme et indicateurs suivis.", keyPoints: ["ciblage", "crm", "objectif", "relance", "indicateurs"] },
    { category: "Négociation", question: "Un client trouve votre offre trop chère. Comment réagissez-vous ?", tip: "Reformulez l'objection, revenez à la valeur avant de parler de remise.", keyPoints: ["objection", "valeur", "besoin", "reformuler", "contrepartie"] },
    { category: "Résultats", question: "Parlez-moi d'une vente dont vous êtes particulièrement fier.", tip: "Donnez des chiffres : montant, délai, contexte concurrentiel.", keyPoints: ["chiffre", "client", "besoin", "stratégie", "résultat"] },
    { category: "Fidélisation", question: "Comment fidélisez-vous un portefeuille de clients sur la durée ?", tip: "Suivi régulier, écoute, ventes additionnelles, satisfaction.", keyPoints: ["suivi", "satisfaction", "relation", "confiance", "besoin"] }
  ],
  finance: [
    { category: "Analyse", question: "Quels indicateurs regardez-vous en priorité pour évaluer la santé financière d'une entreprise ?", tip: "Rentabilité, liquidité, solvabilité, BFR : expliquez pourquoi.", keyPoints: ["rentabilité", "trésorerie", "endettement", "bfr", "marge"] },
    { category: "Rigueur", question: "Comment vous assurez-vous de la fiabilité des chiffres que vous produisez ?", tip: "Contrôles croisés, rapprochements, procédures, automatisation.", keyPoints: ["contrôle", "rapprochement", "procédure", "vérification", "outil"] },
    { category: "Mise en situation", question: "Vous détectez une anomalie importante juste avant une clôture. Que faites-vous ?", tip: "Analyse de la cause, escalade, transparence, plan d'action.", keyPoints: ["analyser", "alerter", "responsable", "corriger", "délai"] },
    { category: "Outils", question: "Quels outils utilisez-vous au quotidien (Excel, ERP, BI) et à quel niveau ?", tip: "Donnez des exemples concrets d'automatisation ou de tableaux de bord.", keyPoints: ["excel", "erp", "tableau de bord", "automatisation", "reporting"] }
  ],
  marketing: [
    { category: "Stratégie", question: "Comment construiriez-vous une campagne pour lancer un nouveau produit ?", tip: "Cible, message, canaux, budget, KPI.", keyPoints: ["cible", "message", "canaux", "budget", "kpi"] },
    { category: "Mesure", question: "Quels KPI suivez-vous pour mesurer l'efficacité d'une action marketing ?", tip: "Reliez les KPI aux objectifs business.", keyPoints: ["conversion", "roi", "trafic", "engagement", "objectif"] },
    { category: "Créativité", question: "Parlez-moi d'une campagne qui vous a marqué et pourquoi.", tip: "Analysez-la comme un professionnel : cible, idée, résultat.", keyPoints: ["idée", "cible", "message", "résultat", "analyse"] }
  ],
  rh: [
    { category: "Recrutement", question: "Comment menez-vous un processus de recrutement de A à Z ?", tip: "Besoin, fiche de poste, sourcing, entretiens, décision, intégration.", keyPoints: ["besoin", "sourcing", "entretien", "décision", "intégration"] },
    { category: "Relations sociales", question: "Comment gérez-vous un conflit entre deux collaborateurs ?", tip: "Écoute séparée, faits, médiation, suivi.", keyPoints: ["écoute", "médiation", "faits", "neutralité", "suivi"] },
    { category: "Droit", question: "Quelles évolutions récentes du droit du travail vous semblent importantes ?", tip: "Montrez une veille juridique et l'impact concret.", keyPoints: ["droit", "loi", "veille", "impact", "conformité"] }
  ],
  sante: [
    { category: "Soins", question: "Comment priorisez-vous vos soins lorsque plusieurs patients ont besoin de vous en même temps ?", tip: "Évaluation de l'urgence, communication avec l'équipe, sécurité.", keyPoints: ["urgence", "priorité", "équipe", "sécurité", "patient"] },
    { category: "Relationnel", question: "Comment réagissez-vous face à un patient ou une famille agressive ?", tip: "Calme, écoute, empathie, recours à l'équipe si besoin.", keyPoints: ["calme", "écoute", "empathie", "équipe", "désamorcer"] },
    { category: "Protocoles", question: "Quelle est l'importance des protocoles d'hygiène dans votre pratique ?", tip: "Citez des exemples concrets et les risques évités.", keyPoints: ["hygiène", "protocole", "infection", "rigueur", "sécurité"] }
  ],
  ingenierie: [
    { category: "Gestion de projet", question: "Décrivez un projet industriel que vous avez piloté : objectifs, contraintes et résultats.", tip: "Coût, qualité, délai : chiffrez les résultats.", keyPoints: ["objectif", "délai", "coût", "qualité", "résultat"] },
    { category: "Amélioration continue", question: "Quelles méthodes d'amélioration continue avez-vous déjà appliquées ?", tip: "Lean, 5S, PDCA, AMDEC : donnez un exemple.", keyPoints: ["lean", "pdca", "5s", "amdec", "gain"] },
    { category: "Sécurité", question: "Comment intégrez-vous la sécurité dans votre travail quotidien ?", tip: "Analyse de risques, EPI, sensibilisation, remontée d'incidents.", keyPoints: ["risque", "sécurité", "prévention", "norme", "équipe"] }
  ],
  droit: [
    { category: "Analyse juridique", question: "Comment abordez-vous l'analyse d'un dossier juridique complexe ?", tip: "Faits, qualification, règles applicables, risques, recommandation.", keyPoints: ["faits", "qualification", "jurisprudence", "risque", "recommandation"] },
    { category: "Conseil", question: "Comment vulgarisez-vous un risque juridique pour un dirigeant non juriste ?", tip: "Clarté, impact business, options concrètes.", keyPoints: ["clarté", "risque", "impact", "options", "décision"] },
    { category: "Conformité", question: "Que savez-vous du RGPD et de son impact sur une entreprise ?", tip: "Principes clés, obligations, sanctions, mise en conformité.", keyPoints: ["rgpd", "données", "consentement", "registre", "sanction"] }
  ],
  education: [
    { category: "Pédagogie", question: "Comment adaptez-vous votre enseignement à des élèves de niveaux différents ?", tip: "Différenciation, évaluation diagnostique, exemples concrets.", keyPoints: ["différenciation", "niveau", "évaluation", "adapter", "progression"] },
    { category: "Gestion de classe", question: "Comment gérez-vous une classe agitée ou un élève perturbateur ?", tip: "Cadre, règles claires, dialogue, lien avec les parents.", keyPoints: ["cadre", "règles", "dialogue", "parents", "calme"] },
    { category: "Motivation", question: "Comment motivez-vous des apprenants peu intéressés ?", tip: "Sens, projets, valorisation, variété des supports.", keyPoints: ["sens", "projet", "valoriser", "variété", "intérêt"] }
  ],
  logistique: [
    { category: "Optimisation", question: "Comment réduiriez-vous les coûts logistiques sans dégrader le service client ?", tip: "Analyse des flux, mutualisation, indicateurs.", keyPoints: ["flux", "coût", "service", "indicateur", "optimiser"] },
    { category: "Gestion des stocks", question: "Comment évitez-vous les ruptures et les surstocks ?", tip: "Prévisions, stock de sécurité, ABC, suivi régulier.", keyPoints: ["prévision", "stock de sécurité", "abc", "inventaire", "fournisseur"] },
    { category: "Imprévus", question: "Un transporteur annule une livraison urgente. Que faites-vous ?", tip: "Plan B, communication client, retour d'expérience.", keyPoints: ["alternative", "client", "communication", "urgence", "solution"] }
  ],
  hotellerie: [
    { category: "Service client", question: "Un client mécontent se plaint bruyamment à la réception. Comment gérez-vous la situation ?", tip: "Écoute, excuse, solution rapide, suivi.", keyPoints: ["écoute", "excuse", "solution", "calme", "geste"] },
    { category: "Rush", question: "Comment gardez-vous la qualité de service lors d'un coup de feu ?", tip: "Organisation, priorisation, communication avec l'équipe.", keyPoints: ["organisation", "priorité", "équipe", "qualité", "rapidité"] },
    { category: "Accueil", question: "Selon vous, qu'est-ce qu'un accueil réussi ?", tip: "Sourire, personnalisation, anticipation des besoins.", keyPoints: ["sourire", "personnaliser", "anticiper", "client", "attention"] }
  ]
};
