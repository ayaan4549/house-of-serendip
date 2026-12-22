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

it("loads the synthetic consolidated import and saves a costing snapshot through the existing tabs", () => {
  render(<AdminWorkspace />);
  fireEvent.click(screen.getByRole("button", { name: "Imports" }));
  fireEvent.click(screen.getByRole("button", { name: "Load two-supplier demonstration" }));
  expect(screen.getByText(/Synthetic import scenario loaded/)).toBeInTheDocument();
  expect(screen.getByText(/Demo woven textile · LIN-0001/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Landed costs" }));
  fireEvent.click(screen.getByRole("button", { name: "Save estimate version" }));
  expect(screen.getByText(/COST-0001 · v1 · estimate/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Pricing" }));
  fireEvent.click(screen.getByRole("button", { name: "Calculate and save price draft" }));
  expect(screen.getByText(/PRICE-0001 · retail · draft/)).toBeInTheDocument();
});
