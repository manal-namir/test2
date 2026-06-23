export type EventTemplate = {
  id: string;
  label: string;
  emoji: string;
  values: {
    category: string;
    tags: string[];
    description: string;
    dress_code?: string;
    age_min?: number | null;
    rules?: string;
    access_conditions?: string;
    capacity?: number | null;
  };
  agenda?: { title: string; description?: string }[];
  faq?: { question: string; answer: string }[];
};

export const EVENT_TEMPLATES: EventTemplate[] = [
  {
    id: "concert",
    label: "Concert",
    emoji: "🎤",
    values: {
      category: "concert",
      tags: ["live", "musique"],
      description: "Une soirée musicale exceptionnelle avec artistes en live.",
      dress_code: "Tenue libre",
      age_min: 18,
      capacity: 500,
      access_conditions: "Pièce d'identité obligatoire à l'entrée.",
    },
    agenda: [
      { title: "Ouverture des portes" },
      { title: "Première partie" },
      { title: "Concert principal" },
      { title: "After party" },
    ],
    faq: [
      { question: "Où récupérer les billets ?", answer: "À l'entrée sur présentation du QR code reçu par email." },
      { question: "Y a-t-il un vestiaire ?", answer: "Oui, un vestiaire payant est disponible." },
    ],
  },
  {
    id: "conference",
    label: "Conférence",
    emoji: "🎙️",
    values: {
      category: "conference",
      tags: ["business", "networking"],
      description: "Conférence professionnelle avec intervenants experts.",
      dress_code: "Business casual",
      capacity: 200,
    },
    agenda: [
      { title: "Accueil & café" },
      { title: "Keynote d'ouverture" },
      { title: "Table ronde" },
      { title: "Networking cocktail" },
    ],
    faq: [
      { question: "Les sessions sont-elles enregistrées ?", answer: "Oui, les replays seront envoyés aux participants." },
    ],
  },
  {
    id: "festival",
    label: "Festival",
    emoji: "🎪",
    values: {
      category: "festival",
      tags: ["multi-scènes", "food"],
      description: "Festival multi-scènes sur plusieurs jours.",
      age_min: 16,
      capacity: 5000,
      access_conditions: "Aucun objet en verre. Sacs fouillés à l'entrée.",
    },
    agenda: [
      { title: "Scène principale" },
      { title: "Scène électro" },
      { title: "Food trucks" },
    ],
  },
  {
    id: "mariage",
    label: "Mariage",
    emoji: "💍",
    values: {
      category: "mariage",
      tags: ["privé", "réception"],
      description: "Célébration de mariage sur invitation.",
      dress_code: "Tenue de cérémonie",
      capacity: 150,
    },
    agenda: [
      { title: "Cérémonie" },
      { title: "Vin d'honneur" },
      { title: "Dîner" },
      { title: "Soirée dansante" },
    ],
  },
  {
    id: "workshop",
    label: "Workshop",
    emoji: "🛠️",
    values: {
      category: "workshop",
      tags: ["formation", "pratique"],
      description: "Atelier pratique en petit groupe.",
      capacity: 30,
    },
    faq: [
      { question: "Faut-il apporter du matériel ?", answer: "Tout le matériel est fourni." },
    ],
  },
  {
    id: "masterclass",
    label: "Masterclass",
    emoji: "🎓",
    values: {
      category: "masterclass",
      tags: ["formation", "expert"],
      description: "Masterclass animée par un expert reconnu.",
      capacity: 50,
    },
  },
  {
    id: "networking",
    label: "Networking",
    emoji: "🤝",
    values: {
      category: "networking",
      tags: ["pro", "afterwork"],
      description: "Soirée networking pour développer votre réseau professionnel.",
      dress_code: "Business casual",
      capacity: 100,
    },
  },
  {
    id: "corporate",
    label: "Corporate",
    emoji: "🏢",
    values: {
      category: "corporate",
      tags: ["entreprise"],
      description: "Événement d'entreprise privé.",
      dress_code: "Business",
    },
  },
];
