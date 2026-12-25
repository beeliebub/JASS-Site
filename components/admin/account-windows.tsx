"use client";

import { useEffect, useRef, useState } from "react";
import { RadioField } from "@/components/admin/radio-field";
import { useSend } from "@/components/admin/use-changes";
import { Button, buttonClass } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { FormDialog } from "@/components/ui/form-dialog";
import { ApiError, callApi, saveFields } from "@/lib/api-client";
import { PASSWORD_LENGTH, strongPassword } from "@/lib/passwords";
import type { ROLES } from "@/lib/roles";
import { siteConfig } from "@/lib/site-config";

export type Role = (typeof ROLES)[number];
export type Account = { id: string; email: string; name: string | null; role: Role };

/** What the person needs in order to sign in. The password is known only until the window with it is closed. */
export type SignInDetails = { who: string; email: string; password: string; isNew: boolean };

export const nameOf = ({ name, email }: Pick<Account, "name" | "email">) => name || email;

const CHOICES: Record<Role, { name: string; text: string }> = {
  ADMIN: { name: "Admin", text: "Edits the site: pages, news, pictures, menu, colors and settings." },
  OWNER: { name: "Owner", text: "Everything, also accounts, backups, the wiki assistant and the lock. Can delete any other account, yours included." },
  DEVELOPER: { name: "Developer", text: "The same rights as an owner, for somebody who looks after the technical side." },
};

/** Comes filled in: whoever has to think of a password for somebody else takes a weak one. */
function PasswordField({ label }: { label: string }) {
  const [password, setPassword] = useState(strongPassword);
  return (
    <div className="flex flex-col items-start gap-3">
      <div className="w-full">
        <TextField
          label={label}
          name="password"
          required
          minLength={PASSWORD_LENGTH.min}
          maxLength={PASSWORD_LENGTH.max}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="font-mono"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          hint={`Made up by the site. You can also type your own, with at least ${PASSWORD_LENGTH.min} characters.`}
        />
      </div>
      <Button size="sm" onClick={() => setPassword(strongPassword())}>
        Make another strong one
      </Button>
    </div>
  );
}

function passwordFrom(fields: FormData): string {
  // A space at the end can't be seen in the message that passes the password on.
  const password = String(fields.get("password")).trim();
  if (password.length < PASSWORD_LENGTH.min) throw new ApiError(`The password needs at least ${PASSWORD_LENGTH.min} characters.`);
  return password;
}

export function NewAccountWindow({ onCreated, onClose }: { onCreated: (details: SignInDetails) => void; onClose: () => void }) {
  const send = useSend();
  const [role, setRole] = useState<Role>("ADMIN");

  async function create(fields: FormData) {
    const [email, name] = ["email", "name"].map((field) => String(fields.get(field)).trim());
    const password = passwordFrom(fields);
    try {
      await send(callApi("/api/users", { method: "POST", body: { email, password, name: name || undefined, role } }));
    } catch (error) {
      // The browser lets an address without an ending pass, such as alex@example. Everything else it has checked already.
      const incomplete = error instanceof ApiError && error.code === "validation_error";
      throw incomplete ? new ApiError("The e-mail address is not complete. It should look like alex@example.com.") : error;
    }
    onCreated({ who: name || email, email, password, isNew: true });
  }

  return (
    <FormDialog title="New account" action="Create account" onSave={create} onClose={onClose}>
      <TextField label="E-mail" name="email" type="email" required autoComplete="off" autoFocus hint="They sign in with it. The site itself never sends e-mails." />
      <TextField label="Name" name="name" maxLength={200} autoComplete="off" hint="Optional. It makes the account easier to recognize." />
      <RadioField label="What this person may do" value={role} choices={CHOICES} onChange={setRole} />
      <PasswordField label="First password" />
    </FormDialog>
  );
}

export function RoleWindow({ account, onClose }: { account: Account; onClose: () => void }) {
  const send = useSend();
  const [role, setRole] = useState(account.role);
  return (
    <FormDialog title={`Role of ${nameOf(account)}`} action="Save role" onSave={async () => role !== account.role && send(saveFields(`/api/users/${account.id}`, { role }, account))} onClose={onClose}>
      <RadioField label="What this person may do" value={role} choices={CHOICES} onChange={setRole} />
    </FormDialog>
  );
}

export function NewPasswordWindow({ account, onSaved, onClose }: { account: Account; onSaved: (details: SignInDetails) => void; onClose: () => void }) {
  const send = useSend();
  const who = nameOf(account);

  async function save(fields: FormData) {
    const password = passwordFrom(fields);
    await send(callApi(`/api/users/${account.id}`, { method: "PUT", body: { password } }));
    onSaved({ who, email: account.email, password, isNew: false });
  }

  return (
    <FormDialog title={`New password for ${who}`} action="Set password" onSave={save} onClose={onClose}>
      <p>The old password stops working at once, and {who} is signed out everywhere.</p>
      <PasswordField label="New password" />
    </FormDialog>
  );
}

export function PassOnWindow({ details: { who, email, password, isNew }, signInUrl, onClose }: { details: SignInDetails; signInUrl: string; onClose: () => void }) {
  const message = `${isNew ? `You have an account on the ${siteConfig.name} website now.` : `Your account on the ${siteConfig.name} website has a new password.`}

Sign in at ${signInUrl}
E-mail: ${email}
Password: ${password}

Please change the password after signing in, under Admin > Your account.`;

  // A window starts at its first button, and whoever presses Enter once too often would close this one unread.
  const actions = useRef<HTMLDivElement>(null);
  useEffect(() => (actions.current?.lastElementChild as HTMLElement).focus(), []);

  return (
    <Dialog title={isNew ? `The account of ${who} is ready` : `${who} has a new password`} onClose={onClose}>
      <p>
        Send this to {who}, best in a private message. <strong>The password is shown only now.</strong> If it gets lost, make a new one here.
      </p>
      <pre data-copied-text className="w-full border border-border-strong bg-surface p-3 font-mono text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">
        {message}
      </pre>
      <div ref={actions} className="dialog__actions">
        <Button onClick={onClose}>Done</Button>
        <CopyButton text={message} label="Copy message" className={buttonClass("primary")} />
      </div>
    </Dialog>
  );
}
