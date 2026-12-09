// Run with PLAYWRIGHT_MODULE, BROWSER_BIN and APP_URL if using a bundled browser.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.BROWSER_BIN,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const base = process.env.APP_URL || "http://127.0.0.1:4173";
    const open = async (path) => {
      await page.goto(base + "/#/" + path);
      await page.waitForSelector("article");
    };
    await open("dashboard");
    await page.waitForSelector(".layout-grid");
    assert.equal(await page.locator(".layout-card").count(),9);
    assert.equal(await page.title(), "CHZ-Components");
    assert.equal(await page.locator("html").getAttribute("lang"), "ko");
    await open("settings");
    assert.equal(await page.getByLabel("색상 테마").inputValue(), "Atlas Blue");
    await page.getByLabel("표시 언어").selectOption("en");
    await page.getByRole("heading", { name: "Workspace settings" }).waitFor();
    await page.getByLabel("Color theme").selectOption("Rose");
    await page.reload();
    assert.equal(await page.locator("html").getAttribute("lang"), "en");
    assert.equal(await page.getByLabel("Color theme").inputValue(), "Rose");
    await open("gallery");
    await page.getByRole("heading", { name: "Component library" }).waitFor();
    await page.getByTitle("Preview Toggle Switch").click();
    await page
      .getByRole("dialog")
      .getByRole("switch", { name: "Notifications" })
      .waitFor();
    await page.keyboard.press("Escape");
    await open("settings");
    await page.getByLabel("Display language").selectOption("ko");
    await open("run/customers");
    await page.getByLabel("고객명", { exact: true }).fill("윤서");
    await page.getByRole("button", { name: "조회", exact: true }).click();
    assert.equal(await page.locator("tbody tr").count(), 1);
    await page.locator("tbody tr").first().click();
    await page.getByRole("dialog").waitFor();
    assert.match(await page.getByRole("dialog").innerText(), /윤서연/);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "초기화", exact: true }).click();
    assert.equal(await page.locator("tbody tr").count(), 8);
    await open("pages");
    await page.getByRole("button", { name: "＋ 새 페이지" }).click();
    await page.getByLabel("페이지 이름").fill("QA 페이지");
    await page.getByLabel("실행 경로").fill("/qa");
    await page.getByRole("button", { name: "페이지 만들기" }).click();
    const lookup = (type) =>
      page.locator(".palette-item").filter({ hasText: new RegExp(type + "$") });
    await lookup("Column").click();
    await lookup("Heading").click();
    await page
      .locator(".inspector")
      .getByLabel("문구", { exact: true })
      .fill("QA 제목");
    await page
      .locator(".inspector")
      .getByLabel("문구", { exact: true })
      .press("Tab");
    await page.getByRole("button", { name: "저장", exact: true }).click();
    const editorUrl = page.url();
    await page.reload();
    await page.getByRole("heading", { name: "QA 제목" }).waitFor();
    await page
      .getByRole("button", { name: "미리보기", exact: true })
      .last()
      .click();
    await page
      .getByRole("dialog")
      .getByRole("heading", { name: "QA 제목" })
      .waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "발행", exact: true }).click();
    await open("run/qa");
    await page.getByRole("heading", { name: "QA 제목" }).waitFor();
    await page.goto(editorUrl);
    await lookup("Text").click();
    await page.getByTitle("실행 취소", { exact: true }).click();
    assert.equal(await page.locator(".canvas p").count(), 0);
    await page.getByTitle("다시 실행", { exact: true }).click();
    assert.equal(await page.locator(".canvas p").count(), 1);
    await page.getByRole("button", { name: "저장", exact: true }).click();
    await open("run/qa");
    assert.equal(await page.locator(".runtime p").count(), 0);
    await open("pages");
    await page.getByTitle("QA 페이지 관리", { exact: true }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "JSON 내보내기" }).click();
    const file = await (await download).path();
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "JSON 가져오기" }).click();
    await (await chooser).setFiles(file);
    await page.getByRole("heading", { name: "QA 제목" }).waitFor();
    // Drag a palette component into the existing column, then reorder it at the root.
    const column = page.locator('.editable[title="Column"]').first();
    const table = lookup("DataTable");
    await table.dragTo(column, { targetPosition: { x: 2, y: 2 } });
    assert.equal(
      await column.locator('.editable[title="DataTable"]').count(),
      1,
    );
    await column
      .locator('.editable[title="DataTable"]')
      .dragTo(page.locator(".drop-end"));
    assert.equal(
      await column.locator('.editable[title="DataTable"]').count(),
      0,
    );
    await page.getByRole("button", { name: "저장", exact: true }).click();
    // Invalid nodes produce a local error without suppressing valid siblings.
    const recovery = await page.evaluate(async () => {
      const { renderPage } = await import("/runtime.js");
      const { blank } = await import("/engine.js");
      const { node } = await import("/registry.js");
      const d = blank();
      d.children = [
        node("Text", { text: "valid sibling" }),
        { ...node("Text"), type: "Unknown" },
      ];
      const output = renderPage(d);
      return [
        output.textContent,
        output.querySelectorAll("[role=alert]").length,
      ];
    });
    assert.match(recovery[0], /valid sibling/);
    assert.equal(recovery[1], 1);

    await open("gallery");
    const count = await page.evaluate(
      async () => (await import("/registry.js")).registry.size,
    );
    assert.equal(await page.locator(".pattern-tile").count(), count);
    assert.equal(await page.locator(".tile-demo [role=alert]").count(), 0);
    await page.getByLabel("컴포넌트 검색").fill("토글");
    await page.getByTitle("Toggle Switch 미리보기").click();
    const toggle = page.getByRole("dialog").getByRole("switch");
    assert.equal(await toggle.isChecked(), true);
    await toggle.click();
    assert.equal(await toggle.isChecked(), false);
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "빌더에 추가" })
      .click();
    await page.locator('.editable.selected[title="ToggleSwitch"]').waitFor();
    await page.getByRole("button", { name: "저장", exact: true }).click();
    await page.reload();
    await page.locator('.editable[title="ToggleSwitch"]').waitFor();
    await open("settings");
    for (const name of [
      "Lavender",
      "Lime",
      "Sky Blue",
      "Mint",
      "Rose",
      "Peach",
      "Slate",
    ])
      await page.getByLabel("색상 테마").selectOption(name);
    await page.getByLabel("화면 모드").selectOption("Dark");
    assert.equal(await page.locator("html").getAttribute("data-dark"), "true");
    await open("gallery");
    assert.equal(await page.locator(".tile-demo [role=alert]").count(), 0);
    await open("settings");
    await page.emulateMedia({ colorScheme: "light" });
    await page.getByLabel("화면 모드").selectOption("System");
    assert.equal(await page.locator("html").getAttribute("data-dark"), "false");
    await page.setViewportSize({ width: 390, height: 844 });
    await open("dashboard");
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    assert.deepEqual(errors, []);
    console.log(
      "Browser workflow passed: filter, modal, reset, nested editing, save, reload, preview, publish, undo/redo, snapshots, import/export, themes, mobile.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
