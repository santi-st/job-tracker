import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

import styles from "./form-controls.module.css";

type Variant = "primary" | "ghost";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant };

export function Button({ variant = "primary", ...button }: ButtonProps) {
  return <button className={styles.button} data-variant={variant} {...button} />;
}

type LinkButtonProps = ComponentProps<typeof Link> & { variant?: Variant };

/** Navigation that looks like a button. It's still a link: it goes somewhere, it doesn't act. */
export function LinkButton({ variant = "ghost", ...link }: LinkButtonProps) {
  return <Link className={styles.button} data-variant={variant} {...link} />;
}
