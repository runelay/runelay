const ID_SHOWN = 6;

export const maskedLink = (url: string) => {
  const { host, pathname } = new URL(url);
  return `${host}${pathname.slice(0, "/s/".length + ID_SHOWN)}…#••••••••••`;
};
