import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type ConsoleMessage, type Page, type Route } from "@playwright/test";

import type { SessionCreate, SessionDetail } from "../src/lib/api";
import { catalog, reviews, storedText, summary, telemetryOverview, user } from "./fixtures";

class MockApi {
  signedIn = true;
  sessions: SessionDetail[] = Object.values(reviews());
  /** Requests that change something, as "POST /sessions". */
  calls: string[] = [];
  credentials: URLSearchParams | null = null;
  created: SessionCreate | null = null;
  /** Requests that never get an answer, as "GET /sessions". */
  held = new Set<string>();
  /** Requests answered with this error status. The browser logs each one, so that line is expected. */
  errors = new Map<string, number>();
  /** What no test may cause. Checked after each test. */
  problems: string[] = [];

  session = (id: string) => this.sessions.find((item) => item.id === id);

  async reply(route: Route, path: string) {
    const request = route.request();
    const call = `${request.method()} ${path}`;
    if (request.method() !== "GET") this.calls.push(call);
    if (call === "POST /sessions") this.created = request.postDataJSON();
    if (this.held.has(call)) return;

    const error = this.errors.get(call);
    if (error) return route.fulfill({ status: error, json: { detail: "Lỗi thử nghiệm." } });

    const json = this.json(call, request.postData() ?? "");
    if (json === undefined) this.problems.push(`request without a mock: ${call}`);
    return json ? route.fulfill({ json }) : route.fulfill({ status: call === "GET /auth/me" ? 401 : 404, json: { detail: "Không có." } });
  }

  /** null: the thing does not exist. undefined: nobody wrote a mock for this request. */
  private json(call: string, body: string): unknown {
    switch (call) {
      case "GET /auth/me": return this.signedIn ? user : null;
      case "POST /auth/login":
        this.credentials = new URLSearchParams(body);
        this.signedIn = true;
        return { ok: true };
      case "POST /auth/logout":
        this.signedIn = false;
        return { ok: true };
      case "GET /sessions": return this.sessions.map(summary);
      case "GET /sessions/catalog": return catalog;
      case "GET /sessions/telemetry/overview": return telemetryOverview(this.sessions);
    }
    const [, method, id, action] = /^(\w+) \/sessions\/([^/]+)(?:\/([^/]+))?$/.exec(call) ?? [];
    const session = this.session(id);
    if (method === "GET" && !action) return session ?? null;
    if (method === "POST" && ["stt", "answer-video"].includes(action)) return { text: "Đang xử lý..." };
    if (method === "POST" && action === "answers") return { id: "new", feedback: "PENDING" };
    if (method === "PUT" && action === "complete" && session) return summary(Object.assign(session, { status: "COMPLETED" }));
    return undefined;
  }

  isExpected(message: ConsoleMessage) {
    // MediaPipe writes its start-up notes through console.error.
    if (message.text().startsWith("INFO:")) return true;
    const path = new URL(message.location().url || "about:blank").pathname.replace(/^\/api/, "");
    if (!message.text().startsWith("Failed to load resource")) return false;
    // A visitor without a session gets a 401 here, and the browser logs every failed request.
    return (path === "/auth/me" && !this.signedIn) || [...this.errors.keys()].some((call) => call.endsWith(` ${path}`));
  }
}

/** Every test gets the mocked API, and fails on an unexpected console error, CSP violation or request. */
export const test = base.extend<{ api: MockApi }>({
  api: [async ({ context, baseURL }, run) => {
    const api = new MockApi();
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL) {
        api.problems.push(`request to another host: ${url.origin}`);
        return route.abort();
      }
      return url.pathname.startsWith("/api/") ? api.reply(route, url.pathname.slice("/api".length)) : route.continue();
    });
    await context.routeWebSocket(/.*/, (socket) => {
      api.problems.push(`web socket: ${socket.url()}`);
      return socket.close();
    });
    await context.addInitScript(() => document.addEventListener("securitypolicyviolation", ({ violatedDirective, blockedURI }) => {
      console.error(`CSP violation: ${violatedDirective} ${blockedURI}`);
    }));
    context.on("console", (message) => {
      if (message.type() === "error" && !api.isExpected(message)) api.problems.push(`console: ${message.text()}`);
    });
    context.on("weberror", (error) => api.problems.push(`uncaught: ${error.error().message}`));
    await run(api);
    expect(api.problems).toEqual([]);
  }, { auto: true }],
});

// Open design decision (owner): dark or light text on teal. Until then white on these two teals, --accent and teal-500,
// is the one contrast failure let through, and only on the elements with these texts.
const TEAL = ["#27beaa", "#14b8a6"];
const WHITE_ON_TEAL = [
  "Đăng nhập", "Tạo tài khoản", // the submit buttons of both forms
  "Bảng điều khiển", "Phiên mới", "Phiên", // the current page in the navigation
  "Tạo phiên mới", "30 ngày", // the main link and the chosen period on the dashboard
  "5", "Khó", "Bắt đầu phỏng vấn", // the chosen options and the start buttons of a new session
];

/** Problems at WCAG 2.2 level A and AA, one line per element. */
export async function axeProblems(page: Page, scope = "html") {
  const { violations } = await new AxeBuilder({ page })
    .include(scope)
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const problems: string[] = [];
  for (const { id, nodes } of violations) {
    for (const { target, any, all, none } of nodes) {
      const element = target.join(" ");
      const colors = any[0]?.data as { fgColor?: string; bgColor?: string } | undefined;
      const isOpenDecision = id === "color-contrast" && colors?.fgColor === "#ffffff" && TEAL.includes(colors.bgColor ?? "")
        && WHITE_ON_TEAL.includes((await page.locator(element).innerText()).trim());
      if (!isOpenDecision) problems.push(`${id}: ${element}: ${[...any, ...all, ...none].map(({ message }) => message).join(" ")}`);
    }
  }
  return problems;
}
/** Waits for fonts and for every animation that has an end. */
export const settle = (page: Page) => page.waitForFunction(() => document.fonts.status === "loaded" && document.getAnimations()
  .every((animation) => animation.playState !== "running" || animation.effect?.getComputedTiming().iterations === Infinity));

/** How much changed between two screenshots taken one after the other: 1 is one pixel going from black to white. */
export async function pictureChange(page: Page) {
  const shots = [await page.screenshot(), await page.screenshot()];
  if (shots[0].equals(shots[1])) return 0;
  return page.evaluate(async (pngs) => {
    const [first, second] = await Promise.all(pngs.map(async (png) => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(png), (char) => char.charCodeAt(0))]));
      const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, image.width, image.height).data;
    }));
    return first.reduce((sum, value, index) => sum + Math.abs(value - second[index]), 0) / (3 * 255);
  }, shots.map((shot) => shot.toString("base64")));
}

export const inEnglish = (page: Page) => page.addInitScript(() => localStorage.setItem("invera-language", "en"));

/** Interface text with Vietnamese letters, hidden or not. Vietnamese words without accents pass. */
export async function vietnameseText(page: Page) {
  const found = await page.evaluate(() => {
    const texts = [document.title];
    const nodes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (nodes.nextNode()) if (!nodes.currentNode.parentElement!.closest("script, style")) texts.push(nodes.currentNode.textContent!);
    for (const name of ["aria-label", "placeholder", "title", "alt"]) {
      for (const element of document.body.querySelectorAll(`[${name}]`)) texts.push(element.getAttribute(name)!);
    }
    return texts;
  });
  const own = storedText();
  // Whole stored values are cut out, so a label of ours that only occurs inside one is still found.
  const rest = found.map((text) => own.reduce((left, value) => left.replaceAll(value, ""), text).trim());
  return [...new Set(rest)].filter((text) => /[đ\u0300-\u036f]/i.test(text.normalize("NFD")));
}

export const signOutButton = (page: Page) => page.getByRole("button", { name: "Đăng xuất" });

/** On a phone the navigation sits in a menu. */
export async function openMenu(page: Page) {
  if (test.info().project.name === "phone") await page.getByRole("button", { name: "Mở menu" }).click();
}

export { expect };
