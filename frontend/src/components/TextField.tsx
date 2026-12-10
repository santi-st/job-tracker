import FormControl from "@mui/material/FormControl";
import FormHelperText from "@mui/material/FormHelperText";
import FormLabel from "@mui/material/FormLabel";
import OutlinedInput from "@mui/material/OutlinedInput";
import { useId, type InputHTMLAttributes } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  name: string;
  hint?: string;
};

/**
 * A labelled input. Any other input attribute (type, required, minLength…) passes through
 * to the <input> itself. Built from MUI's pieces instead of its TextField so the label sits
 * above the field, as in the wireframes, rather than floating inside the border, and so
 * "required" doesn't add an asterisk: the labels already say "(required)" in words.
 */
export function TextField({ label, hint, ...input }: Props) {
  // useId: a unique id that is the same on the server and in the browser, so the HTML the
  // server sent and the one React builds on hydration match.
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <FormControl fullWidth>
      <FormLabel htmlFor={id}>{label}</FormLabel>
      <OutlinedInput inputProps={{ id, "aria-describedby": hint ? hintId : undefined, ...input }} />
      {hint && <FormHelperText id={hintId}>{hint}</FormHelperText>}
    </FormControl>
  );
}
