import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { AdminWorkspace } from "@/modules/admin/AdminWorkspace";
describe("admin workspace", () => {
  it("shows demo warning and approves a sample supplier with audit entry", () => {
    render(<AdminWorkspace />);
    expect(screen.getByText(/Public staging demonstration/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Suppliers" }));
    fireEvent.click(screen.getByRole("button", { name: /Demo Clay Studio/ }));
    fireEvent.click(screen.getByRole("button", { name: "Approve demo supplier" }));
    expect(screen.getByRole("status")).toHaveTextContent("recorded");
    fireEvent.click(screen.getByRole("button", { name: "Staff & audit" }));
    expect(screen.getByText("verify · SUP-0002")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Simulated staff role"), {
      target: { value: "supplier" },
    });
    expect(screen.queryByText("verify · SUP-0002")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Pricing" }));
    expect(screen.getByText("Restricted workspace")).toBeInTheDocument();
  });
});
