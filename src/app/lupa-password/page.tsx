import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { Logo } from "@/components/site/Logo";

export const metadata: Metadata = { title: "Lupa Password" };

export default function ForgotPasswordPage() {
  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-b from-white to-canvas px-5 py-12">
      <div>
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <ForgotPasswordForm />
      </div>
    </div>
  );
}
