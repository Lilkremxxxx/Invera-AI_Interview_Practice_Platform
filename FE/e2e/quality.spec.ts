import type { Locator, Page } from "@playwright/test";

import { axeProblems, expect, inEnglish, openMenu, pictureChange, settle, signOutButton, test, vietnameseText } from "./test";

interface Screen {
  name: string;
  path: string;
  /** Visible once the page has its data. In both languages, as are the names in `prepare`. */
  ready: (page: Page) => Locator;
  signedOut?: boolean;
  prepare?: (page: Page) => Promise<void>;
}

const heading = (name: string | RegExp) => (page: Page) => page.getByRole("heading", { name });
const text = (value: string | RegExp) => (page: Page) => page.getByText(value).first();
const next = (page: Page) => page.getByRole("button", { name: /^(Tiếp theo|Next)$/ });

const chooseRole = async (page: Page) => {
  await page.getByRole("button", { name: /Frontend Developer/ }).click();
  await next(page).click();
};

const fillForm = async (page: Page) => {
  await chooseRole(page);
  await page.getByRole("radio", { name: /^Junior/ }).click();
  await next(page).click();
  await page.getByRole("button", { name: "5", exact: true }).click();
  await page.getByRole("button", { name: /^(Khó|Hard)$/ }).click();
};

const screens: Screen[] = [
  { name: "landing", path: "/", ready: heading(/Tập nói trước khi phỏng vấn thật|Say it out loud before the real interview/), signedOut: true },
  { name: "login", path: "/login", ready: heading(/Chào mừng trở lại|Welcome back/), signedOut: true },
  {
    name: "login, refused",
    path: "/login",
    ready: text(/Email hoặc mật khẩu không đúng|Incorrect email or password/),
    signedOut: true,
    prepare: async (page) => {
      await page.getByLabel("Email").fill("ung.vien@example.com");
      await page.getByLabel(/^(Mật khẩu|Password)$/).fill("sai-mat-khau");
      await page.getByRole("button", { name: /^(Đăng nhập|Log in)$/ }).click();
    },
  },
  { name: "sign-up", path: "/signup", ready: heading(/Tạo tài khoản|Create account/), signedOut: true },
  { name: "dashboard", path: "/app", ready: (page) => page.getByRole("link", { name: /Xem tất cả|View all/ }) },
  { name: "new session, role", path: "/app/new", ready: heading(/Chọn vai trò mục tiêu|Choose Your Target Role/) },
  { name: "new session, level", path: "/app/new", ready: heading(/Chọn cấp độ kinh nghiệm|Select Experience Level/), prepare: chooseRole },
  {
    name: "new session, options",
    path: "/app/new",
    ready: heading(/Cấu hình tùy chọn|Configure Options/),
    prepare: fillForm,

  },
  { name: "sessions", path: "/app/sessions", ready: (page) => page.getByText(/Đợi AI chấm điểm|Waiting for AI grading/).filter({ visible: true }).first() },
  {
    name: "sessions, one being finished",
    path: "/app/sessions",
    ready: text(/Hãy chờ chút Invera chấm điểm|Please wait while Invera grades/),
    prepare: async (page) => {
      await page.evaluate(() => sessionStorage.setItem(
        "invera_pending_session_completion", JSON.stringify({ sessionId: "empty", status: "completing", startedAt: Date.now() }),
      ));
      await page.reload();
    },
  },
  { name: "review, scored", path: "/app/sessions/scored", ready: text(/Cách bạn nói|How you spoke/) },
  { name: "review, scoring", path: "/app/sessions/scoring", ready: text(/Đang chấm 1 câu|Scoring 1 answer/) },
  { name: "review, failed", path: "/app/sessions/failed", ready: text(/Có 1 câu chưa chấm được|1 answer was not scored/) },
  { name: "review, provisional", path: "/app/sessions/provisional", ready: text(/Điểm tạm tính|Provisional score/) },
  { name: "review, empty", path: "/app/sessions/empty", ready: text(/Chưa có câu trả lời nào|No answers yet/) },
];

const moving = (page: Page) => page.evaluate(() => document.getAnimations()
  .filter((animation) => animation.playState === "running")
  .map((animation) => `${(animation.effect as KeyframeEffect).target?.outerHTML.slice(0, 120)}`));

/** Text that takes up room but cannot be seen. Chart tooltips wait for the mouse, so they do not count. */
const hiddenText = (page: Page) => page.evaluate(() => [...document.body.querySelectorAll("*:not(.recharts-tooltip-wrapper *)")]
  .filter((element) => [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()))
  .filter((element) => element.checkVisibility() && !element.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
  .map((element) => element.outerHTML.slice(0, 120)));

for (const { name, path, ready, signedOut, prepare } of screens) {
  const open = async (page: Page) => {
    await page.goto(path);
    await prepare?.(page);
    await expect(ready(page)).toBeVisible();
    // Away from the last click: what comes to lie under the mouse starts its hover transition.
    await page.mouse.move(0, 0);
    await settle(page);
  };

  test(`layout and axe: ${name}`, async ({ page, api }) => {
    api.signedIn = !signedOut;
    api.errors.set("POST /auth/login", 401);
    await open(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), "pixels of horizontal scroll").toBe(0);
    expect(await axeProblems(page)).toEqual([]);
  });

  test(`reduced motion: ${name}`, async ({ page, api }) => {
    api.signedIn = !signedOut;
    api.errors.set("POST /auth/login", 401);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    expect(await moving(page)).toEqual([]);
    // Two pictures, for what a canvas or a script moves. In a window as tall as the page, because a full-page
    // screenshot resizes the window each time, and that alone changes the edges of some letters.
    const { width, height } = page.viewportSize()!;
    await page.setViewportSize({ width, height: Math.max(height, await page.evaluate(() => document.documentElement.scrollHeight)) });
    await settle(page);
    // Not zero: the browser can draw the edge of an icon a shade differently each time, which measured 2.9 in CI.
    expect(await pictureChange(page), "change between two screenshots").toBeLessThan(6);
    expect(await hiddenText(page)).toEqual([]);
  });

  test(`no Vietnamese in English: ${name}`, async ({ page, api }) => {
    api.signedIn = !signedOut;
    api.errors.set("POST /auth/login", 401);
    await inEnglish(page);
    await open(page);
    expect(await vietnameseText(page)).toEqual([]);
  });
}

test("loading states stand still with reduced motion, and only then", async ({ page, api }) => {
  const spinner = page.locator("svg.lucide-loader-circle:visible");
  for (const [request, path] of [["GET /auth/me", "/app"], ["GET /sessions", "/app"], ["GET /sessions", "/app/sessions"]]) {
    api.held = new Set([request]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await expect(spinner).toHaveCount(1);
    await settle(page);
    expect(await moving(page), `${path} while ${request} is open`).toEqual([]);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    expect(await moving(page)).toHaveLength(1);
  }
});

/** Presses Tab until `target` has the focus. Fails when a stop on the way looks the same with and without focus. */
async function tabTo(page: Page, target: Locator) {
  await page.evaluate(() => {
    const look = (element: Element) => {
      const { outline, boxShadow, backgroundColor, borderColor } = getComputedStyle(element);
      return [outline, boxShadow, backgroundColor, borderColor].join();
    };
    const before = new Map([...document.querySelectorAll(":not(:focus)")].map((element) => [element, look(element)]));
    Object.assign(window, {
      focusProblem: () => {
        const element = document.activeElement!;
        element.getAnimations().forEach((animation) => animation.finish());
        return element === document.body || before.get(element) !== look(element) ? null : element.outerHTML;
      },
    });
  });
  const problems: string[] = [];
  for (let presses = 0; presses < 80; presses += 1) {
    await page.keyboard.press("Tab");
    const problem = await page.evaluate(() => (window as unknown as { focusProblem: () => string | null }).focusProblem());
    if (problem) problems.push(problem);
    if (await target.evaluate((element) => element === document.activeElement)) {
      expect(problems, "focus cannot be seen").toEqual([]);
      return;
    }
  }
  throw new Error(`Tab never reached ${target}`);
}

test.describe("keyboard only", () => {
  test("landing page to sign-up", async ({ page, api }) => {
    api.signedIn = false;
    await page.goto("/");
    await tabTo(page, page.getByRole("main").getByRole("link", { name: "Đăng ký và luyện thử" }).first());
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/signup");
  });

  test("sign in, then from the dashboard to the new session form", async ({ page, api }) => {
    api.signedIn = false;
    await page.goto("/login");
    await tabTo(page, page.getByLabel("Email"));
    await page.keyboard.type("ung.vien@example.com");
    await tabTo(page, page.getByLabel("Mật khẩu", { exact: true }));
    await page.keyboard.type("mat-khau-gia");
    await tabTo(page, page.getByRole("button", { name: "Đăng nhập" }));
    await page.keyboard.press("Enter");

    await expect(page.getByRole("link", { name: "Xem tất cả" })).toBeVisible();
    await tabTo(page, page.getByRole("link", { name: "Tạo phiên mới" }));
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/app/new");
  });

  test("new session form", async ({ page, api }) => {
    api.held.add("POST /sessions");
    await page.goto("/app/new");
    await tabTo(page, page.getByRole("button", { name: /Frontend Developer/ }));
    await page.keyboard.press("Enter");
    await tabTo(page, next(page));
    await page.keyboard.press("Enter");
    await tabTo(page, page.getByRole("radio", { name: /^Intern/ }));
    for (const level of [/^Fresher/, /^Junior/]) {
      // Radix selects while the key is still down, which an instant press is not.
      await page.keyboard.down("ArrowDown");
      await expect(page.getByRole("radio", { name: level })).toBeChecked();
      await page.keyboard.up("ArrowDown");
    }
    await tabTo(page, next(page));
    await page.keyboard.press("Enter");
    await tabTo(page, page.getByRole("button", { name: "5", exact: true }));
    await page.keyboard.press("Enter");
    await tabTo(page, page.getByRole("button", { name: "Khó" }));
    await page.keyboard.press("Enter");
    await tabTo(page, page.getByRole("button", { name: "Bắt đầu phỏng vấn" }).first());
    await page.keyboard.press("Enter");
    await expect.poll(() => api.created).toMatchObject({ role: "frontend", level: "junior", question_count: 5 });
  });

  test("from the sessions list to a quote in its answer", async ({ page }) => {
    await page.goto("/app/sessions");
    const scored = page.getByRole("main").getByRole("link", { name: /Lập trình viên Frontend/ }).first();
    await expect(scored).toBeVisible();
    await tabTo(page, scored);
    await page.keyboard.press("Enter");
    const quote = page.getByRole("button", { name: /Xem trong câu 1/ }).first();
    await expect(quote).toBeVisible();
    await tabTo(page, quote);
    await page.keyboard.press("Enter");
    await expect(page.locator("mark")).toBeFocused();
  });

  test("the phone menu gives the focus back, and signs out", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "phone", "only phones have this menu, the one dialog here that a button opens");
    await page.goto("/app/sessions");
    const trigger = page.getByRole("button", { name: "Mở menu" });
    await expect(trigger).toBeVisible();
    await tabTo(page, trigger);
    await page.keyboard.press("Enter");
    const menu = page.getByRole("dialog");
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("link").first()).toBeFocused();
    await settle(page);
    expect(await axeProblems(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(menu).toBeVisible();
    await settle(page);
    await tabTo(page, signOutButton(page));
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/");
  });
});

for (const theme of ["light", "dark"]) {
  test(`error toast, ${theme} theme`, async ({ page, api }, testInfo) => {
    api.errors.set("POST /sessions", 400);
    await page.goto("/app/new");
    await fillForm(page);
    await page.getByRole("button", { name: "Bắt đầu phỏng vấn" }).first().click();

    const toast = page.locator("li", { hasText: "Lỗi tạo session" });
    await expect(toast).toContainText("Lỗi thử nghiệm.");
    // Under the mouse it stays open. Otherwise it closes by itself after 5 seconds.
    await toast.hover();
    // Set here, because the saved theme would only count from the next page load.
    await page.evaluate((value) => { document.documentElement.className = value; }, theme);
    await settle(page);
    expect(await axeProblems(page, "li[data-state=open]")).toEqual([]);
    // The interview room has its top bar in the first 64 pixels.
    if (testInfo.project.name === "phone") expect((await toast.boundingBox())!.y).toBeGreaterThanOrEqual(64);
    const close = toast.getByRole("button", { name: "Đóng thông báo" });
    const { width, height } = (await close.boundingBox())!;
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
    await expect(close).toHaveCSS("opacity", "1");
    await close.click();
    await expect(toast).toBeHidden();
  });
}

test("the checks themselves can fail", async ({ page, api }) => {
  await page.goto("/login");
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", '<img src="https://outside.example/a.png"><button></button><p style="color:#aaa;background:#fff">mờ</p>');
  });
  await expect.poll(() => api.problems.join()).toContain("CSP violation: img-src https://outside.example/a.png");
  expect(await vietnameseText(page)).toContain("mờ");
  expect((await axeProblems(page)).map((line) => line.split(":")[0])).toEqual(expect.arrayContaining(["button-name", "color-contrast", "image-alt"]));
  await page.goto("https://outside.example/").catch(() => undefined);
  expect(api.problems).toContain("request to another host: https://outside.example");
  api.problems = [];
});
