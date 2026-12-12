import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { findUserByEmail } from "@/lib/store";

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(c) {
        const email = String(c?.email ?? ""), pw = String(c?.password ?? "");
        const u = email && pw ? await findUserByEmail(email) : null;
        // compare even when no user, so timing doesn't reveal which emails exist
        const ok = await bcrypt.compare(pw, u?.hash ?? "$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali");
        return u && ok ? { id: u.id, name: u.name, email: u.email } : null;
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) { if (user) token.uid = user.id; return token; },
    session({ session, token }) { if (token.uid) (session.user as { id?: string }).id = String(token.uid); return session; },
  },
});
