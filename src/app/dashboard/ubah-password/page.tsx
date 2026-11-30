import { ChangePasswordForm } from "@/components/dashboard/ChangePasswordForm";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ChangePasswordPage() {
  const user = await requireUser();
  return (
    <>
      <PageTitle title="Ubah Password" description="Perbarui password akun Anda secara berkala." />
      <ChangePasswordForm initialNotice={Boolean(user.must_change_password)} />
    </>
  );
}
