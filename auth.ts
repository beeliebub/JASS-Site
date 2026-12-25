import NextAuth, { AuthError, CredentialsSignin, type Session } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import type { JWT } from "next-auth/jwt";
import { cache } from "react";
import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import { checkIpRateLimit, checkRateLimit, resetRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request-ip";
import { lookupSessionUser, passwordStamp } from "@/lib/session-user";

const lookupAuthSessionUser = cache((id: string) => lookupSessionUser(prisma, id));

/** Lets the sign-in form say why it is no use trying again right now. */
class TooManyAttempts extends CredentialsSignin {
  code = "too_many_attempts";
}

// The hash of a password nobody has. Comparing with it when there is no such
// account makes both answers take equally long, so that the time doesn't tell
// a stranger which e-mail addresses have an account.
const NOBODYS_HASH = "$2b$12$pcVnFH8BfYqri3EwEYesSexSAacPxN97WvwBOIVN8K1tgalJkPRu2";

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  trustHost: true,
  logger: {
    error(error) {
      const type = error instanceof AuthError ? error.type : error.name;
      if (error instanceof CredentialsSignin) console.warn(`Sign-in refused (${error.code}).`);
      // This is how an error in the code below arrives here, such as a database that doesn't answer.
      else if (type === "CallbackRouteError") console.error(error);
      // Anybody can cause the others, with a cookie that can't be read or an address that doesn't
      // exist, and a stranger must not be able to fill the log with stack traces.
      else console.warn(`Sign-in refused (${type}): ${JSON.stringify(error.message.slice(0, 120))}`);
    },
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const email = credentials?.email;
        const password = credentials?.password;

        if (typeof email !== "string" || typeof password !== "string") {
          return null;
        }
        // Longer than any address or password can be. No use looking those up, or keeping count of them.
        if (email.length > 254 || password.length > 1_000) return null;

        const ip = getClientIp(request);
        const rateLimitKey = `${email.toLowerCase()}:${ip}`;

        if (!checkIpRateLimit(ip) || !checkRateLimit(rateLimitKey)) {
          throw new TooManyAttempts();
        }

        const user = await prisma.user.findUnique({
          where: { email: email.toLowerCase() },
        });

        const valid = await bcrypt.compare(password, user?.passwordHash ?? NOBODYS_HASH);

        if (!user || !valid) {
          return null;
        }

        resetRateLimit(rateLimitKey);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          passwordStamp: passwordStamp(user.passwordHash),
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
        token.passwordStamp = user.passwordStamp;
        return token;
      }

      if (typeof token.id !== "string" || !token.id) return null;

      const result = await lookupAuthSessionUser(token.id);
      if (result.status === "gone") return null;
      if (result.status === "unknown") {
        // A lookup failure must not make Auth.js clear every signed-in user's cookie.
        console.error("Unable to refresh the session from the live user record.", result.error);
        return token;
      }

      if (token.passwordStamp !== result.user.passwordStamp) return null;

      token.role = result.user.role;
      token.email = result.user.email;
      token.name = result.user.name;
      return token;
    },
    async session({ session, token }: { session: Session; token: JWT }) {
      session.user.id = token.id;
      session.user.role = token.role;
      return session;
    },
  },
});
