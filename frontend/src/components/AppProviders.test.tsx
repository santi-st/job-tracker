import { useTheme } from "@mui/material/styles";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AppProviders } from "./AppProviders";
import { colors } from "./theme/tokens";

function PrimaryColor() {
  return <span>{useTheme().palette.primary.main}</span>;
}

describe("AppProviders", () => {
  it("gives the app's theme to everything inside", () => {
    render(
      <AppProviders>
        <PrimaryColor />
      </AppProviders>,
    );

    expect(screen.getByText(colors.primary)).toBeInTheDocument();
  });
});
