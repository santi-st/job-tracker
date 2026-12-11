// Adds DOM matchers such as `toBeInTheDocument()` and `toHaveTextContent()` to `expect`.
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Each test starts with an empty DOM (Vitest doesn't do it without `globals: true`).
afterEach(cleanup);
