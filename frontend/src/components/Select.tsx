import NativeSelect from "@mui/material/NativeSelect";
import OutlinedInput from "@mui/material/OutlinedInput";

type Option = { value: string; label: string };

type Props = {
  id?: string;
  name: string;
  defaultValue?: string;
  className?: string;
  options: Option[];
};

/**
 * A select, styled like TextField's input. Native on purpose (NativeSelect, not MUI's
 * Select): it works before JavaScript loads, and phones show their own picker. Whoever
 * renders it provides the label.
 */
export function Select({ options, ...select }: Props) {
  return (
    <NativeSelect input={<OutlinedInput />} {...select}>
      {options.map(({ value, label }) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </NativeSelect>
  );
}
