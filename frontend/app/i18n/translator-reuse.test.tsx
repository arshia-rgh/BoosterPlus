import { render } from "@testing-library/react";
import * as i18next from "i18next";
import type { Resource } from "i18next";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import {
  metadataTranslator,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { I18nProvider } from "./provider";
import { createTranslator, loadResources } from "./runtime";

// Card #1061: the root layouts and every meta() asked for a new translator,
// each with its own copy of every catalog, on every render.
vi.mock("i18next", async (importOriginal) => {
  const actual = await importOriginal<typeof import("i18next")>();
  return { ...actual, createInstance: vi.fn(actual.createInstance) };
});
const instances = vi.mocked(i18next.createInstance);
const copies = vi.spyOn(globalThis, "structuredClone");
beforeEach(() => {
  instances.mockClear();
  copies.mockClear();
});
afterAll(() => {
  copies.mockRestore();
});

/** What the root layouts do with the root loader data on each render. */
function RootLike({ data }: { data: { locale: "ru"; resources: Resource } }) {
  const t = createTranslator(data.locale, data.resources);
  return <p>{t("skipToContent")}</p>;
}

it("builds one translator when a root renders again with the same loader data", async () => {
  const data = {
    locale: "ru" as const,
    resources: await loadResources("ru", ["common", "metadata"]),
  };
  const { rerender, container } = render(<RootLike data={data} />);
  rerender(<RootLike data={data} />);
  rerender(<RootLike data={data} />);
  expect(container).toHaveTextContent("Перейти к содержимому");
  expect(instances).toHaveBeenCalledTimes(1);
  expect(copies).toHaveBeenCalledTimes(1);
});

it("builds at most one translator per namespace in a meta pass, sharing one copy", async () => {
  const resources = await loadResources("ru", ["common", "metadata"]);
  const args = {
    matches: [{ id: "root", loaderData: { locale: "ru", resources } }],
  } as unknown as PublicMetaArgs;
  // game-boosting.tsx calls it three times in one meta; other routes once.
  const first = metadataTranslator(args);
  expect(metadataTranslator(args)).toBe(first);
  expect(metadataTranslator(args)).toBe(first);
  createTranslator("ru", resources);
  expect(instances).toHaveBeenCalledTimes(2);
  expect(copies).toHaveBeenCalledTimes(1);
});

it("never shares a translator, a copy or a language between two server requests", async () => {
  // Each request loads its own resources (request.server.ts).
  const [russian, arabic, russianAgain] = await Promise.all([
    loadResources("ru", ["common"]),
    loadResources("ar", ["common"]),
    loadResources("ru", ["common"]),
  ]);
  const ru = createTranslator("ru", russian);
  const ar = createTranslator("ar", arabic);
  const ruAgain = createTranslator("ru", russianAgain);
  expect(ru("skipToContent")).toBe("Перейти к содержимому");
  expect(ar("skipToContent")).toBe("انتقل إلى المحتوى");
  // The first request keeps its language after the second one rendered.
  expect(ru("skipToContent")).toBe("Перейти к содержимому");
  expect(ruAgain).not.toBe(ru);
  expect(instances).toHaveBeenCalledTimes(3);
  expect(copies).toHaveBeenCalledTimes(3);
  // A kept translator is fixed to its language even if asked for another.
  expect(createTranslator("ar", russian)).not.toBe(ru);
});

it("keeps the provider's own copy, so its instance cannot change the root's text", async () => {
  const resources = await loadResources("ru", ["common"]);
  render(
    <I18nProvider locale="ru" resources={resources}>
      <RootLike data={{ locale: "ru", resources }} />
    </I18nProvider>,
  );
  // One private copy for the provider's instance, one shared by kept translators.
  expect(copies).toHaveBeenCalledTimes(2);
});
