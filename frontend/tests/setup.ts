import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  // The next press ends a focus still held for a stopped action (#862).
  document.dispatchEvent(new Event("click"));
  cleanup();
});

// jsdom has no scrollIntoView; staff reviews call it after Review (#570).
Element.prototype.scrollIntoView = function scrollIntoView() {};
