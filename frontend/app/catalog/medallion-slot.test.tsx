import { render } from "@testing-library/react";
import { createRef } from "react";
import { expect, it } from "vitest";
import { MedallionContext, MedallionSlot } from "./medallion-slot";

it("renders nothing and changes no layout (BT-03 stub, OA-2 pending)", () => {
  const box = createRef<HTMLSpanElement>();
  const { container } = render(
    <span ref={box} className="rank-ladder-endpoint" data-endpoint="goal">
      <img alt="" src="/emblem.webp" />
      <MedallionSlot endpoint="goal" family="legend" box={box} />
    </span>,
  );
  const endpoint = container.querySelector(".rank-ladder-endpoint");
  expect(endpoint?.children).toHaveLength(1);
  expect(endpoint?.hasAttribute("data-medallion")).toBe(false);
  expect(container.querySelector("canvas")).toBeNull();
});

it("provides no loader by default (admin, booster and normal builds)", () => {
  let value: unknown = "unset";
  function Read() {
    return (
      <MedallionContext.Consumer>
        {(load) => {
          value = load;
          return null;
        }}
      </MedallionContext.Consumer>
    );
  }
  render(<Read />);
  expect(value).toBeNull();
});
