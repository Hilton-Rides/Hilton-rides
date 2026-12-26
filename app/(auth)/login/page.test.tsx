import { describe, expect, it } from "vitest";
import LoginPage from "./page";
import { LoginForm } from "./login-form";

/** The page validates `?redirectTo=` before the form ever sees it. */
async function redirectPropFor(
  params: Record<string, string | string[] | undefined>,
) {
  const element = await LoginPage({ searchParams: Promise.resolve(params) });
  expect(element.type).toBe(LoginForm);
  return element.props.redirectTo;
}

describe("LoginPage redirectTo", () => {
  it("passes a same-site relative return path to the form", async () => {
    expect(await redirectPropFor({ redirectTo: "/fleet/lexus-lx-600" })).toBe(
      "/fleet/lexus-lx-600",
    );
    expect(await redirectPropFor({ redirectTo: ["/vehicles?category=suvs"] })).toBe(
      "/vehicles?category=suvs",
    );
  });

  it("drops absolute and protocol-relative URLs", async () => {
    for (const unsafe of ["https://evil.example", "//evil.example", "/\\evil.example"]) {
      expect(await redirectPropFor({ redirectTo: unsafe })).toBeNull();
    }
  });

  it("passes null when no return path is given", async () => {
    expect(await redirectPropFor({})).toBeNull();
  });
});
