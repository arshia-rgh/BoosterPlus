import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { post } from "../identity/api";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import {
  MediaDownload,
  PrivateVideo,
  imageGrant,
  videoGrant,
} from "./download";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));

const id = "cc22e77e-3985-465c-9424-3202268acb00";
let clicked: string[] = [];
beforeEach(() => {
  clicked = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    clicked.push(this.getAttribute("href") ?? "");
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {
    /* JSDOM has no media playback. */
  });
});
afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("prepares a grant and starts the download with one click", async () => {
  let release: (url: string) => void = () => undefined;
  const grant = vi.fn(
    () =>
      new Promise<string>((resolve) => {
        release = resolve;
      }),
  );
  render(<MediaDownload grant={grant} name="Download Profile" />);
  const button = screen.getByRole("button", { name: "Download Profile" });
  button.focus();
  fireEvent.click(button);
  // Busy keeps focus and ignores a second press (#681).
  const busy = await screen.findByRole("button", { name: "Preparing…" });
  expect(busy).toHaveAttribute("aria-disabled", "true");
  expect(busy).toHaveFocus();
  fireEvent.click(busy);
  expect(grant).toHaveBeenCalledTimes(1);
  release(`/api/v1/admin/media/${id}/content?expires=1&signature=s`);
  expect(
    await screen.findByRole("button", { name: "Download Profile" }),
  ).toBeEnabled();
  expect(clicked).toEqual([
    `/api/v1/admin/media/${id}/content?expires=1&signature=s`,
  ]);
  // The temporary link never stays in the page.
  expect(document.querySelector("a[download]")).toBeNull();
});

it("shows a plain retryable error when the grant fails", async () => {
  const grant = vi
    .fn<() => Promise<string>>()
    .mockRejectedValueOnce(new Error("denied"))
    .mockResolvedValueOnce(`/api/v1/admin/media/${id}/content?x=1`);
  render(<MediaDownload grant={grant} />);
  fireEvent.click(screen.getByRole("button", { name: "Download" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Download failed. Try again.",
  );
  expect(clicked).toEqual([]);
  fireEvent.click(screen.getByRole("button", { name: "Download" }));
  await vi.waitFor(() => {
    expect(clicked).toHaveLength(1);
  });
  expect(screen.queryByRole("alert")).toBeNull();
});

it("requests image and video grants from the exact private routes", async () => {
  vi.mocked(post).mockResolvedValueOnce({
    url: `/api/v1/admin/media/${id}/content?expires=1`,
  });
  await expect(imageGrant(id)).resolves.toBe(
    `/api/v1/admin/media/${id}/content?expires=1`,
  );
  expect(vi.mocked(post).mock.calls[0]?.[0]).toBe(`/admin/media/${id}/grant`);

  vi.mocked(post).mockResolvedValueOnce({
    url: `/api/v1/admin/media/videos/${id}/content?disposition=attachment`,
  });
  await expect(videoGrant(id, "download")).resolves.toContain(
    "disposition=attachment",
  );
  expect(vi.mocked(post).mock.calls[1]?.[0]).toBe(
    `/admin/media/videos/${id}/download`,
  );

  vi.mocked(post).mockResolvedValueOnce({
    url: `/api/v1/media/videos/${id}/content?disposition=inline`,
  });
  await videoGrant(id, "preview", "seller");
  expect(vi.mocked(post).mock.calls[2]?.[0]).toBe(
    `/media/videos/${id}/preview`,
  );

  // A grant pointing anywhere else is refused.
  vi.mocked(post).mockResolvedValueOnce({ url: "https://example.com/x" });
  await expect(imageGrant(id)).rejects.toThrow();
  vi.mocked(post).mockResolvedValueOnce({
    url: `/api/v1/admin/media/other/content?x=1`,
  });
  await expect(videoGrant(id, "preview")).rejects.toThrow();
});

it("plays a private video and renews its grant after an error", async () => {
  vi.mocked(post)
    .mockResolvedValueOnce({
      url: `/api/v1/admin/media/videos/${id}/content?grant=1`,
    })
    .mockResolvedValueOnce({
      url: `/api/v1/admin/media/videos/${id}/content?grant=2`,
    })
    .mockResolvedValueOnce({
      url: `/api/v1/admin/media/videos/${id}/content?grant=3`,
    });
  render(<PrivateVideo id={id} label="Seller video" durationMs={161000} />);
  const first = await screen.findByLabelText("Seller video");
  expect(first).toHaveAttribute(
    "src",
    `/api/v1/admin/media/videos/${id}/content?grant=1`,
  );
  expect(first).toHaveAttribute("preload", "metadata");
  expect(screen.getByText("2:41")).toBeInTheDocument();
  expect(vi.mocked(post).mock.calls[0]?.[0]).toBe(
    `/admin/media/videos/${id}/preview`,
  );
  fireEvent.error(first);
  await vi.waitFor(() => {
    expect(screen.getByLabelText("Seller video")).toHaveAttribute(
      "src",
      `/api/v1/admin/media/videos/${id}/content?grant=2`,
    );
  });
  fireEvent.error(screen.getByLabelText("Seller video"));
  await vi.waitFor(() => {
    expect(screen.getByLabelText("Seller video")).toHaveAttribute(
      "src",
      `/api/v1/admin/media/videos/${id}/content?grant=3`,
    );
  });
  // Bounded: a third consecutive failure stops renewing.
  fireEvent.error(screen.getByLabelText("Seller video"));
  expect(await screen.findByText("Video can’t play here.")).toBeInTheDocument();
  expect(vi.mocked(post)).toHaveBeenCalledTimes(3);
});

it("keeps the private video grant, element and playback position on language change", async () => {
  const url = `/api/v1/admin/media/videos/${id}/content?signature=private-token`;
  vi.mocked(post).mockResolvedValue({ url });
  const en = await loadResources("en", ["media"]),
    ar = await loadResources("ar", ["media"]);
  const view = render(
    <I18nProvider locale="en" resources={en}>
      <PrivateVideo id={id} label="Authored video שלום" durationMs={161000} />
    </I18nProvider>,
  );
  const player = await screen.findByLabelText<HTMLVideoElement>(
    "Authored video שלום",
  );
  player.currentTime = 12;
  view.rerender(
    <I18nProvider locale="ar" resources={ar}>
      <PrivateVideo id={id} label="Authored video שלום" durationMs={161000} />
    </I18nProvider>,
  );
  expect(screen.getByLabelText("Authored video שלום")).toBe(player);
  expect(player.currentTime).toBe(12);
  expect(player).toHaveAttribute("src", url);
  expect(post).toHaveBeenCalledTimes(1);
  expect(view.container.textContent).not.toContain("private-token");
});
