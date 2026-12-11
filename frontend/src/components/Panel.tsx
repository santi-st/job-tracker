import Paper from "@mui/material/Paper";
import type { ReactNode, Ref } from "react";

type Props = {
  /** The element: a <section> when it's a named region, an <li> inside a list… */
  component?: "div" | "section" | "article" | "li";
  role?: string;
  tabIndex?: number;
  ref?: Ref<HTMLDivElement>;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-hidden"?: boolean;
  children?: ReactNode;
};

/** The wireframes' panel: a white, outlined box with its content stacked. */
export function Panel({ component = "div", ...props }: Props) {
  return (
    <Paper
      component={component}
      variant="outlined"
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: 1.5,
        p: 2,
        borderRadius: 3,
      }}
      {...props}
    />
  );
}
