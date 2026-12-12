import FormControl from "@mui/material/FormControl";
import FormLabel from "@mui/material/FormLabel";
import { useId, type ComponentProps } from "react";

import { Select } from "./Select";

type Props = Omit<ComponentProps<typeof Select>, "id" | "className"> & { label: string };

/** A labelled select, laid out like TextField so both line up in a form. */
export function SelectField({ label, ...select }: Props) {
  const id = useId();
  return (
    <FormControl fullWidth>
      <FormLabel htmlFor={id}>{label}</FormLabel>
      <Select id={id} {...select} />
    </FormControl>
  );
}
