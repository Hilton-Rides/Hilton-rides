import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  ACCOUNT_LINKS,
  REGISTER_HREF,
  SIGN_IN_HREF,
  STAFF_LINK,
  accountMenuLabel,
  firstName,
  formatUnreadCount,
  getInitials,
  normalizeUnreadCount,
  safeReturnPath,
  showUnreadBadge,
  signInHrefWithReturn,
  toNavbarSession,
  unreadPhrase,
} from "./account";

const APP_DIR = path.resolve(__dirname, "../../app");

/** URL paths of every `page.tsx` under app/, with route groups removed. */
function collectRoutes(dir: string, segments: string[] = [], out = new Set<string>()) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      const isGroup = entry.startsWith("(") && entry.endsWith(")");
      collectRoutes(full, isGroup ? segments : [...segments, entry], out);
    } else if (entry === "page.tsx") {
      out.add("/" + segments.join("/"));
    }
  }
  return out;
}

describe("account routes", () => {
  it("only links to pages that exist under app/", () => {
    const routes = collectRoutes(APP_DIR);
    const hrefs = [
      SIGN_IN_HREF,
      REGISTER_HREF,
      STAFF_LINK.href,
      ...ACCOUNT_LINKS.map((link) => link.href.split("?")[0]),
    ];
    for (const href of hrefs) {
      expect(routes.has(href), `${href} has no page`).toBe(true);
    }
  });
});

describe("signInHrefWithReturn", () => {
  it("carries a same-origin return path in redirectTo", () => {
    expect(signInHrefWithReturn("/vehicles?category=suv")).toBe(
      "/login?redirectTo=%2Fvehicles%3Fcategory%3Dsuv",
    );
  });

  it("falls back to / for absolute or protocol-relative URLs", () => {
    for (const unsafe of ["https://evil.example", "//evil.example", "/\\evil.example", ""]) {
      expect(signInHrefWithReturn(unsafe)).toBe("/login?redirectTo=%2F");
    }
  });
});

describe("safeReturnPath", () => {
  it("keeps same-site relative paths, including query and hash", () => {
    expect(safeReturnPath("/fleet/lexus-lx-600", "/dashboard")).toBe("/fleet/lexus-lx-600");
    expect(safeReturnPath("/vehicles?category=suvs#list", "/dashboard")).toBe(
      "/vehicles?category=suvs#list",
    );
  });

  it("falls back for absolute, protocol-relative, control-character and non-string values", () => {
    for (const unsafe of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "/\t/evil.example",
      "/\n/evil.example",
      "javascript:alert(1)",
      "fleet",
      "",
      null,
      undefined,
      ["/dashboard"],
    ]) {
      expect(safeReturnPath(unsafe, "/dashboard")).toBe("/dashboard");
    }
  });
});

describe("unread badge", () => {
  it("caps at 99+", () => {
    expect(formatUnreadCount(1)).toBe("1");
    expect(formatUnreadCount(99)).toBe("99");
    expect(formatUnreadCount(100)).toBe("99+");
    expect(formatUnreadCount(12345)).toBe("99+");
  });

  it("coerces invalid counts to 0", () => {
    for (const bad of [-3, 0, 0.9, Number.NaN, Infinity, "5", null, undefined]) {
      expect(normalizeUnreadCount(bad)).toBe(0);
    }
    expect(normalizeUnreadCount(4.8)).toBe(4);
  });

  it("shows only for staff with a positive count", () => {
    expect(showUnreadBadge(true, 1)).toBe(true);
    expect(showUnreadBadge(true, 0)).toBe(false);
    expect(showUnreadBadge(false, 9)).toBe(false);
  });

  it("builds the accessible name with the count only when the badge shows", () => {
    expect(accountMenuLabel("Jane", true, 3)).toBe(
      "Account menu for Jane, 3 unread notifications",
    );
    expect(accountMenuLabel("Jane", true, 1)).toBe(
      "Account menu for Jane, 1 unread notification",
    );
    expect(accountMenuLabel("Jane", true, 500)).toBe(
      "Account menu for Jane, 99+ unread notifications",
    );
    expect(accountMenuLabel("Jane", true, 0)).toBe("Account menu for Jane");
    expect(accountMenuLabel("Jane", false, 8)).toBe("Account menu for Jane");
    expect(unreadPhrase(2)).toBe("2 unread notifications");
  });

  it("property: the label mentions the badge text iff the badge shows", () => {
    fc.assert(
      fc.property(fc.boolean(), fc.integer({ min: -5, max: 500 }), (staff, count) => {
        const label = accountMenuLabel("Sam", staff, count);
        const shows = showUnreadBadge(staff, count);
        expect(label.includes("unread")).toBe(shows);
        if (shows) expect(label).toContain(formatUnreadCount(count));
      }),
      { numRuns: 100 },
    );
  });
});

describe("initials and session mapping", () => {
  it("uses first and last initials, one initial for one word, else the e-mail", () => {
    expect(getInitials("Jane Doe")).toBe("JD");
    expect(getInitials("  mary  ann  smith ")).toBe("MS");
    expect(getInitials("Cher")).toBe("C");
    expect(getInitials("", "zed@example.com")).toBe("Z");
    expect(getInitials("", "")).toBe("?");
  });

  it("returns the first word as the first name", () => {
    expect(firstName("Jane Doe")).toBe("Jane");
    expect(firstName("  Cher ")).toBe("Cher");
  });

  it("maps a user to the minimal session and falls back to the e-mail local part", () => {
    expect(
      toNavbarSession({ id: "1", email: "a@b.co", fullName: " Ada Lovelace " }),
    ).toEqual({ id: "1", name: "Ada Lovelace", email: "a@b.co" });
    expect(toNavbarSession({ id: "1", email: "ada@b.co", fullName: 5 })).toEqual({
      id: "1",
      name: "ada",
      email: "ada@b.co",
    });
    expect(toNavbarSession({ id: "1" }).name).toBe("Account");
  });

  it("carries no fields beyond id, name and email", () => {
    const session = toNavbarSession({
      id: "1",
      email: "a@b.co",
      fullName: "A B",
      ...({ access_token: "secret" } as object),
    });
    expect(Object.keys(session).sort()).toEqual(["email", "id", "name"]);
  });
});
