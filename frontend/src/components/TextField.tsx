import FormControl from "@mui/material/FormControl";
import FormHelperText from "@mui/material/FormHelperText";
import FormLabel from "@mui/material/FormLabel";
import OutlinedInput from "@mui/material/OutlinedInput";
import { useId, type InputHTMLAttributes } from "react";

import { focusOnMount as focusRef } from "./focus-on-mount";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  name: string;
  hint?: string;
  /** What's wrong with the value. Shown instead of the hint. */
  error?: string;
  /** Lines to start with: makes it a <textarea>, which grows with its text. */
  rows?: number;
  /** Takes the focus when it appears: for the first invalid field of a form. */
  focusOnMount?: boolean;
};

/**
 * A labelled input. Any other input attribute (type, required, minLength…) passes through
 * to the <input> itself. Built from MUI's pieces instead of its TextField so the label sits
 * above the field, as in the wireframes, rather than floating inside the border, and so
 * "required" doesn't add an asterisk: the labels already say "(required)" in words.
 */
export function TextField({ label, hint, error, focusOnMount, rows, ...input }: Props) {
  // useId: a unique id that is the same on the server and in the browser, so the HTML the
  // server sent and the one React builds on hydration match.
  const id = useId();
  const helpId = `${id}-help`;
  // "Error:" in words, so it doesn't depend on seeing the red.
  const help = error ? `Error: ${error}` : hint;
  return (
    <FormControl fullWidth error={Boolean(error)}>
      <FormLabel htmlFor={id}>{label}</FormLabel>
      <OutlinedInput
        multiline={rows !== undefined}
        minRows={rows}
        inputRef={focusOnMount ? focusRef : undefined}
        inputProps={{ id, "aria-describedby": help ? helpId : undefined, ...input }}
      />
      {help && <FormHelperText id={helpId}>{help}</FormHelperText>}
    </FormControl>
  );
}
