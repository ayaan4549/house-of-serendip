import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { type ReactNode } from "react";
import { WebsitePages } from "@/modules/content/WebsitePages";
import { WEBSITE_COPY } from "@/modules/content/website-copy";
import { PRODUCTS } from "@/data/products";
import { visibleCollections, collectionCopy } from "@/modules/catalogue/collections";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    params,
    children,
  }: {
    to: string;
    params?: { slug: string };
    children: ReactNode;
  }) => <a href={params ? to.replace("$slug", params.slug) : to}>{children}</a>,
}));

describe("read-only website register", () => {
  it("shows shared mission, vision, founder and banner without a publish or edit control", () => {
    render(<WebsitePages />);
    for (const copy of [
      WEBSITE_COPY.banner,
      WEBSITE_COPY.founder,
      WEBSITE_COPY.mission,
      WEBSITE_COPY.vision,
    ])
      expect(screen.getByText(copy)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText(/This register is read-only/)).toBeInTheDocument();
  });
  it("lists all seven public collections and 17 showcase products from the actual catalogue", () => {
    const { container } = render(<WebsitePages />);
    expect(container.querySelectorAll('a[href^="/collections/"]')).toHaveLength(7);
    expect(container.querySelectorAll('a[href^="/shop/"]')).toHaveLength(17);
    for (const c of visibleCollections())
      expect(screen.getByText(new RegExp(collectionCopy(c).title + " ·"))).toBeInTheDocument();
    for (const p of PRODUCTS)
      expect(screen.getByText(p.name)).toHaveAttribute("href", "/shop/" + p.slug);
  });
});
