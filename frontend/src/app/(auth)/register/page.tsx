import type { Metadata } from "next";

import { register } from "@/features/auth/actions";
import { RegisterForm } from "@/features/auth/RegisterForm";

export const metadata: Metadata = { title: "Create an account · Job Tracker" };

export default function RegisterPage() {
  return (
    <>
      <h1>Create an account</h1>
      <RegisterForm action={register} />
    </>
  );
}
