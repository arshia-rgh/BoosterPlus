import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import { EvidenceChoice } from "./delivery-evidence";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../media/attachment", () => ({ DownloadImage: () => null }));
afterEach(() => vi.clearAllMocks());
it("offers only the actor’s internal attached proof for a new shop completion", async () => {
  vi.mocked(post).mockResolvedValue({ id: "thread" });
  const proof = {
    id: "internal-proof",
    sender_id: "staff",
    purpose: "proof",
    visibility: "internal",
    body: "Internal delivery evidence",
    attachments: ["image"],
    created_at: "2026-11-03T12:00:00Z",
  };
  vi.mocked(useResource).mockReturnValue({
    data: {
      messages: [
        proof,
        {
          ...proof,
          id: "old-public",
          visibility: "public",
          body: "Historical public proof",
        },
        {
          ...proof,
          id: "other",
          sender_id: "other-staff",
          body: "Another staff member’s proof",
        },
      ],
      next: 0,
    },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(<EvidenceChoice id="order" chosen="" choose={vi.fn()} user="staff" />);
  await waitFor(() =>
    expect(
      screen.getByRole("option", { name: /Internal delivery evidence/ }),
    ).toBeInTheDocument(),
  );
  expect(
    screen.queryByRole("option", { name: /Historical public proof/ }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("option", { name: /Another staff/ }),
  ).not.toBeInTheDocument();
});
