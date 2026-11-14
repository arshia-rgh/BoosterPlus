import type { HomeContent } from "../site/model";
export const introductionKinds = [
  "boost",
  "accounts",
  "shop",
  "news",
  "payment",
] as const;
export type IntroductionKind = (typeof introductionKinds)[number];
export const introductions: Record<
  IntroductionKind,
  {
    label: string;
    title: string;
    description: string;
    caption: string;
    features: readonly (readonly [string, string])[];
  }
> = {
  boost: {
    label: "Boost services",
    title: "Rank up with a package or a custom boost",
    description:
      "Pick a fixed package with a published price, or set your own goal and get a quote.",
    caption: "Two ways to rank up",
    features: [
      ["Fixed packages", "A set scope and a published price. No quote needed."],
      [
        "Custom boosts",
        "Set your goal and preferences. You accept our final quote before you pay.",
      ],
      [
        "Limited offers",
        "Shown only while they run, with their end time or how many are left.",
      ],
    ],
  },
  accounts: {
    label: "Accounts",
    title: "Buy an account, or sell yours",
    description:
      "Buy a listed account, or send yours to our team for review. Messages and handover stay with the order.",
    caption: "From listing to handover",
    features: [
      [
        "Compare before you buy",
        "Check the details, region and ownership-transfer terms.",
      ],
      [
        "Agree to an offer before you sell",
        "Review the price, arrangement, fees and payout terms in your individual offer.",
      ],
      [
        "Updates in one place",
        "Private updates and support stay with your purchase or sale.",
      ],
    ],
  },
  shop: {
    label: "In-game shops",
    title: "Diamonds, passes and other in-game items",
    description:
      "When your game has a shop, each item shows its region and delivery details before checkout.",
    caption: "Know what you’re buying",
    features: [
      [
        "Items for your game",
        "Only products and options published for your game.",
      ],
      [
        "Delivery details",
        "Check what the recipient needs and how the item is delivered.",
      ],
      [
        "Delivery after payment",
        "Delivery starts once your payment is confirmed. Each item says how it is delivered.",
      ],
    ],
  },
  payment: {
    label: "Crypto payment",
    title: "Pay from your wallet, top up with crypto",
    description:
      "Top up your PLAYORA wallet with crypto, then pay for orders from it. Your profile shows your balance and payment history.",
    caption: "From top-up to payment",
    features: [
      [
        "Check the invoice",
        "Check the amount, supported asset and exact network for your invoice.",
      ],
      [
        "Wait for confirmation",
        "Your top-up appears in your wallet once the provider confirms the payment.",
      ],
      [
        "Receive sale proceeds",
        "Eligible sale proceeds go to your wallet under the terms of your accepted offer.",
      ],
    ],
  },
  news: {
    label: "News and guides",
    title: "Patch notes, updates and guides",
    description:
      "Updates, patch notes and guides from the PLAYORA team, when your game has them.",
    caption: "News for your game",
    features: [
      ["Game updates", "What changed, with publication dates and sources."],
      ["Patch notes", "The latest published changes for your game."],
      ["Practical guides", "From the basics to advanced play."],
    ],
  },
};
export function reviewedIntroduction(
  content: HomeContent,
  kind: IntroductionKind,
) {
  const approved = content.introductions?.find((item) => item.kind === kind);
  // eslint-disable-next-line security/detect-object-injection -- IntroductionKind is the closed list of five authored sections.
  const base = introductions[kind];
  return approved
    ? {
        ...base,
        title: approved.title,
        description: approved.description,
      }
    : base;
}
