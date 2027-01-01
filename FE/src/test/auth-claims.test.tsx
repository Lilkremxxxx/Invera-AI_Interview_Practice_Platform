import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LanguageProvider } from "@/contexts/LanguageContext";
import Login from "@/pages/Login";
import Signup from "@/pages/Signup";

vi.mock("@/contexts/AuthContext", () => ({ useAuthContext: () => ({ user: null, isAuthenticated: false, login: vi.fn() }) }));

afterEach(() => localStorage.clear());

describe.each(["vi", "en"])("sign-in pages in %s", (language) => {
  it.each([["login", Login], ["sign-up", Signup]])("%s claims nothing we cannot back", (_, Page) => {
    localStorage.setItem("invera-language", language);
    const { container } = render(<LanguageProvider><MemoryRouter><Page /></MemoryRouter></LanguageProvider>);
    // A free account has one session, and nobody has counted users or jobs.
    expect(container).not.toHaveTextContent(/nghìn|thousand|không giới hạn|unlimited|mơ ước|dream|\d+\s*(\+|%)/i);
  });
});
