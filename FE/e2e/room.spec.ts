import { unfinished } from "./fixtures";
import { expect, inEnglish, test, vietnameseText } from "./test";

const uploads = { camera: "POST /sessions/room/answer-video", microphone: "POST /sessions/room/stt" };

for (const [mode, upload] of Object.entries(uploads)) {
  test(`interview room, ${mode}: record both answers and finish`, async ({ page, api }) => {
    test.slow();
    const session = unfinished("room", mode);
    api.sessions = [session];
    await page.goto("/app/interview/room");

    for (const [index, { text }] of session.questions.entries()) {
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(text);
      await expect(page.getByText(`Câu ${index + 1} / 2`).first()).toBeVisible();
      const record = page.getByRole("button", { name: "Ghi âm" });
      // In camera mode the face and pose models load first.
      await expect(record).toBeEnabled({ timeout: 45_000 });
      await record.click();
      await expect(page.getByText("Đang ghi câu trả lời")).toBeVisible();
      // Until the countdown has moved: a recording of a few milliseconds is empty, and the room does not send that.
      await expect(page.getByText(/^Tự dừng sau 01:5/)).toBeVisible();
      await page.getByRole("button", { name: "Dừng" }).click();
      await expect.poll(() => api.calls.filter((call) => call === upload)).toHaveLength(index + 1);
    }

    await expect(page).toHaveURL("/app/sessions");
    expect(api.calls).toEqual([upload, upload, "PUT /sessions/room/complete"]);
    await expect(page.getByRole("main").getByRole("link", { name: /Lập trình viên Frontend/ })).toContainText("Hoàn thành");
  });
}

for (const [mode, upload] of Object.entries(uploads)) {
  test(`interview room, ${mode}: ending while recording sends the answer first`, async ({ page, api }) => {
    test.slow();
    api.sessions = [unfinished("room", mode)];
    await page.goto("/app/interview/room");

    const record = page.getByRole("button", { name: "Ghi âm" });
    await expect(record).toBeEnabled({ timeout: 45_000 });
    await record.click();
    await expect(page.getByText(/^Tự dừng sau 01:5/)).toBeVisible();
    await page.getByRole("button", { name: "Kết thúc" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Kết thúc phỏng vấn" }).click();

    await expect(page).toHaveURL("/app/sessions");
    await expect.poll(() => api.calls).toEqual([upload, "PUT /sessions/room/complete"]);
  });
}

test("interview room, camera: no Vietnamese in English", async ({ page, api }) => {
  test.slow();
  api.sessions = [unfinished("room", "camera")];
  await inEnglish(page);
  await page.goto("/app/interview/room");

  const record = page.getByRole("button", { name: "Record" });
  await expect(record).toBeEnabled({ timeout: 45_000 });
  expect(await vietnameseText(page)).toEqual([]);
  await record.click();
  await expect(page.getByText("Recording your answer")).toBeVisible();
  expect(await vietnameseText(page)).toEqual([]);
  await page.getByRole("button", { name: "End", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  expect(await vietnameseText(page)).toEqual([]);
});

test("interview room, camera: models that never arrive do not keep the answer from being recorded", async ({ page, api }) => {
  test.slow();
  api.sessions = [unfinished("room", "camera")];
  await page.route(/vision_wasm|\.task$/, () => {});
  await page.goto("/app/interview/room");

  const record = page.getByRole("button", { name: "Ghi âm" });
  await expect(record).toBeEnabled({ timeout: 20_000 });
  await record.click();
  await expect(page.getByText(/^Tự dừng sau 01:5/)).toBeVisible();
  await page.getByRole("button", { name: "Dừng" }).click();
  // Without camera numbers, because nothing was measured.
  await expect.poll(() => api.calls).toEqual([uploads.microphone]);
});
