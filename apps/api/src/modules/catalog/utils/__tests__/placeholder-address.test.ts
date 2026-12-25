import { expect, test } from "bun:test";
import { isPlaceholderAddress } from "@/modules/catalog/utils/placeholder-address";

test("tells an example address from a real one", () => {
  for (const address of [
    "https://server.api.mailchimp.com/3.0",
    "https://your-domain.atlassian.net",
    "https://yourcompany.example.net",
    "https://subdomain.example.net/api",
    "https://raw.githubusercontent.com",
    "https://virtserver.swaggerhub.com/org/api/2",
    "https://api.example.net/{account}/v1",
  ])
    expect([address, isPlaceholderAddress(address)]).toEqual([address, true]);
  for (const address of [
    "https://server.smartlead.ai/api",
    "https://api.example.net/v1",
    "https://my.sevdesk.de/api/v1",
    "https://account.api.example.net",
    "https://us-east-1.api.example.net",
  ])
    expect([address, isPlaceholderAddress(address)]).toEqual([address, false]);
});
