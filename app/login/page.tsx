import { StaffPage } from "@/components/account/staff-page";
import { Notice } from "@/components/admin/page-parts";
import { LoginForm } from "@/components/auth/login-form";
import { describePage } from "@/lib/page-metadata";
import { safeNextPath } from "@/lib/safe-redirect";

export const generateMetadata = () => describePage({ title: "Staff sign-in" });

type LoginPageProps = { searchParams: Promise<{ next?: string | string[]; reauth?: string | string[] }> };

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { next, reauth } = await searchParams;

  return (
    <StaffPage title="Staff sign-in" lead="Players don’t need an account here.">
      <div className="grid gap-x-(--col) lg:grid-cols-12">
        <div className="flex max-w-md flex-col gap-8 lg:col-span-6 lg:col-start-5">
          {reauth === "1" && (
            <Notice>
              <p>The server panel did not accept your sign-in. Sign in again to go on.</p>
            </Notice>
          )}
          <LoginForm destination={safeNextPath(next)} />
          <p className="field__note">
            Forgot your password? Ask the owner of the site for a new one. The owner’s own is set on the server, with <code>./setup.sh</code>.
          </p>
        </div>
      </div>
    </StaffPage>
  );
}
