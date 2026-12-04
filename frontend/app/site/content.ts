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
  faqs: [
    {
      question: "How does custom boosting work?",
      answer:
        "Pick your game, then enter your current rank, your target and any options. The form shows an estimate. Our team reviews the request and sends a final quote, which you accept before you pay.",
    },
    {
      question: "Can I play alongside my booster?",
      answer:
        "Both are possible: you can play together with your booster, or the booster can play on your account. Each service or package shows which modes it offers and what it needs.",
    },
    {
      question: "How are fixed packages different?",
      answer:
        "A fixed package has a set scope and price, so there is no quote step. You pay before work starts.",
    },
    {
      question: "How will I follow my order?",
      answer:
        "Everything is in your account: order history, private messages, the agreed scope, status updates, scheduling and photo proof.",
    },
    {
      question: "Can I sell a game account?",
      answer:
        "Yes. Send it to our team privately for review. Nothing is sold until you accept an offer that states the price, timing, fees and ownership terms.",
    },
  ],
};
