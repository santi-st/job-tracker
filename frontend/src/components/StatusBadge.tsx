import Chip from "@mui/material/Chip";

import { colors } from "./theme/tokens";

// The design's soft-background/dark-text pairs, checked for contrast in the tokens.
const TONES = {
  blue: { bgcolor: colors.blueSoft, color: colors.blueText },
  violet: { bgcolor: colors.violetSoft, color: colors.violetText },
  amber: { bgcolor: colors.amberSoft, color: colors.amberText },
  green: { bgcolor: colors.greenSoft, color: colors.greenText },
  red: { bgcolor: colors.dangerSoft, color: colors.redText },
  gray: { bgcolor: colors.graySoft, color: colors.grayText },
} as const;

export type Tone = keyof typeof TONES;

type Props = {
  label: string;
  tone: Tone;
};

/** A status pill. Generic on purpose: it knows labels and tones, not Job Applications. */
export function StatusBadge({ label, tone }: Props) {
  return <Chip size="small" label={label} sx={{ ...TONES[tone], fontWeight: 500 }} />;
}
