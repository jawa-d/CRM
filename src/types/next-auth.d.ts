import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      displayName?: string | null;
      language?: string | null;
      theme?: string | null;
      mustChangePassword?: boolean;
      roles?: string[];
      permissions?: string[];
    };
  }

  interface User {
    id: string;
    displayName?: string | null;
    language?: string | null;
    theme?: string | null;
    mustChangePassword?: boolean;
    roles?: string[];
    permissions?: string[];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    displayName?: string | null;
    language?: string | null;
    theme?: string | null;
    mustChangePassword?: boolean;
    roles?: string[];
    permissions?: string[];
  }
}
