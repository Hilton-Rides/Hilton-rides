/**
 * Reveal scroll-reveal island (premium-redesign task 11).
 *
 * **Validates: Requirements 22.2, 22.4, 22.5, 23.1**
 */
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { act } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { render, cleanup } from "@testing-library/react";
import { REVEAL_ROOT_MARGIN, Reveal } from "./reveal";

type IOCallback = (entries: Array<Partial<IntersectionObserverEntry>>) => void;

/** Controllable IntersectionObserver: records instances so tests can fire entries. */
class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  observed: Element[] = [];
  disconnected = false;
  constructor(
    public callback: IOCallback,
    public options?: IntersectionObserverInit,
  ) {
    FakeIntersectionObserver.instances.push(this);
  }
  observe(el: Element) {
    this.observed.push(el);
  }
  unobserve() {}
  disconnect() {
    this.disconnected = true;
  }
  takeRecords() {
    return [];
  }
  fire(isIntersecting: boolean) {
    this.callback([{ isIntersecting, target: this.observed[0] }]);
  }
}

const originalIO = globalThis.IntersectionObserver;
const originalMatchMedia = window.matchMedia;

function setReducedMotion(reduce: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

/** Places every element at `top` px from the viewport top. */
function setElementTop(top: number) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    top,
    bottom: top + 200,
    left: 0,
    right: 1024,
    width: 1024,
    height: 200,
    x: 0,
    y: top,
    toJSON: () => ({}),
  } as DOMRect);
}

const BELOW_FOLD = 5000;

beforeEach(() => {
  FakeIntersectionObserver.instances = [];
  globalThis.IntersectionObserver = FakeIntersectionObserver as unknown as typeof IntersectionObserver;
  setReducedMotion(false);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  globalThis.IntersectionObserver = originalIO;
  window.matchMedia = originalMatchMedia;
});

function wrapper(container: HTMLElement) {
  return container.querySelector<HTMLElement>("[data-testid='reveal-content']")!.parentElement!;
}

const content = <p data-testid="reveal-content">Section content</p>;

describe("Reveal server markup", () => {
  it("renders the content visible, with no reveal state or inline hiding", () => {
    const html = renderToString(<Reveal className="block">{content}</Reveal>);
    expect(html).toContain("Section content");
    expect(html).not.toContain("data-reveal");
    expect(html).not.toMatch(/opacity|style=/);
  });

  it("hydrates without a mismatch, then hides a below-the-fold section until it is in view", async () => {
    setElementTop(BELOW_FOLD);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const container = document.createElement("div");
    container.innerHTML = renderToString(<Reveal>{content}</Reveal>);
    document.body.appendChild(container);

    const onRecoverableError = vi.fn();
    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(container, <Reveal>{content}</Reveal>, { onRecoverableError });
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(errors.mock.calls.filter((args) => args.some((a) => /hydrat/i.test(String(a))))).toEqual(
      [],
    );
    expect(wrapper(container).dataset.reveal).toBe("pending");

    act(() => root!.unmount());
    container.remove();
  });
});

describe("Reveal styles in app/globals.css", () => {
  const css = readFileSync(path.resolve(__dirname, "../../app/globals.css"), "utf8");

  it("translates at most 24px and animates only opacity and transform with motion tokens", () => {
    const distances = [...css.matchAll(/--reveal-distance:\s*(\d+)px/g)].map((m) => Number(m[1]));
    expect(distances.length).toBeGreaterThan(0);
    for (const d of distances) expect(d).toBeLessThanOrEqual(24);

    const shown = css.match(/\[data-reveal="shown"\]\s*\{([^}]*)\}/)![1];
    expect(shown).toMatch(/opacity var\(--dur-slow\) var\(--ease\)/);
    expect(shown).toMatch(/transform var\(--dur-slow\) var\(--ease\)/);
    const props = shown
      .match(/transition:([^;]*);/)![1]
      .split(",")
      .map((t) => t.trim().split(/\s+/)[0]);
    expect(props.sort()).toEqual(["opacity", "transform"]);
  });

  it("forces every reveal state to its final state under prefers-reduced-motion", () => {
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toMatch(/\[data-reveal\]\s*\{\s*opacity:\s*1 !important;\s*transform:\s*none !important;/);
  });
});

describe("Reveal after mount", () => {
  it("reveals a below-the-fold section the first time it intersects and stops observing", () => {
    setElementTop(BELOW_FOLD);
    const { container } = render(<Reveal>{content}</Reveal>);
    const el = wrapper(container);
    expect(el.dataset.reveal).toBe("pending");

    const [observer] = FakeIntersectionObserver.instances;
    expect(observer.observed).toEqual([el]);
    expect(observer.options?.rootMargin).toBe(REVEAL_ROOT_MARGIN);

    act(() => observer.fire(false));
    expect(el.dataset.reveal).toBe("pending");
    act(() => observer.fire(true));
    expect(el.dataset.reveal).toBe("shown");
    expect(observer.disconnected).toBe(true);
  });

  it("leaves a section that is already on screen untouched", () => {
    setElementTop(100);
    const { container } = render(<Reveal>{content}</Reveal>);
    expect(wrapper(container).hasAttribute("data-reveal")).toBe(false);
    expect(FakeIntersectionObserver.instances).toHaveLength(0);
  });

  it("does not animate under the Reduced_Motion_Preference: content stays in its final state", () => {
    setReducedMotion(true);
    setElementTop(BELOW_FOLD);
    const { container } = render(<Reveal>{content}</Reveal>);
    expect(wrapper(container).hasAttribute("data-reveal")).toBe(false);
    expect(FakeIntersectionObserver.instances).toHaveLength(0);
  });

  it("stays visible when IntersectionObserver is unavailable", () => {
    setElementTop(BELOW_FOLD);
    // @ts-expect-error simulate an environment without IntersectionObserver
    delete globalThis.IntersectionObserver;
    const { container } = render(<Reveal>{content}</Reveal>);
    expect(wrapper(container).hasAttribute("data-reveal")).toBe(false);
  });
});
