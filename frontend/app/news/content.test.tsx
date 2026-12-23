import "../../tests/dialog";
import { fireEvent, render, screen } from "@testing-library/react";
import { it, expect } from "vitest";
import { ArticleContent } from "./content";
import { emptyDefinition, emptyBlock } from "./model";
it("renders editorial markup literally and rejects unsafe links without losing readable content", () => {
  const { container } = render(
    <ArticleContent
      value={{
        ...emptyDefinition,
        title: "Fixture",
        blocks: [
          { ...emptyBlock("paragraph"), text: "<script>private()</script>" },
          {
            ...emptyBlock("link"),
            text: "Unsafe reference",
            url: "javascript:alert(1)",
          },
          {
            ...emptyBlock("table"),
            text: "Comparison",
            headers: ["Column"],
            rows: [["Cell"]],
          },
        ],
      }}
    />,
  );
  expect(container.querySelector("script")).toBeNull();
  expect(screen.getByText("<script>private()</script>")).toBeVisible();
  expect(
    screen.queryByRole("link", { name: "Unsafe reference" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("columnheader", { name: "Column" })).toBeVisible();
  expect(screen.getByRole("region", { name: "Comparison" })).toHaveAttribute(
    "tabindex",
    "0",
  );
});

it("renders independently described inline images without treating captions as markup", () => {
  const { container } = render(
    <ArticleContent
      value={{
        ...emptyDefinition,
        blocks: [
          {
            ...emptyBlock("gallery"),
            text: "Match comparison",
            images: [
              {
                url: "/catalog-assets/test.webp",
                alt: "Before the match",
                source: "Synthetic source",
                caption: "<b>Before</b>",
              },
              {
                url: "javascript:alert(1)",
                alt: "After the match",
                source: "Synthetic source",
                caption: "After",
              },
            ],
          },
        ],
      }}
    />,
  );
  expect(screen.getByRole("group", { name: "Match comparison" })).toBeVisible();
  expect(screen.getByAltText("Before the match")).toBeVisible();
  expect(container.querySelector("b, script")).toBeNull();
  expect(container.querySelector('img[src^="javascript:"]')).toBeNull();
  expect(screen.getByText("<b>Before</b> · Synthetic source")).toBeVisible();
});

const pictured = {
  ...emptyDefinition,
  title: "Season guide",
  asset: "/catalog-assets/hero.webp",
  asset_alt: "Season hero",
  asset_source: "Hero credit",
  blocks: [
    {
      ...emptyBlock("image"),
      url: "/catalog-assets/block.webp",
      alt: "",
      text: "Block caption",
      source: "Block credit",
    },
    { ...emptyBlock("paragraph"), text: "Between the pictures" },
    {
      ...emptyBlock("gallery"),
      text: "Comparison",
      images: [
        {
          url: "/catalog-assets/row.webp",
          alt: "Row picture",
          source: "",
          caption: "Row caption",
        },
        {
          url: "javascript:alert(1)",
          alt: "Unsafe picture",
          source: "",
          caption: "",
        },
      ],
    },
  ],
};
it("opens article pictures as one set in reading order, with their credits", () => {
  render(<ArticleContent value={pictured} />);
  expect(
    screen.getAllByRole("button", { name: /^Open picture \d in viewer$/ }),
  ).toHaveLength(3);
  fireEvent.click(
    screen.getByRole("button", { name: "Open picture 2 in viewer" }),
  );
  const viewer = screen.getByRole("dialog", {
    hidden: true,
    name: "Season guide images",
  });
  const picture = viewer.querySelector<HTMLImageElement>(
    ".media-viewer-item img",
  );
  expect(picture).toHaveAttribute("src", "/catalog-assets/block.webp");
  expect(picture).toHaveAttribute("alt", "Season guide — picture 2");
  expect(viewer).toHaveTextContent("Block caption · Block credit");
  expect(viewer).toHaveTextContent("2 / 3");
});
it("loads staff preview pictures through admin addresses", () => {
  const id = "a54fa3aa-5bac-48a5-b1a8-fa7a5e14544b";
  render(
    <ArticleContent
      privateVideos
      value={{
        ...emptyDefinition,
        title: "Draft",
        asset: `/api/v1/artwork/${id}/wide`,
        asset_alt: "Draft cover",
      }}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Open picture 1 in viewer" }),
  );
  expect(
    screen
      .getByRole("dialog", { hidden: true })
      .querySelector(".media-viewer-item img"),
  ).toHaveAttribute("src", `/api/v1/admin/artwork/${id}/full`);
});
it("offers no viewer when the article has no usable picture", () => {
  render(<ArticleContent value={{ ...emptyDefinition, title: "Text only" }} />);
  expect(screen.queryByRole("button", { name: /Open picture/ })).toBeNull();
  expect(screen.queryByRole("dialog", { hidden: true })).toBeNull();
});

it("leaves nothing behind for an image block with no picture (round 7)", () => {
  const { container } = render(
    <ArticleContent
      value={{
        ...emptyDefinition,
        title: "Fixture",
        blocks: [
          { ...emptyBlock("paragraph"), text: "Before" },
          { ...emptyBlock("image"), text: "", source: "PLAYORA", url: "" },
          {
            ...emptyBlock("gallery"),
            text: "Nothing to show",
            images: [{ url: "", alt: "", source: "PLAYORA", caption: "" }],
          },
          { ...emptyBlock("paragraph"), text: "After" },
        ],
      }}
    />,
  );
  // No orphan " · PLAYORA" caption and no empty figure or group.
  expect(container.querySelector("figure")).toBeNull();
  expect(container.querySelector("figcaption")).toBeNull();
  expect(screen.queryByText(/· PLAYORA/)).not.toBeInTheDocument();
  expect(
    screen.queryByRole("group", { name: "Nothing to show" }),
  ).not.toBeInTheDocument();
});

it("captions a shown picture without a leading separator", () => {
  const { container } = render(
    <ArticleContent
      value={{
        ...emptyDefinition,
        title: "Fixture",
        blocks: [
          {
            ...emptyBlock("image"),
            text: "",
            source: "PLAYORA",
            url: "/catalog-assets/test.webp",
            alt: "A picture",
          },
        ],
      }}
    />,
  );
  expect(container.querySelector("figcaption")).toHaveTextContent(/^PLAYORA$/);
});

it("never skips a heading level when an article starts with a subheading (round 31)", () => {
  const blocks = [
    { ...emptyBlock("heading"), level: 3, text: "Early note" },
    { ...emptyBlock("heading"), level: 2, text: "Main section" },
    { ...emptyBlock("heading"), level: 3, text: "Inner note" },
  ];
  const tags = (container: HTMLElement) =>
    ["Early note", "Main section", "Inner note"].map((name) => {
      const node = Array.from(
        container.querySelectorAll(".news-body :is(h2, h3, h4)"),
      ).find((heading) => heading.textContent === name);
      return `${node?.tagName ?? ""}.${node?.className ?? ""}`;
    });
  // Preview (no published date): sections h3, subheadings h4.
  const preview = render(
    <ArticleContent value={{ ...emptyDefinition, title: "Draft", blocks }} />,
  );
  expect(tags(preview.container)).toEqual([
    "H3.news-subheading",
    "H3.",
    "H4.news-subheading",
  ]);
  preview.unmount();
  // Published: sections h2, subheadings h3.
  const published = render(
    <ArticleContent
      value={{ ...emptyDefinition, title: "Live", blocks }}
      publishedAt="2026-11-27T10:00:00Z"
    />,
  );
  expect(tags(published.container)).toEqual([
    "H2.news-subheading",
    "H2.",
    "H3.news-subheading",
  ]);
});

it("keeps a failed cover's space for the stand-in, and none without a cover", () => {
  const show = (asset: string) =>
    render(
      <ArticleContent
        value={{ ...emptyDefinition, title: "Fixture", asset }}
        publishedAt="2026-12-01T10:00:00Z"
        coverFallback={<span>Stand-in</span>}
      />,
    );
  const view = show("/catalog-assets/test.webp");
  expect(screen.queryByText("Stand-in")).toBeNull();
  const image = view.container.querySelector(".news-cover img");
  fireEvent.error(image as HTMLImageElement);
  expect(screen.getByText("Stand-in").closest(".news-cover")).not.toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
  view.unmount();
  const bare = show("");
  expect(bare.container.querySelector(".news-cover")).toBeNull();
});
