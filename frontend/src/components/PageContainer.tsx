import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import type { ReactNode } from "react";

import { Text } from "./Text";

/** The page's main region, centered, at most as wide as the wireframes' desktop frame. */
export function PageContainer({ children }: { children: ReactNode }) {
  return (
    <Container component="main" disableGutters sx={{ maxWidth: 1040, px: 2, pt: 3, pb: 6 }}>
      {children}
    </Container>
  );
}

/** The bar on top of a page: the brand on one side, whatever it's given on the other. */
export function TopBar({ brand, children }: { brand: string; children?: ReactNode }) {
  return (
    <Box
      component="header"
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 1,
        mb: 3,
      }}
    >
      <Text component="span" strong>
        {brand}
      </Text>
      {children}
    </Box>
  );
}
