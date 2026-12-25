import { redirect } from "next/navigation";
import { ChangePasswordForm } from "@/components/account/change-password-form";
import { SignOutButton } from "@/components/account/sign-out-button";
import { StaffPage } from "@/components/account/staff-page";
import { AdminSection } from "@/components/admin/page-parts";
import { describePage } from "@/lib/page-metadata";
import { getSession } from "@/lib/session";

export const generateMetadata = () => describePage({ title: "Your account" });

export default async function AccountPage() {
  const user = (await getSession())?.user;
  if (!user) redirect("/login");

  return (
    <StaffPage title="Your account" lead={`Signed in as ${user.email}.`}>
      <AdminSection title="Change your password" text="It takes effect at once and signs you out on all other devices. Here you stay signed in.">
        <ChangePasswordForm email={user.email ?? ""} />
      </AdminSection>
      <AdminSection title="Sign out" text="On this device only.">
        <SignOutButton />
      </AdminSection>
    </StaffPage>
  );
}
