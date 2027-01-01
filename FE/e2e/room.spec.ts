import { unfinished } from "./fixtures";
import { expect, test } from "./test";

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
    await expect(page.getByRole("main").getByRole("link", { name: /Frontend Developer/ })).toContainText("Hoàn thành");
  });
}
