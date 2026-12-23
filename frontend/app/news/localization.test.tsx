import { videoGrant } from "../media/download";
import "../../tests/dialog";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import { loadResources } from "../i18n/runtime";
import { ArticleContent } from "./content";
import { emptyBlock, emptyDefinition } from "./model";
it.each(SUPPORTED_LOCALES)(
  "translates article controls while preserving authored content and identity in %s",
  async (locale) => {
    const resources = await loadResources(locale, ["news", "media", "ui"]);
    const expected = new Map([
      ["en", "In this article"],
      ["ar", "في هذا المقال"],
      ["fr", "Dans cet article"],
      ["id", "Dalam artikel ini"],
      ["ja", "この記事の内容"],
      ["zh-Hans", "本文内容"],
      ["ru", "В этой статье"],
    ]);
    const value = {
      ...emptyDefinition,
      title: "Authored title عنوان",
      summary: "Exact editorial summary",
      source: "Author source محفوظ",
      blocks: [
        { ...emptyBlock("heading"), text: "First authored section" },
        { ...emptyBlock("paragraph"), text: "<script>untrusted()</script>" },
        { ...emptyBlock("heading"), text: "Second authored section" },
      ],
    };
    const view = render(
      <I18nProvider locale="en" resources={resources}>
        <ArticleContent value={value} publishedAt="2026-11-13T23:30:00Z" />
      </I18nProvider>,
    );
    const title = screen.getByRole("heading", { name: value.title });
    view.rerender(
      <I18nProvider locale={locale} resources={resources}>
        <ArticleContent value={value} publishedAt="2026-11-13T23:30:00Z" />
      </I18nProvider>,
    );
    expect(
      screen.getByRole("navigation", {
        name: expected.get(locale) ?? "Missing locale",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: value.title })).toBe(title);
    expect(screen.getByText(value.summary)).toBeInTheDocument();
    expect(screen.getByText(value.source)).toBeInTheDocument();
    expect(view.container.textContent).toContain("PLAYORA Editorial Team");
    expect(
      screen.getByText("<script>untrusted()</script>"),
    ).toBeInTheDocument();
    expect(view.container.querySelector("script")).toBeNull();
    expect(value.author).toBe("PLAYORA Editorial Team");
  },
);

vi.mock("../media/download", async (original) => ({
  ...(await original<typeof import("../media/download")>()),
  videoGrant: vi.fn(),
}));
afterEach(() => {
  vi.clearAllMocks();
});
it("keeps a playing private article video and its grant across a language switch", async () => {
  const resources = await loadResources("ar", ["news", "media", "ui"]);
  vi.mocked(videoGrant).mockResolvedValueOnce(
    "https://private.example/video?token=private-grant",
  );
  const value = {
    ...emptyDefinition,
    title: "Private authored title",
    blocks: [
      {
        ...emptyBlock("video"),
        url: "/api/v1/videos/12345678-1234-1234-1234-123456789abc",
        alt: "Authored video description",
        text: "Original caption",
      },
    ],
  };
  const view = render(
    <I18nProvider locale="en" resources={resources}>
      <ArticleContent value={value} privateVideos />
    </I18nProvider>,
  );
  await waitFor(() => {
    expect(view.container.querySelector("video")).not.toBeNull();
  });
  const video = view.container.querySelector("video");
  if (!video) throw new Error("Missing video");
  video.currentTime = 17;
  view.rerender(
    <I18nProvider locale="ar" resources={resources}>
      <ArticleContent value={value} privateVideos />
    </I18nProvider>,
  );
  expect(view.container.querySelector("video")).toBe(video);
  expect(video.currentTime).toBe(17);
  expect(videoGrant).toHaveBeenCalledTimes(1);
  expect(video).toHaveAttribute("aria-label", "Authored video description");
  expect(screen.getByText("Original caption")).toBeInTheDocument();
  expect(view.container.textContent).not.toContain("private-grant");
});
