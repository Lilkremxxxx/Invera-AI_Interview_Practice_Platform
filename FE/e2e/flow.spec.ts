import { reviews } from "./fixtures";
import { expect, openMenu, signOutButton, test } from "./test";

test("landing page, sign in, dashboard, sessions, review, sign out", async ({ page, api }) => {
  api.signedIn = false;
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chinh phục buổi phỏng vấn tiếp theo với công nghệ AI tiên tiến");
  await openMenu(page);
  await page.getByRole("navigation").getByRole("link", { name: "Đăng nhập" }).click();

  await page.getByLabel("Email").fill("ung.vien@example.com");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("mat-khau-gia");
  await page.getByRole("button", { name: "Đăng nhập" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Xin chào, ung.vien");
  expect(Object.fromEntries(api.credentials!)).toEqual({ username: "ung.vien@example.com", password: "mat-khau-gia" });
  await expect(page.getByText("Tổng số phiên").locator("../..")).toContainText("5");
  await expect(page.getByText("Phiên hoàn thành").locator("../..")).toContainText("4");

  await openMenu(page);
  await page.getByRole("link", { name: "Phiên", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lịch sử");
  const rows = page.getByRole("main").getByRole("link", { name: /Frontend Developer/ });
  await expect(rows).toHaveCount(5);
  await expect(rows.filter({ hasText: "Đợi AI chấm điểm" })).toHaveCount(1);
  await expect(rows.filter({ hasText: "Đang thực hiện" })).toHaveCount(1);

  await page.getByRole("button", { name: "Live session" }).click();
  await expect(page.getByRole("heading", { name: "Không tìm thấy phiên nào" })).toBeVisible();
  await page.getByRole("button", { name: "Tất cả", exact: true }).click();
  await rows.first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Xem lại buổi phỏng vấn");

  await openMenu(page);
  await signOutButton(page).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chinh phục buổi phỏng vấn tiếp theo với công nghệ AI tiên tiến");
  expect(api.calls).toEqual(["POST /auth/login", "POST /auth/logout"]);
  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chào mừng trở lại");
});

test("new session form, up to the start action", async ({ page, api }) => {
  // No answer to the request, so the interview room never opens.
  api.held.add("POST /sessions");
  await page.goto("/app");
  await page.getByRole("link", { name: "Tạo phiên mới" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tạo phiên mới");
  const next = page.getByRole("button", { name: "Tiếp theo" });
  const start = page.getByRole("button", { name: "Bắt đầu phỏng vấn" });

  await expect(next).toBeDisabled();
  await page.getByRole("button", { name: /^Tiếng Anh/ }).click();
  await page.getByPlaceholder("Tìm kiếm vai trò...").fill("frontend");
  await page.getByRole("button", { name: /Frontend Developer/ }).click();
  await next.click();

  await expect(next).toBeDisabled();
  await page.getByRole("radio", { name: /^Junior/ }).click();
  await next.click();

  await expect(start.first()).toBeDisabled();
  await page.getByRole("button", { name: "5", exact: true }).click();
  await page.getByRole("button", { name: "Trung bình" }).click();
  await start.first().click();

  await expect(page.getByRole("button", { name: "Đang tạo..." }).first()).toBeDisabled();
  expect(api.created).toEqual({
    major: "technology", role: "frontend", level: "junior", mode: "camera", language: "en", question_count: 5,
  });
});

test.describe("review page", () => {
  const score = { scored: "7.0", scoring: "7.0", failed: "7.0", provisional: "5.0", empty: "Chưa có điểm" };
  const text = {
    scored: ["Câu đã chấm", "Đánh giá theo tiêu chí", "Cách bạn nói", "128"],
    scoring: ["Đang chấm 1 câu", "Tạm tính trên các câu đã chấm", "AI đang chuẩn bị báo cáo"],
    failed: ["Có 1 câu chưa chấm được", "Chưa chấm được câu này.", "Tạm tính trên các câu đã chấm"],
    provisional: ["Điểm tạm tính: lúc đó AI chấm điểm không dùng được"],
    empty: ["Chưa có câu trả lời nào"],
  };

  for (const state of Object.keys(reviews()) as (keyof typeof text)[]) {
    test(state, async ({ page }) => {
      await page.goto(`/app/sessions/${state}`);
      await expect(page.getByTestId("overall-score")).toContainText(score[state]);
      for (const line of text[state]) await expect(page.getByText(line).first()).toBeVisible();
      await expect(page.getByRole("button", { name: "Tiếp tục" })).toBeVisible({ visible: state === "empty" });
    });
  }

  test("the page updates by itself when scoring ends", async ({ page, api }) => {
    await page.goto("/app/sessions/scoring");
    await expect(page.getByText("Đang chấm 1 câu")).toBeVisible();
    Object.assign(api.session("scoring")!, { ...reviews().scored, id: "scoring", avg_score: 8 });
    await expect(page.getByTestId("overall-score")).toContainText("8.0");
    await expect(page.getByText("Đang chấm 1 câu")).toBeHidden();
  });

  test("a session that does not exist", async ({ page, api }) => {
    api.errors.set("GET /sessions/unknown", 404);
    await page.goto("/app/sessions/unknown");
    await expect(page.getByText("Không tìm thấy buổi phỏng vấn này")).toBeVisible();
  });
});

test("the saved dark theme comes back with the account, and guests stay on light", async ({ page, api }) => {
  await page.addInitScript(() => localStorage.setItem("interview-prep-theme", "dark"));
  const html = page.locator("html");
  // The first visit has to ask who this is. A reload knows it from the cache.
  for (const visit of ["first visit", "reload"]) {
    await page.goto("/app");
    await expect(page.getByRole("link", { name: "Xem tất cả" })).toBeVisible();
    await expect(html, visit).toHaveClass("dark");
  }

  api.signedIn = false;
  await page.goto("/login");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chào mừng trở lại");
  await expect(html).toHaveClass("light");
  await page.getByLabel("Email").fill("ung.vien@example.com");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("mat-khau-gia");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("link", { name: "Xem tất cả" })).toBeVisible();
  await expect(html).toHaveClass("dark");
});

test("switching the language, and keeping it after a reload", async ({ page, api }) => {
  api.signedIn = false;
  await page.goto("/");
  await openMenu(page);
  await page.getByRole("button", { name: /VI.*EN|Chuyển sang English/ }).click();
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText("Ace your next interview with AI technology that works");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.reload();
  await expect(heading).toHaveText("Ace your next interview with AI technology that works");
});
