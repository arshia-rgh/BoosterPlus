import type { HomeContent } from "./model";
export const defaultHome: HomeContent = {
  headline: "Your next level.",
  accent: "Closer than ever.",
  description:
    "Boost your progress. Find your next account.\nDiscover more of the games you love.",
  notice: "Check what the offer includes and read its terms before checkout.",
  start_rank: "Warrior",
  end_rank: "Mythical Glory",
  scene_description:
    "Every climb starts somewhere. Choose where yours goes next—with a boost shaped around your goals.",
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
        "Choose an available game, enter your starting and target ranks, and select your options. The form shows an estimate. An admin reviews your request and sends you a final quote to accept before you pay.",
    },
    {
      question: "Can I play alongside my booster?",
      answer:
        "You can play alongside your booster or have them play on your account. Each service or package lists the modes it offers and what you need for each.",
    },
    {
      question: "What is different about fixed packages?",
      answer:
        "Each fixed package lists what it includes and how much it costs. You pay before work begins, without waiting for a separate admin quote.",
    },
    {
      question: "How will I follow my order?",
      answer:
        "Open your account to see your order history, what you agreed to, status updates and schedules. You can also read private messages and view shared photos of the work.",
    },
    {
      question: "Can I sell a game account?",
      answer:
        "Submit your account privately for review. To sell it, you must accept an offer that states the price, timing, fees and ownership terms.",
    },
  ],
};
