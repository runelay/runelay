export type AuthMode = "signin" | "signup";

export type AuthWaits = Readonly<Record<string, number>>;

export interface AuthWaitTarget {
  mode: AuthMode;
  email: string;
}

export interface AuthRefusal extends AuthWaitTarget {
  code: string | undefined;
  until: number;
}

export interface ActiveAuthWait {
  scope: "network" | "account";
  until: number;
}
