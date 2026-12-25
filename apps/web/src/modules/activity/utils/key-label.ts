const SHORT_ID_LENGTH = 8;

export const shortKeyId = (id: string) => (id.length > SHORT_ID_LENGTH ? `${id.slice(0, SHORT_ID_LENGTH)}…` : id);
