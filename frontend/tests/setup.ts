import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(cleanup);

// jsdom has no scrollIntoView; staff reviews call it after Review (#570).
Element.prototype.scrollIntoView = function scrollIntoView() {};
