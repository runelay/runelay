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
  env: [""],
  login: ["username", "password"],
  database: ["host", "port", "database", "username", "password"],
  card: ["cardholder", "number", "expiry", "securityCode"],
};

const CREDENTIAL_LABELS: Record<string, MessageKey> = {
  username: "secrets.fieldLabels.username",
  password: "secrets.fieldLabels.password",
};

export const SECRET_FIELD_LABELS: Partial<Record<SecretType, Record<string, MessageKey>>> = {
  login: CREDENTIAL_LABELS,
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
