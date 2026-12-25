"use client";

import { useState } from "react";
import Link from "next/link";
import { AdminPage, AdminSection, Item, ItemList } from "@/components/admin/page-parts";
import { useToast } from "@/components/admin/toast";
import { useFocusAfter } from "@/components/admin/use-focus-after";
import { ConnectionNote, type Connection } from "@/components/admin/wiki-assistant/connection";
import { HouseRules } from "@/components/admin/wiki-assistant/house-rules";
import { MakeKeyForm, NewKeySteps, Step, Steps, type NewKey, type WikiKeyInfo } from "@/components/admin/wiki-assistant/new-key";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { useConfirm } from "@/components/ui/dialog";
import { useLocalDay } from "@/components/ui/local-time";
import { callApi, messageOf } from "@/lib/api-client";

const changesOf = (key: WikiKeyInfo) => `/admin/audit-log?by=${encodeURIComponent(`wiki-key:${key.name}`)}`;

export function WikiAssistantAdmin({ connection, initialHouseRules, initialKeys }: { connection: Connection; initialHouseRules: string; initialKeys: WikiKeyInfo[] }) {
  const confirm = useConfirm();
  const day = useLocalDay();
  const { showError, showSuccess } = useToast();
  const [keys, setKeys] = useState(initialKeys);
  const [created, setCreated] = useState<NewKey | null>(null);
  const focusAfter = useFocusAfter(`${created?.id} ${keys.length}`);

  function made(key: NewKey) {
    setKeys((current) => [...current, key]);
    setCreated(key);
  }

  function finish(key: NewKey) {
    focusAfter(`key-${key.id}`);
    setCreated(null);
  }

  async function remove(key: WikiKeyInfo) {
    const sure = await confirm({
      title: `Remove the key “${key.name}”?`,
      text: "The assistant that uses it is locked out at once. What it has written stays, and its changes stay in the list. A removed key can’t be brought back, but you can always make a new one.",
      action: "Remove key",
      danger: true,
    });
    if (!sure) return;
    try {
      await callApi(`/api/wiki-keys/${key.id}`, { method: "DELETE" });
      const place = keys.findIndex(({ id }) => id === key.id);
      const neighbor = keys[place + 1] ?? keys[place - 1];
      focusAfter(neighbor ? `key-${neighbor.id}` : "make-key");
      setKeys((current) => current.filter(({ id }) => id !== key.id));
      setCreated((current) => (current?.id === key.id ? null : current));
      showSuccess(`The key “${key.name}” is removed.`);
    } catch (error) {
      showError(messageOf(error));
    }
  }

  return (
    <AdminPage
      title="Wiki assistant"
      intro="An AI assistant such as Claude can keep the wiki up to date for you. It works with a key of its own, which opens the wiki and nothing else: no accounts, no settings, no other pages."
    >
      {created ? (
        <NewKeySteps created={created} connection={connection} onDone={() => finish(created)} />
      ) : keys.length === 0 ? (
        <AdminSection title="First steps" text="There is no key yet, so no assistant can get in. These three steps are needed once for every assistant.">
          <Steps>
            <Step number={1} title="Make a key">
              <MakeKeyForm onMade={made} />
            </Step>
            <Step number={2} title="Save its file">
              <p className="text-muted">On the computer the assistant runs on. This part is secret. You can do it here as soon as there is a key.</p>
            </Step>
            <Step number={3} title="Give the assistant a note">
              <p className="text-muted">It says where the assistant finds everything else, and there is nothing secret in it. You can copy it here in a moment.</p>
            </Step>
          </Steps>
        </AdminSection>
      ) : (
        <AdminSection title="Note for the assistant" text="For a new session, a new assistant or another computer. There is nothing secret in it: the key stays in its file.">
          <ConnectionNote {...connection} />
          <div className="mt-8 flex flex-col items-start gap-2">
            <h3 className="text-lg">Address of the entrance</h3>
            <p data-copied-text className="font-mono text-sm [overflow-wrap:anywhere]">
              {connection.entranceUrl}
            </p>
            <CopyButton text={connection.entranceUrl} label="Copy address" />
          </div>
        </AdminSection>
      )}

      {keys.length > 0 && (
        <AdminSection title="Keys" text="Whoever has a key file can change the wiki, until you remove the key here.">
          <ItemList label="Keys">
            {keys.map((key) => (
              <Item
                key={key.id}
                title={key.name}
                details={
                  <>
                    <span>{key.lastUsedAt ? `Last used on ${day(key.lastUsedAt)}.` : "Not used yet."}</span>
                    <span>
                      Made on {day(key.createdAt)}
                      {key.createdBy ? ` by ${key.createdBy}` : ""}.
                    </span>
                  </>
                }
                actions={
                  <>
                    <Link id={`key-${key.id}`} href={changesOf(key)} className="link pointer-coarse:py-2.5">
                      See or undo its changes
                    </Link>
                    <Button size="sm" onClick={() => void remove(key)}>
                      Remove key<span className="sr-only"> “{key.name}”</span>
                    </Button>
                  </>
                }
              />
            ))}
          </ItemList>
          {!created && (
            <div className="mt-8">
              <MakeKeyForm onMade={made} />
            </div>
          )}
        </AdminSection>
      )}

      <AdminSection title="House rules" text="Optional. The assistant reads them at the start of every session, in the guide that this site gives it.">
        <HouseRules initial={initialHouseRules} />
      </AdminSection>

      <AdminSection title="Good to know">
        <ul className="flex max-w-(--measure) flex-col gap-4">
          <li>
            <p>
              <strong>Changes to a published page are visible at once.</strong> New pages stay hidden until you publish them under{" "}
              <Link href="/admin/pages" className="link">
                Pages
              </Link>
              .
            </p>
          </li>
          <li>
            <p>
              <strong>It can hide a page, but neither publish nor delete one.</strong> It can read the hidden pages of the wiki too.
            </p>
          </li>
          <li>
            <p>
              <strong>It can’t write over your work.</strong> If somebody edits a page while the assistant is working on it, the site refuses the assistant’s change
              and tells it to read the page again.
            </p>
          </li>
          <li>
            <p>
              <strong>You can stop it at any time.</strong> Remove its key here, or lock all editing under{" "}
              <Link href="/admin/settings" className="link">
                Settings
              </Link>
              : that stops assistants as well.
            </p>
          </li>
        </ul>
      </AdminSection>
    </AdminPage>
  );
}
