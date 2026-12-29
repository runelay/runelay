import {
  ComputerTerminal01Icon,
  CreditCardIcon,
  DatabaseIcon,
  FingerPrintIcon,
  FlashIcon,
  HourglassIcon,
  Key01Icon,
  Note01Icon,
  SourceCodeIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import type { MemoryFolderColor, SecretApproval, SecretType } from "@runelay/shared";
import type { MessageKey } from "@/lib/i18n";

export const SECRET_TYPE_ICON: Record<SecretType, IconSvgElement> = {
  key: Key01Icon,
  env: SourceCodeIcon,
  login: UserIcon,
  database: DatabaseIcon,
  ssh: ComputerTerminal01Icon,
  note: Note01Icon,
  card: CreditCardIcon,
};

export const SECRET_TYPE_COLOR: Record<SecretType, MemoryFolderColor> = {
  key: "blue",
  env: "green",
  login: "teal",
  database: "purple",
  ssh: "gray",
  note: "yellow",
  card: "orange",
};

export const SECRET_APPROVAL_ICON: Record<SecretApproval, IconSvgElement> = {
  hour: HourglassIcon,
  always: FingerPrintIcon,
  never: FlashIcon,
};

export const SECRET_APPROVAL_COLOR: Record<SecretApproval, MemoryFolderColor> = {
  hour: "blue",
  always: "pink",
  never: "yellow",
};

export const SECRET_PRESET_FIELDS: Partial<Record<SecretType, readonly string[]>> = {
  login: ["username", "password", "url"],
  database: ["host", "port", "database", "username", "password"],
  card: ["number", "cardholder", "expiry", "securityCode"],
};

const PLAIN_FIELDS: Partial<Record<SecretType, readonly string[]>> = {
  login: ["username", "url"],
  database: ["host", "port", "database", "username"],
  card: ["cardholder"],
};

export const isPlainSecretField = (type: SecretType, name: string) => PLAIN_FIELDS[type]?.includes(name) ?? false;

export const ROW_SELECT =
  "flex h-11 w-auto min-w-0 items-center gap-1.5 rounded-lg bg-transparent pr-2 pl-3 text-sm font-medium outline-none transition-colors duration-150 hover:bg-foreground/[0.06] focus-visible:ring-2 focus-visible:ring-ring/30 data-[state=open]:bg-foreground/[0.06] sm:h-8.5 dark:bg-transparent dark:hover:bg-foreground/[0.06]";

const CREDENTIAL_LABELS: Record<string, MessageKey> = {
  username: "secrets.fieldLabels.username",
  password: "secrets.fieldLabels.password",
};

export const SECRET_FIELD_LABELS: Partial<Record<SecretType, Record<string, MessageKey>>> = {
  login: { ...CREDENTIAL_LABELS, url: "secrets.fieldLabels.url" },
  database: {
    ...CREDENTIAL_LABELS,
    host: "secrets.fieldLabels.host",
    port: "secrets.fieldLabels.port",
    database: "secrets.fieldLabels.database",
  },
  card: {
    cardholder: "secrets.fieldLabels.cardholder",
    number: "secrets.fieldLabels.number",
    expiry: "secrets.fieldLabels.expiry",
    securityCode: "secrets.fieldLabels.securityCode",
  },
};
