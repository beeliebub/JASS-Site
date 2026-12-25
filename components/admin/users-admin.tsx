"use client";

import { useState } from "react";
import Link from "next/link";
import { nameOf, NewAccountWindow, NewPasswordWindow, PassOnWindow, RoleWindow, type Account, type SignInDetails } from "@/components/admin/account-windows";
import { DeleteButton } from "@/components/admin/list-controls";
import { AdminPage, Item, ItemList } from "@/components/admin/page-parts";
import { ignoreFailure, useChanges } from "@/components/admin/use-changes";
import { useFocusAfter } from "@/components/admin/use-focus-after";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/dialog";
import { callApi } from "@/lib/api-client";

const RIGHTS = { OWNER: "Owner: everything, also accounts", DEVELOPER: "Developer: everything, like an owner", ADMIN: "Admin: edits the site" };

type OpenWindow = { kind: "new" } | { kind: "password" | "role"; account: Account } | { kind: "pass-on"; details: SignInDetails };

export function UsersAdmin({ accounts: stored, ownId, signInUrl }: { accounts: Account[]; ownId: string; signInUrl: string }) {
  const confirm = useConfirm();
  const [accounts, change] = useChanges(stored);
  const focusAfter = useFocusAfter(accounts);
  const [open, setOpen] = useState<OpenWindow | null>(null);
  const owners = accounts.filter(({ role }) => role === "OWNER");

  const passOn = (details: SignInDetails) => setOpen({ kind: "pass-on", details });
  // Saving a form closes it too, and by then the window with the new password has taken its place.
  const closeForm = () => setOpen((current) => (current?.kind === "pass-on" ? current : null));

  async function remove(account: Account) {
    const who = nameOf(account);
    const sure = await confirm({
      title: `Delete the account of ${who}?`,
      text: (
        <>
          <p>{who} is signed out at once and can’t sign in anymore, neither here nor in the server panel.</p>
          <p>Everything {who} wrote stays on the site, and the list of changes still says who it was.</p>
          <p>A deleted account can’t be brought back, but you can make a new one with the same e-mail address.</p>
        </>
      ),
      action: "Delete account",
      danger: true,
    });
    if (!sure) return;
    const place = accounts.findIndex(({ id }) => id === account.id);
    focusAfter(`account-${(accounts[place + 1] ?? accounts[place - 1]).id}`);
    ignoreFailure(
      change(
        (list) => list.filter(({ id }) => id !== account.id),
        () => callApi(`/api/users/${account.id}`, { method: "DELETE" }),
        "Deleted",
      ),
    );
  }

  return (
    <AdminPage
      title="Accounts"
      intro="Everybody who can sign in to this website. Players don’t need an account."
      action={
        <Button variant="primary" onClick={() => setOpen({ kind: "new" })}>
          New account
        </Button>
      }
    >
      <ItemList label="Accounts">
        {accounts.map((account) => {
          const who = nameOf(account);
          const isOwn = account.id === ownId;
          const isOnlyOwner = account.role === "OWNER" && owners.length === 1;
          return (
            <Item
              key={account.id}
              title={
                <>
                  {who}
                  {isOwn && <span className="font-normal text-muted"> (you)</span>}
                </>
              }
              details={
                <>
                  {account.name && <span>{account.email}</span>}
                  <span>{RIGHTS[account.role]}</span>
                </>
              }
              actions={
                isOwn ? (
                  <Link id={`account-${account.id}`} href="/account" className="link pointer-coarse:py-2.5">
                    Change your password
                  </Link>
                ) : (
                  <>
                    <Button id={`account-${account.id}`} size="sm" aria-label={`New password for ${who}`} onClick={() => setOpen({ kind: "password", account })}>
                      New password
                    </Button>
                    {!isOnlyOwner && (
                      <>
                        <Button size="sm" aria-label={`Change role: ${who}`} onClick={() => setOpen({ kind: "role", account })}>
                          Change role
                        </Button>
                        <DeleteButton label={`Delete the account of ${who}`} onClick={() => void remove(account)} />
                      </>
                    )}
                  </>
                )
              }
            >
              {isOnlyOwner ? (
                <p className="field__note">{isOwn ? "You are" : `${who} is`} the only owner, so this account can’t be deleted or get another role. To hand the site over, make somebody else an owner first.</p>
              ) : (
                isOwn && <p className="field__note">You can’t delete your own account or change its role. Another owner or developer can.</p>
              )}
            </Item>
          );
        })}
      </ItemList>

      {open?.kind === "new" && <NewAccountWindow onCreated={passOn} onClose={closeForm} />}
      {open?.kind === "password" && <NewPasswordWindow account={open.account} onSaved={passOn} onClose={closeForm} />}
      {open?.kind === "role" && <RoleWindow account={open.account} onClose={closeForm} />}
      {open?.kind === "pass-on" && <PassOnWindow details={open.details} signInUrl={signInUrl} onClose={() => setOpen(null)} />}
    </AdminPage>
  );
}
