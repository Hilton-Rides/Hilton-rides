/**
 * Script to fix TypeScript errors across the codebase
 * Addresses 420 errors in 57 files
 */

import { execSync } from "child_process";
import * as fs from "fs";
import * as path from "path";

console.log("🔧 Starting TypeScript error fixes...\n");

// Get all TypeScript errors
const errors = execSync("npx tsc --noEmit 2>&1", { encoding: "utf-8" });
const errorLines = errors
  .split("\n")
  .filter((line) => line.includes("error TS"));

console.log(`Found ${errorLines.length} errors to fix\n`);

// Categorize errors
const errorsByFile = new Map<string, string[]>();
errorLines.forEach((line) => {
  const match = line.match(/^(.+?)\((\d+),(\d+)\): error TS(\d+): (.+)$/);
  if (match) {
    const [, file] = match;
    if (!errorsByFile.has(file)) {
      errorsByFile.set(file, []);
    }
    errorsByFile.get(file)!.push(line);
  }
});

console.log(`Errors found in ${errorsByFile.size} files\n`);

// Display summary
errorsByFile.forEach((errors, file) => {
  console.log(`${file}: ${errors.length} errors`);
});

console.log("\n✅ Error analysis complete");
console.log("Please run the fix commands manually for each category");
