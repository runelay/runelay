import { describe, expect, test } from "bun:test";
import { siteIcon, siteLink, siteOf } from "../secret-site";

describe("secret site", () => {
  test("only the host of a public site goes to the icon service", () => {
    const icon = "https://www.google.com/s2/favicons?domain=app.example.com&sz=128";
    for (const site of [
      "app.example.com",
      " https://App.Example.com/login?token=abc#x ",
      "http://ana:pw@app.example.com:8080/a",
    ])
      expect(siteIcon(site)).toBe(icon);
  });

  test("an address that is not public asks for no icon", () => {
    for (const site of [
      null,
      "",
      "exemplo",
      "localhost:3000",
      "192.168.0.10",
      "https://[::1]/",
      "nas.local",
      "ftp://a.com",
      "javascript:alert(1)",
    ])
      expect(siteIcon(site)).toBeNull();
  });

  test("the link opens web addresses only", () => {
    expect(siteLink("example.com/login")).toBe("https://example.com/login");
    expect(siteLink("http://192.168.0.10:8080")).toBe("http://192.168.0.10:8080/");
    for (const site of [
      null,
      "",
      "javascript:alert(1)",
      "javascript://a.com/%0aalert(1)",
      "data://a",
      "file:///etc/hosts",
    ])
      expect(siteLink(site)).toBeNull();
  });

  test("only a login has a site", () => {
    const fields = [{ name: "url", value: "example.com" }];
    expect(siteOf("login", fields)).toBe("example.com");
    expect(siteOf("env", fields)).toBeNull();
    expect(siteOf("login")).toBeNull();
  });
});
