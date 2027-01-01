import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import About from "@/pages/About";
import Contact from "@/pages/Contact";
import Privacy from "@/pages/Privacy";
import Terms from "@/pages/Terms";

const state = vi.hoisted(() => ({ language: "vi" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language }) }));
vi.mock("@/components/layout/Navbar", () => ({ Navbar: () => null }));
vi.mock("@/components/layout/Footer", () => ({ Footer: () => null }));

const pages = { About, Contact, Privacy, Terms };
const text = (Page: () => JSX.Element) => render(<MemoryRouter><Page /></MemoryRouter>).container;

describe.each(Object.entries(pages))("%s page", (_, Page) => {
  beforeEach(() => { state.language = "vi"; });

  it.each(["vi", "en"])("has no placeholder, sandbox note or mailbox that receives nothing (%s)", (language) => {
    state.language = language;
    expect(text(Page)).not.toHaveTextContent(/404|demo|sandbox|replace the details|thay các thông tin|@invera\.pp\.ua/i);
  });

  it("has no Vietnamese in the English interface", () => {
    state.language = "en";
    expect(text(Page).textContent).not.toMatch(/[ăđơưạ-ỹ]/i);
  });
});
