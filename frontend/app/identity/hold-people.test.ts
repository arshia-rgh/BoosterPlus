import { expect, it, vi } from "vitest";
import { holdPeople, peopleShown, showMoney, showUser } from "./api";

it("still says an earlier attempt may have moved money once the page it began on has closed (#862)", () => {
  const refused = vi.fn();
  const leave = showUser({
    portal: "customer",
    id: "first",
    refused,
    started: () => {},
  });
  const leaveMoney = showMoney();
  const release = holdPeople("customer");
  leave();
  leaveMoney();
  for (const person of peopleShown("customer")) person.refused(false);
  expect(refused).toHaveBeenCalledExactlyOnceWith(true);
  release();
  expect(peopleShown("customer")).toHaveLength(0);
});
