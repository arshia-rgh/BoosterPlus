import type { HomeContent } from "./model";
export const defaultHome: HomeContent = {
  headline: "Boosting, accounts and top-ups",
  accent: "for your games",
  description: "Rank up, buy or sell an account, and top up in-game items.",
  notice: "Check the scope and terms of each item before checkout.",
  start_rank: "Warrior",
  end_rank: "Mythical Glory",
  scene_description:
    "Choose your current rank and your target. The custom boost form gives you an estimate.",
  artwork: "ascension",
  show_scene: true,
  show_pathways: true,
  show_steps: true,
  contact_email: "",
  support_hours: "",
  featured: [],
  // The canvas Main board's questions (card #559). The home page answers
  // "Which games are open?" from the games' real states.
  faqs: [
    {
      question: "How do I pay?",
      answer:
        "Top up your PLAYORA wallet in USD, then pay for any order from that balance.",
    },
    {
      question: "How does my game sign-in stay safe?",
      answer:
        "You send it only through the protected form inside your order chat, never in a normal message.",
    },
    {
      question: "Can I talk to my booster?",
      answer:
        "Yes. Every order has its own chat, where you can ask questions and follow each session.",
    },
    {
      question: "Which games are open?",
      answer: "Each game shows Not open yet until its services go on sale.",
    },
  ],
};
