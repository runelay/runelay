const EXAMPLE_HOST =
  /^(?:your-|your(?:domain|company|store|site|instance|subdomain|tenant|account|org)\.|(?:subdomain|tenant|instance|placeholder|example)\.|(?:server|dc|region)\.api\.)/;

const DOCUMENT_HOSTS = new Set(["raw.githubusercontent.com", "virtserver.swaggerhub.com", "dash.readme.com"]);

const UNFILLED = /%7b|%3c|[{}<>]/i;

export const isPlaceholderAddress = (address: string) => {
  const { hostname, pathname } = new URL(address);
  return EXAMPLE_HOST.test(hostname) || DOCUMENT_HOSTS.has(hostname) || UNFILLED.test(pathname);
};
