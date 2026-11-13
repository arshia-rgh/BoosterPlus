import { render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { LocalTime } from "./local-time";
import { formatDate } from "./format";

const iso = "2026-11-12T22:30:00Z";

it("renders UTC on the server so hydration text matches", () => {
  expect(renderToString(<LocalTime value={iso} />)).toContain(
    formatDate(iso, { style: "date-time", timeZone: "UTC" }),
  );
});

it("shows the viewer's own time zone in the browser", () => {
  const zone = Intl.DateTimeFormat("en-US").resolvedOptions().timeZone;
  const { container } = render(<LocalTime value={iso} />);
  const time = container.querySelector("time");
  expect(time).toHaveAttribute("datetime", iso);
  expect(time).toHaveTextContent(
    formatDate(iso, { style: "date-time", timeZone: zone }),
  );
});
