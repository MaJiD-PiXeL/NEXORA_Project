const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const extension = path.join(root, "extension");
const github = "https://github.com/example/project";
const fixture = `<!doctype html><html><head><meta name="octolytics-dimension-repository_nwo" content="example/project"></head>
<body><main class="Layout"><section class="Layout-main">
<article id="readme" class="markdown-body"><h1>Project README</h1><p>Documentation for the sample project.</p></article>
<div class="blob-wrapper"><span class="blob-num">1</span><pre><span class="pl-k">const</span> label = <span class="pl-s">'sample'</span>; <span class="pl-c">// note</span></pre></div>
<div id="files"><table class="diff-table"><tbody><tr><td class="diff-line-number">1</td><td class="diff-text-cell"><span class="pl-k">const</span></td></tr></tbody></table></div>
</section><aside class="Layout-sidebar">About the project</aside></main></body></html>`;

(async () => {
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "nexora-workspace-"));
  const context = await chromium.launchPersistentContext(profileDir, {
    executablePath: process.env.NEXORA_BROWSER || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    headless: true,
    viewport: { width: 1280, height: 800 },
    ignoreDefaultArgs: ["--disable-extensions"],
    args: ["--enable-unsafe-extension-debugging", `--load-extension=${extension}`]
  });
  const errors = [];
  context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
  try {
    let worker = context.serviceWorkers().find(candidate => candidate.url().startsWith("chrome-extension:"));
    if (!worker) {
      const session = await context.browser().newBrowserCDPSession();
      await session.send("Extensions.loadUnpacked", { path: extension });
      await session.detach();
      worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker", { timeout: 10000 });
    }
    const base = `chrome-extension://${worker.url().split("/")[2]}`;
    await context.route("https://github.com/**", route => route.fulfill({ contentType: "text/html", body: fixture }));
    const tab = await context.newPage();
    await tab.goto(github);
    await tab.locator("#nexora-theme-vars").waitFor({ state: "attached" });
    const options = await context.newPage();
    await options.goto(`${base}/options/options.html`);
    const settings = () => options.evaluate(() => NEXORA.Storage.get());
    const color = (selector, value) => tab.waitForFunction(([selector, value]) => getComputedStyle(document.querySelector(selector)).color === value, [selector, value]);
    async function screenshot(name) {
      const directory = process.env.NEXORA_STORE_SCREENSHOTS;
      if (!directory) return;
      fs.mkdirSync(directory, { recursive: true });
      await options.evaluate(() => document.fonts.ready);
      await options.screenshot({ path: path.join(directory, `${name}-1280x800.png`), omitBackground: false });
    }

    await options.locator(".gs-theme-choice").first().waitFor();
    await screenshot("themes");
    await options.locator('[data-tab="workspace"]').click();
    await options.locator("#readmeWidth").fill("65");
    await options.locator("#readmeLineHeight").fill("1.85");
    await options.locator("#readmeHideSidebar").check();
    await options.getByRole("button", { name: "Save reading preferences" }).click();
    await options.getByText("Reading preferences saved.").waitFor();
    await options.locator("#profileName").fill("Reading workspace");
    await options.locator("#profilePalette").selectOption("paper-and-ink");
    await options.locator("#profileReadmeMode").check();
    await options.locator("#btnSaveProfile").click();
    await options.getByText("Appearance profile saved.").waitFor();
    const profileId = (await settings()).appearanceProfiles[0].id;

    await options.locator("#repositoryNameInput").fill("example/project");
    await options.locator("#repositoryPalette").selectOption("dark");
    await options.getByRole("button", { name: "Save repository theme" }).click();
    await options.locator("#repositoryCopyTargets").fill("example/second, example/third");
    await options.getByRole("button", { name: "Copy theme" }).click();
    await options.locator("#repositoryThemesList").getByText("example/third").waitFor();
    await options.locator("#repositoryThemesList").getByText("example/third").locator("..").getByRole("button", { name: "Use global theme" }).click();
    assert.equal((await settings()).repositoryThemes["example/third"], undefined);
    await options.locator("#pageProfileReadme").selectOption(profileId);
    await tab.waitForFunction(() => {
      const style = getComputedStyle(document.querySelector("#readme"));
      return style.maxInlineSize !== "none" && Math.abs(parseFloat(style.lineHeight) / parseFloat(style.fontSize) - 1.85) < 0.001;
    });
    assert.equal(await tab.locator(".Layout-sidebar").evaluate(el => getComputedStyle(el).display), "none");
    assert.match(await tab.locator("#nexora-readme").textContent(), /65ch/);
    await options.evaluate(() => {
      NEXORA.UI.status("");
      document.activeElement.blur();
      document.getElementById("tab-workspace").scrollIntoView({ block: "start" });
    });
    await screenshot("workspace");

    const githubTabId = await worker.evaluate(async url => (await chrome.tabs.query({ url }))[0].id, github);
    const popup = await context.newPage();
    await popup.addInitScript(id => { chrome.tabs.query = async () => [{ id, url: "https://github.com/example/project" }]; }, githubTabId);
    await popup.goto(`${base}/popup/popup.html`);
    await popup.waitForFunction(() => document.getElementById("activeAutomaticProfile").textContent === "Reading workspace");
    await popup.locator("#btnReadmeReading").click();
    await tab.locator("#nexora-readme").waitFor({ state: "detached" });
    await popup.locator("#tabProfile").selectOption("none");
    await popup.waitForFunction(() => document.getElementById("popupThemeName").textContent === "Dark");
    await popup.locator("#tabProfile").selectOption(profileId);
    await popup.waitForFunction(() => document.getElementById("popupThemeName").textContent === "Paper & Ink");
    await popup.locator("#tabProfile").selectOption("");
    await popup.close();

    await options.locator('[data-tab="builder"]').click();
    const keyword = options.getByRole("textbox", { name: "Keywords color value" });
    await keyword.fill("#e171ff");
    await keyword.press("Tab");
    await options.waitForFunction(async () => (await NEXORA.Storage.get()).builderDraft.colors.syntaxKeyword === "#e171ff");
    await options.locator('[data-builder-surface="review"]').click();
    assert.equal(await options.locator("#builderSyntaxPreview .added b").evaluate(el => getComputedStyle(el).color), "rgb(225, 113, 255)");
    await keyword.fill("");
    await keyword.press("Tab");
    await options.waitForFunction(async () => !(await NEXORA.Storage.get()).builderDraft.colors.syntaxKeyword);

    const file = {
      name: "theme.json", mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ name: "Imported palette", colors: {
        syntaxKeyword: "#e171ff", syntaxString: "#aabbcc", syntaxComment: "#bbccdd", syntaxLineNumber: "#ccddee"
      } }))
    };
    await options.locator('[data-tab="importexport"]').click();
    const upload = () => options.locator("#importThemeFile").setInputFiles(file);
    const before = await settings();
    await upload();
    await options.locator("#importDialog").waitFor();
    assert.deepEqual(await settings(), before);
    assert.equal(await options.locator("#importCodePreview .line b").first().evaluate(el => getComputedStyle(el).color), "rgb(225, 113, 255)");
    await screenshot("import-preview");
    await options.locator("#btnCancelImport").click();
    assert.deepEqual(await settings(), before);
    await upload();
    await options.locator("#btnSaveImport").click();
    await options.getByText("Imported theme saved to library.").waitFor();
    const saved = await settings();
    assert.equal(saved.customThemeApplied, false);
    assert.deepEqual(saved.builderDraft, before.builderDraft);
    await upload();
    await options.locator("#btnApplyImport").click();
    await options.getByText("Theme imported and applied.").waitFor();
    await tab.goto(`${github}/pull/3/files`);
    await options.evaluate(() => NEXORA.Storage.setRepositoryTheme("example/project", null));
    await color(".blob-wrapper .pl-k", "rgb(225, 113, 255)");
    await color(".diff-text-cell .pl-k", "rgb(225, 113, 255)");
    await color(".blob-wrapper .pl-c", "rgb(187, 204, 221)");
    await color(".blob-num", "rgb(204, 221, 238)");
    await options.evaluate(() => NEXORA.Storage.set({ componentOverrides: { diffs: false } }));
    await tab.waitForFunction(() => getComputedStyle(document.querySelector(".diff-text-cell .pl-k")).color !== "rgb(225, 113, 255)");
    await color(".blob-wrapper .pl-k", "rgb(225, 113, 255)");
    await options.evaluate(id => NEXORA.Storage.setPageProfile("review", id), profileId);
    await tab.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue("--gs-bg").trim() === "#fcf8ee");
    assert.equal(await tab.locator("#nexora-readme").count(), 0);

    await options.evaluate(() => NEXORA.Storage.set({ language: "fa" }));
    await options.setViewportSize({ width: 390, height: 844 });
    await options.locator('[data-tab="workspace"]').click();
    await options.getByRole("heading", { name: "پروفایل‌های ظاهر" }).waitFor();
    assert.equal(await options.locator("html").getAttribute("dir"), "rtl");
    assert.equal(await options.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(errors, []);
    console.log("Workspace browser smoke passed.");
  } finally {
    await context.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
