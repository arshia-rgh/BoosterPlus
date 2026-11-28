import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import {
  emptyConfiguration,
  type Release,
  type Service,
} from "../catalog/model";
import { RankUp } from "./rank-up";

const service: Service = {
  key: "boost",
  name: "Boost",
  description: "",
  evaluator: "manual-review-v1",
  rules: [],
  fields: [],
};
const release: Release = {
  id: "release",
  game_id: "game",
  slug: "game",
  version: 1,
  paused: false,
  created_at: "2026-11-28T00:00:00Z",
  configuration: { ...emptyConfiguration("Game"), services: [service] },
};

it("keeps the status card's heading and reason when the answers make no climb (build-37 run)", () => {
  render(
    <RankUp release={release} service={service} answers={{}}>
      <h2>Your order is finished.</h2>
      <p>See the proof and leave a review.</p>
    </RankUp>,
  );
  expect(
    screen.getByRole("heading", { name: "Your order is finished." }),
  ).toBeInTheDocument();
  expect(
    screen.getByText("See the proof and leave a review."),
  ).toBeInTheDocument();
});
