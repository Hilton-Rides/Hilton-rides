import { beforeAll, afterEach, afterAll, vi } from "vitest";
import React from "react";
import "@testing-library/jest-dom/vitest";

// Make React available globally for all tests
(global as any).React = React;

// Mock Next.js font imports
vi.mock("next/font/google", () => ({
  Inter: () => ({
    variable: "--font-inter",
    className: "inter",
  }),
  Playfair_Display: () => ({
    variable: "--font-playfair",
    className: "playfair-display",
  }),
  Geist: () => ({
    variable: "--font-geist-sans",
    className: "geist-sans",
  }),
  Geist_Mono: () => ({
    variable: "--font-geist-mono",
    className: "geist-mono",
  }),
}));

// Mock IntersectionObserver for Framer Motion
(global as any).IntersectionObserver = class IntersectionObserver {
  constructor() {}
  disconnect() {}
  observe() {}
  takeRecords() {
    return [];
  }
  unobserve() {}
};

// Mock window.matchMedia for next-themes
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// jsdom does not implement window.scrollTo and logs "Not implemented" noise
// when scroll-locking libraries (Radix Dialog) call it.
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;

// Setup global test environment
beforeAll(() => {
  // Setup code before all tests
});

afterEach(() => {
  // Cleanup after each test
});

afterAll(() => {
  // Cleanup after all tests
});
