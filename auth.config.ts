import type { NextAuthConfig } from "next-auth";
import { publicRoutes, routePermissions } from "@/lib/auth/constants";

function permissionForPath(pathname: string) {
  const matches = Object.entries(routePermissions)
    .filter(([route]) => pathname === route || pathname.startsWith(`${route}/`))
    .sort(([a], [b]) => b.length - a.length);
  return matches[0]?.[1];
}

export const authConfig = {
  secret: process.env.AUTH_SECRET,
  trustHost: true,
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 8,
    updateAge: 60 * 30,
  },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const pathname = request.nextUrl.pathname;
      const isLoggedIn = Boolean(auth?.user);
      if (pathname === "/login" && isLoggedIn) {
        return Response.redirect(new URL("/dashboard", request.nextUrl));
      }
      if (publicRoutes.includes(pathname)) {
        return true;
      }
      if (!isLoggedIn) {
        return false;
      }
      if (auth?.user.mustChangePassword && pathname !== "/change-password") {
        return Response.redirect(new URL("/change-password", request.nextUrl));
      }
      const requiredPermission = permissionForPath(pathname);
      if (requiredPermission && !auth?.user.permissions?.includes(requiredPermission)) {
        return Response.redirect(new URL("/403", request.nextUrl));
      }
      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.displayName = user.displayName;
        token.language = user.language;
        token.theme = user.theme;
        token.mustChangePassword = user.mustChangePassword;
        token.roles = user.roles ?? [];
        token.permissions = user.permissions ?? [];
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id ?? "";
      session.user.displayName = token.displayName;
      session.user.language = token.language;
      session.user.theme = token.theme;
      session.user.mustChangePassword = token.mustChangePassword;
      session.user.roles = token.roles ?? [];
      session.user.permissions = token.permissions ?? [];
      return session;
    },
  },
} satisfies NextAuthConfig;
