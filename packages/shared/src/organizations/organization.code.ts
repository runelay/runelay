const CODE_LENGTH = 6;

export const organizationCode = (id: string) =>
  id
    .replace(/[^a-z0-9]/gi, "")
    .slice(-CODE_LENGTH)
    .toUpperCase();
