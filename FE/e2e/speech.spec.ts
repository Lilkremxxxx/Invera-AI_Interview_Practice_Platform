import { fileURLToPath } from "node:url";

import { unfinished } from "./fixtures";
import { expect, test } from "./test";

// A synthetic voice that says: "Em dùng React hooks để quản lý state, sau đó deploy frontend bằng Docker lên server."
const clip = fileURLToPath(new URL("support/spoken-answer.wav", import.meta.url));
test.use({
  launchOptions: {
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${clip}`],
  },
});

test("voice session on a computer without a camera: speech becomes text in the browser, and the recording stays there", async ({ page, api }) => {
  test.slow();
  api.sessions = [unfinished("room", "voice")];
  await page.addInitScript(() => {
    const open = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (wanted) =>
      wanted?.video ? Promise.reject(new DOMException("Requested device not found", "NotFoundError")) : open(wanted);
  });
  await page.goto("/app/interview/room");
  await expect(page.getByText(/Giọng nói được chuyển thành chữ ngay trên máy này/)).toBeVisible({ timeout: 45_000 });

  const sent = page.waitForRequest((request) => request.url().endsWith("/sessions/room/answers"));
  await page.getByRole("button", { name: "Ghi âm" }).click();
  await expect(page.getByText(/^Tự dừng sau 01:4/)).toBeVisible();
  await page.getByRole("button", { name: "Dừng" }).click();

  const answer = (await sent).postDataJSON();
  expect(answer.spoken_language).toBe("vi");
  expect(answer.answer_text).toMatch(/quản lý state/i);
  expect(answer.answer_text).toMatch(/deploy frontend/i);
  await expect.poll(() => api.calls).toEqual(["POST /sessions/room/answers"]);
});
