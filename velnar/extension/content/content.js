// entry point e content script. injaa hame chizo behem vasl mikonim
(function () {
  // age Auto Dark Mode roshan bashe, theme haghighi az rooye prefers-color-scheme
  // system entekhab mishe, na az activeThemeId e sabet
  function resolveActiveThemeId(settings) {
    if (settings.autoDarkMode) {
      const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      return prefersDark
        ? (settings.autoDarkModeDarkTheme || "dark")
        : (settings.autoDarkModeLightTheme || "light");
    }
    return settings.activeThemeId;
  }

  function resolveActiveColors(settings) {
    if (settings.customThemeApplied && settings.customTheme && !settings.autoDarkMode) {
      return settings.customTheme.colors || settings.customTheme;
    }
    const themeId = resolveActiveThemeId(settings);
    const theme = NEXORA.getThemeById(themeId) || NEXORA.getThemeById("dark");
    return theme.colors;
  }

  const applied = new Map();
  function applyStyle(id, values, render) {
    const key = JSON.stringify(values);
    const previous = applied.get(id), tag = document.getElementById(id);
    if (previous?.key === key && tag === previous.tag && tag?.textContent === previous.css) return;
    render();
    const next = document.getElementById(id);
    applied.set(id, { key, tag: next, css: next?.textContent });
  }

  function applyAll(settings, colors, focus, reading) {
    if (!settings.enabled) {
      NEXORA.Injector.removeAll();
      applied.clear();
      return;
    }
    const syntax = [settings.componentOverrides.codeBlocks, settings.componentOverrides.diffs];
    applyStyle(NEXORA.STYLE_TAG_ID, [colors, settings.layout, syntax], () => NEXORA.Injector.applyThemeVars(colors, settings.layout, syntax));
    applyStyle(NEXORA.COMPONENTS_TAG_ID, settings.componentOverrides, () => NEXORA.Injector.applyComponents(settings.componentOverrides));
    applyStyle(NEXORA.TYPOGRAPHY_TAG_ID, settings.typography, () => NEXORA.Injector.applyTypography(settings.typography));
    if (focus) applyStyle(NEXORA.REVIEW_FOCUS_TAG_ID, true, () => NEXORA.Injector.applyReviewFocus());
    else if (applied.delete(NEXORA.REVIEW_FOCUS_TAG_ID)) document.getElementById(NEXORA.REVIEW_FOCUS_TAG_ID)?.remove();
    if (reading) applyStyle(NEXORA.README_STYLE_TAG_ID, settings.readme, () => NEXORA.Injector.applyReadme(settings.readme));
    else if (applied.delete(NEXORA.README_STYLE_TAG_ID)) document.getElementById(NEXORA.README_STYLE_TAG_ID)?.remove();
    applyStyle(NEXORA.CUSTOM_CSS_TAG_ID, [settings.customCss, settings.customCssEnabled], () => NEXORA.Injector.applyCustomCss(settings.customCss, settings.customCssEnabled));
  }

  let currentSettings = null;
  let popup = null;
  let preview = null;
  let focusedReview = null;
  let readingOverride = null;
  let reading = false;
  let manualProfile = null;
  let published = "";

  function workspace() {
    const path = location.pathname;
    const repository = NEXORA.Validator.repositoryKey(path.split("/").slice(1, 3).join("/"));
    const metadata = NEXORA.Validator.repositoryKey(document.head?.querySelector(NEXORA.REPOSITORY_META_SELECTOR)?.content);
    const review = path.match(/^\/[^/]+\/[^/]+\/pull\/(\d+)\/(?:files|changes)(?:\/|$)/i);
    const confirmed = repository === metadata ? repository : null;
    const [, , , area, ...tail] = path.split("/");
    const readme = !!confirmed && (!area || area === "tree" || (area === "blob" && /^readme(?:\.[^/]+)?$/i.test(tail.at(-1))));
    const page = confirmed && area === "pull" && /^\d+$/.test(tail[0]) ? "review" : readme ? "readme" : null;
    return { path, repository: confirmed, review: confirmed && review ? `${confirmed}/${review[1]}` : null, readme, page };
  }

  function sync() {
    const { path, repository, review, readme, page } = workspace();
    if (preview && (preview.path !== path || currentSettings?.enabled === false)) preview = null;
    if (focusedReview !== review || currentSettings?.enabled === false) focusedReview = null;
    if (!readme || readingOverride?.path !== path || currentSettings?.enabled === false) readingOverride = null;
    if (manualProfile && manualProfile !== "none" && !currentSettings?.appearanceProfiles.some(profile => profile.id === manualProfile)) manualProfile = null;
    const profileId = manualProfile ?? currentSettings?.pageProfiles[page];
    const profile = currentSettings?.appearanceProfiles.find(item => item.id === profileId);
    reading = !!(currentSettings?.enabled && readme && (readingOverride?.enabled ?? profile?.readmeMode));
    if (currentSettings) {
      const palette = profile?.theme || currentSettings.repositoryThemes[repository];
      const appearance = profile ? { ...currentSettings, typography: profile.typography, layout: profile.layout,
        componentOverrides: profile.componentOverrides, readme: profile.readme } : currentSettings;
      const colors = preview?.theme.colors || palette?.colors || resolveActiveColors(currentSettings);
      applyAll(appearance, colors, !!focusedReview, reading);
    }
    const state = { path, repository, review: !!review, focus: !!focusedReview, readme, reading,
      manualProfile, profileId: profile?.id || null, previewId: preview?.id || null };
    const signature = JSON.stringify(state);
    if (popup && currentSettings && signature !== published) {
      published = signature;
      popup.postMessage(state);
    }
  }

  function toggleFocus() {
    const { review } = workspace();
    if (!review || !currentSettings?.enabled) return;
    focusedReview = focusedReview === review ? null : review;
    sync();
  }

  chrome.runtime.onConnect.addListener(port => {
    if (port.name !== "nexora:workspace" || port.sender?.id !== chrome.runtime.id ||
      port.sender.url !== chrome.runtime.getURL("popup/popup.html")) return;
    popup?.disconnect();
    popup = port;
    preview = null;
    published = "";
    port.onMessage.addListener(message => {
      if (popup !== port) return;
      if (message?.type === "preview" && message.path === location.pathname && currentSettings?.enabled) {
        try { preview = { id: message.id, path: message.path, theme: NEXORA.Validator.theme(message.theme) }; }
        catch { preview = null; }
      } else if (message?.type === "cancel") preview = null;
      else if (message?.type === "focus") { toggleFocus(); return; }
      else if (message?.type === "readme" && currentSettings?.enabled && workspace().readme) {
        readingOverride = { path: location.pathname, enabled: !reading };
      } else if (message?.type === "profile" && currentSettings?.enabled) {
        if (typeof message.id !== "string") return;
        if (message.id !== "" && message.id !== "none" && !currentSettings.appearanceProfiles.some(profile => profile.id === message.id)) return;
        manualProfile = message.id || null;
      }
      published = "";
      sync();
    });
    port.onDisconnect.addListener(() => {
      if (popup !== port) return;
      popup = preview = null;
      sync();
    });
    sync();
  });

  chrome.runtime.onMessage.addListener((message, sender) => {
    if (message?.type === "nexora:review-focus" && sender.id === chrome.runtime.id) toggleFocus();
  });

  document.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.key !== "Escape") return;
    if (preview) { preview = null; sync(); }
    else if (reading) { readingOverride = { path: location.pathname, enabled: false }; sync(); }
  });
  window.addEventListener("pagehide", () => {
    popup?.disconnect();
    popup = preview = focusedReview = readingOverride = manualProfile = null;
    sync();
  });

  async function init() {
    // vaghti user az popup ya options chizi avaz kard, bedune reload update besh
    NEXORA.Storage.onChange((newSettings) => {
      currentSettings = newSettings;
      sync();
    });

    const saved = await NEXORA.Storage.get();
    currentSettings ||= saved;
    sync();

    // vaghti safhe avaz shod (SPA navigation) dobare bezan ru safhe jadid
    NEXORA.Observer.start(sync);

    // vaghti Auto Dark Mode roshane, taghire system theme (OS) ham bayad live apply beshe
    if (window.matchMedia) {
      window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
        if (currentSettings?.autoDarkMode) sync();
      });
    }
  }

  init();
})();
