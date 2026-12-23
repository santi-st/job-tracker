import Typography from "@mui/material/Typography";

/** Text as a User typed it: its line breaks show, and a long URL wraps instead of overflowing. */
export function MultilineText({ children }: { children: string }) {
  return (
    <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{children}</Typography>
  );
}
