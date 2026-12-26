import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Input } from "./input";
import { Select } from "./select";
import { Textarea } from "./textarea";
import { Label } from "./label";

describe("shared form fields (Req 26.6)", () => {
  it.each([
    [
      "Input",
      (error?: string) => <Input id="field" aria-describedby="hint" error={error} />,
      "textbox",
    ],
    [
      "Textarea",
      (error?: string) => <Textarea id="field" aria-describedby="hint" error={error} />,
      "textbox",
    ],
    [
      "Select",
      (error?: string) => (
        <Select id="field" aria-describedby="hint" error={error}>
          <option value="a">A</option>
        </Select>
      ),
      "combobox",
    ],
  ])("%s links its error message and keeps its own description", (_name, make, role) => {
    render(
      <>
        <Label htmlFor="field">Field</Label>
        <p id="hint">Hint</p>
        {make("Required")}
      </>,
    );
    const field = screen.getByRole(role, { name: "Field" });
    const error = screen.getByRole("alert");
    expect(error).toHaveTextContent("Required");
    expect(error.id).toBe("field-error");
    expect(field.getAttribute("aria-describedby")).toBe("hint field-error");
    expect(field).toHaveAttribute("aria-invalid", "true");
  });

  it("renders no error element and only the caller's description when valid", () => {
    render(<Input id="email" aria-describedby="hint" />);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("textbox").getAttribute("aria-describedby")).toBe("hint");
  });

  it("uses semantic tokens instead of hardcoded palette classes", () => {
    render(<Input id="x" />);
    const cls = screen.getByRole("textbox").className;
    expect(cls).toContain("bg-surface-raised");
    expect(cls).toContain("text-text-primary");
    expect(cls).not.toMatch(/gray-|luxury-|#[0-9a-f]{3,6}/i);
  });
});
