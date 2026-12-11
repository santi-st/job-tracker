"use client";

import GlobalStyles from "@mui/material/GlobalStyles";
import { ThemeProvider } from "@mui/material/styles";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import type { ReactNode } from "react";

import { tokenCssVariables } from "./theme/css-variables";
import { theme } from "./theme/theme";

const tokens = { ":root": tokenCssVariables() };

/**
 * What every page needs for MUI. A Client Component because the theme holds functions,
 * which can't travel from the server to the browser as props; its children can still be
 * Server Components.
 *
 * AppRouterCacheProvider collects the styles Emotion generates while the server streams
 * the page and puts them in <head>, so the HTML arrives already styled. enableCssLayer
 * puts them in `@layer mui`: plain CSS (our CSS Modules) beats any layer, so we can
 * adjust a MUI component without fighting its selectors' specificity.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AppRouterCacheProvider options={{ enableCssLayer: true }}>
      <ThemeProvider theme={theme}>
        <GlobalStyles styles={tokens} />
        {children}
      </ThemeProvider>
    </AppRouterCacheProvider>
  );
}
