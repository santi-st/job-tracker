import styles from "./layout.module.css";

// A route group: "(auth)" is not part of the URL (/sign-in, /register), it only lets
// both pages share this centered panel.
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return <main className={styles.panel}>{children}</main>;
}
