import "dotenv/config";
import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import { userCreateSchema } from "@/lib/validation/users";

/**
 * The part of setup.sh that touches accounts; not a command of its own. Setup
 * creates the one OWNER account a new site needs, and can give an owner or a
 * developer who is locked out a new password. Every other account is made on
 * the site, at /admin/users.
 *
 *   show             print "owner: <email>" for every OWNER, oldest first, and
 *                    then for every DEVELOPER, who has the same rights
 *   create <email>   create the OWNER; refused once the site has one
 *   reset <email>    set a new password for one of the accounts above
 *
 * The password arrives on stdin, never as an argument: every user on a machine
 * can read the arguments of every running process.
 */

async function readPassword(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

async function readAccount(email: string | undefined) {
  const parsed = userCreateSchema.safeParse({
    // Sign-in looks accounts up by lowercase email (auth.ts).
    email: email?.toLowerCase(),
    password: await readPassword(),
    role: "OWNER",
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("\n"));
  }
  return { email: parsed.data.email, passwordHash: await bcrypt.hash(parsed.data.password, 12) };
}

async function main() {
  const [action, emailArgument] = process.argv.slice(2);

  if (action === "show") {
    const owners = await prisma.user.findMany({
      where: { role: { in: ["OWNER", "DEVELOPER"] } },
      orderBy: [{ role: "desc" }, { createdAt: "asc" }],
      select: { email: true },
    });
    for (const owner of owners) console.log(`owner: ${owner.email}`);
    return;
  }

  if (action === "create") {
    const { email, passwordHash } = await readAccount(emailArgument);
    // Two separate statements: SQLite waits for its turn before a write, but not
    // when a transaction that began with reading wants to write. Nothing else
    // creates an owner, and setup runs only once at a time.
    if ((await prisma.user.count({ where: { role: "OWNER" } })) > 0) {
      throw new Error("This site already has an owner.");
    }
    // An upsert, because a site that lost its owner may still have an ADMIN with
    // this email.
    await prisma.user.upsert({
      where: { email },
      update: { passwordHash, role: "OWNER" },
      create: { email, passwordHash, role: "OWNER" },
    });
    return;
  }

  if (action === "reset") {
    const { email, passwordHash } = await readAccount(emailArgument);
    const { count } = await prisma.user.updateMany({
      where: { email, role: { in: ["OWNER", "DEVELOPER"] } },
      data: { passwordHash },
    });
    if (count === 0) throw new Error(`There is no owner or developer account with the email ${email}.`);
    return;
  }

  throw new Error("Expected show, create <email> or reset <email>.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
