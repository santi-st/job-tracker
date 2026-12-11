"use client";

import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Link from "next/link";
import type { ReactNode } from "react";

// A Client Component file: it hands Next's Link (a function) to MUI, which a Server
// Component can't do. Its children can still be rendered on the server.

type Props = { href: string; children: ReactNode };

/**
 * A card that is one link as a whole: one stop for the keyboard, one thing for a screen
 * reader to announce. Its content should be text, not other links or buttons.
 */
export function CardLink({ href, children }: Props) {
  return (
    // overflow: visible, or MUI's Card (overflow: hidden) clips the focus ring drawn around
    // the link; the link takes the card's rounded corners instead.
    <Card variant="outlined" sx={{ height: "100%", borderRadius: 3, overflow: "visible" }}>
      <CardActionArea
        component={Link}
        href={href}
        sx={{
          height: "100%",
          borderRadius: "inherit",
          p: 2,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "flex-start",
          gap: 0.5,
        }}
      >
        {children}
      </CardActionArea>
    </Card>
  );
}
