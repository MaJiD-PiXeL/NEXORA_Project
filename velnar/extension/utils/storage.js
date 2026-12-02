globalThis.NEXORA = globalThis.NEXORA || {};

// Mutations are serialized by the one service worker shared by all extension pages.
NEXORA.Storage = {
  isWriter: false,
  _writeQueue: Promise.resolve(),
  // Read-only compatibility with installations made before the NEXORA rename; legacy data is never deleted.
  _legacyKeys: ["velnar_settings_v1", "mavaj_settings_v1", "gitskin_settings_v1"],
  _read(keys) {
    return new Promise((resolve, reject) => chrome.storage.local.get(keys, result => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message)); else resolve(result);
    }));
  },
  async get() {
    const result = await this._read([NEXORA.STORAGE_KEY, ...this._legacyKeys]);
    const saved = result[NEXORA.STORAGE_KEY] ?? this._legacyKeys.map(key => result[key]).find(Boolean) ?? {};
    return NEXORA.Validator.settings(NEXORA.Validator.isRecord(saved) ? saved : {}, { strict: false });
  },
  _merge(current, partial) {
    const next = { ...current, ...partial };
    for (const key of NEXORA.PROFILE_FIELDS) {
      if (NEXORA.Validator.isRecord(partial[key])) next[key] = { ...current[key], ...partial[key] };
    }
    return next;
  },
  _commit(action, payload) {
    const run = async () => {
      let next;
      let current;
      if (action === "reset") next = structuredClone(NEXORA.DEFAULT_SETTINGS);
      else if (action === "restore") {
        if (!NEXORA.Validator.isRecord(payload) || !Object.keys(NEXORA.DEFAULT_SETTINGS).some(key => Object.hasOwn(payload, key))) throw new Error("This file is not a settings backup.");
        next = NEXORA.Validator.settings(payload);
      }
      else {
        current = await this.get();
        if (action === "patch") {
          if (!NEXORA.Validator.isRecord(payload)) throw new Error("Settings must be an object.");
          next = NEXORA.Validator.settings(this._merge(current, payload));
        } else if (action === "select") {
          const personal = current.personalThemes.find(theme => theme.id === payload);
          const theme = personal || NEXORA.getThemeById(payload);
          if (!theme) throw new Error("Unknown theme.");
          next = personal ? { ...current, customTheme: NEXORA.Validator.theme(personal), customThemeApplied: true, autoDarkMode: false }
            : { ...current, activeThemeId: theme.id, customThemeApplied: false, autoDarkMode: false };
        } else if (action === "repositoryTheme" || action === "copyRepositoryTheme") {
          const copying = action === "copyRepositoryTheme";
          const targets = copying ? payload?.targets : [payload?.repository];
          if (!Array.isArray(targets) || !targets.length || targets.length > NEXORA.REPOSITORY_THEME_LIMIT) throw new Error("Enter between 1 and 100 repository names.");
          const keys = targets.map(key => NEXORA.Validator.repositoryKey(key));
          if (keys.includes(null)) throw new Error("Invalid repository name.");
          const source = NEXORA.Validator.repositoryKey(payload?.source);
          const theme = copying ? current.repositoryThemes[source] : payload.theme;
          if (copying && !theme) throw new Error("Repository theme no longer exists.");
          const repositoryThemes = { ...current.repositoryThemes };
          if (theme === null) delete repositoryThemes[keys[0]];
          else {
            const palette = NEXORA.Validator.theme(theme);
            for (const key of keys) repositoryThemes[key] = palette;
            if (Object.keys(repositoryThemes).length > NEXORA.REPOSITORY_THEME_LIMIT) throw new Error("Save up to 100 repository themes.");
          }
          next = { ...current, repositoryThemes };
        } else if (action === "saveProfile") {
          const appearanceProfiles = [...current.appearanceProfiles];
          const index = appearanceProfiles.findIndex(profile => profile.id === payload?.id);
          if (payload?.id && index < 0) throw new Error("Unknown appearance profile.");
          if (index < 0 && appearanceProfiles.length >= NEXORA.PROFILE_LIMIT) throw new Error("Save up to 20 appearance profiles.");
          const id = payload?.id || `profile-${crypto.randomUUID()}`;
          const profile = { id, ...NEXORA.Validator.profile({ ...current, name: payload?.name, theme: payload?.theme, readmeMode: payload?.readmeMode }) };
          appearanceProfiles.splice(index < 0 ? appearanceProfiles.length : index, index < 0 ? 0 : 1, profile);
          next = { ...current, appearanceProfiles };
        } else if (action === "deleteProfile") {
          if (!current.appearanceProfiles.some(profile => profile.id === payload)) throw new Error("Unknown appearance profile.");
          next = { ...current, appearanceProfiles: current.appearanceProfiles.filter(profile => profile.id !== payload),
            pageProfiles: Object.fromEntries(Object.entries(current.pageProfiles).filter(([, id]) => id !== payload)) };
        } else if (action === "pageProfile") {
          const { page, id } = payload || {};
          if (!Object.hasOwn(NEXORA.PROFILE_PAGES, page) || (id && !current.appearanceProfiles.some(profile => profile.id === id))) throw new Error("Unknown page type or appearance profile.");
          const pageProfiles = { ...current.pageProfiles };
          if (id) pageProfiles[page] = id; else delete pageProfiles[page];
          next = { ...current, pageProfiles };
        } else if (action === "savePersonal" || action === "importPersonal") {
          if (!NEXORA.Validator.isRecord(payload)) throw new Error("Invalid personal theme.");
          const theme = NEXORA.Validator.theme(payload.theme);
          const index = current.personalThemes.findIndex(theme => theme.id === payload.id);
          if (payload.id && index < 0) throw new Error("Personal theme no longer exists. Save a copy instead.");
          if (index < 0 && current.personalThemes.length >= NEXORA.PERSONAL_THEME_LIMIT) throw new Error("Save up to 50 personal themes.");
          const id = payload.id || `personal-${crypto.randomUUID()}`;
          const personalThemes = [...current.personalThemes];
          if (index < 0) personalThemes.push({ id, ...theme }); else personalThemes[index] = { id, ...theme };
          next = { ...current, personalThemes };
          if (action === "savePersonal") next.builderDraft = { ...theme, editingId: id };
        } else if (action === "deletePersonal") {
          if (!current.personalThemes.some(theme => theme.id === payload)) throw new Error("Unknown personal theme.");
          next = { ...current, personalThemes: current.personalThemes.filter(theme => theme.id !== payload), favoriteThemeIds: current.favoriteThemeIds.filter(id => id !== payload),
            builderDraft: current.builderDraft?.editingId === payload ? { ...current.builderDraft, editingId: null } : current.builderDraft };
        } else if (action === "history") {
          const index = payload?.index;
          if (!Number.isInteger(index) || index < 0 || index >= current.appearanceHistory.length || (payload.at !== undefined && payload.at !== current.appearanceHistory[index].at)) throw new Error("History entry no longer exists.");
          next = { ...current, ...current.appearanceHistory[index].appearance, appearanceHistory: current.appearanceHistory.slice(0, index) };
        } else if (action === "toggle") {
          if (typeof current[payload] !== "boolean") throw new Error("Unknown toggle.");
          next = NEXORA.Validator.settings({ ...current, [payload]: !current[payload] });
        } else if (action === "component") {
          if (!Object.hasOwn(current.componentOverrides, payload)) throw new Error("Unknown component.");
          next = this._merge(current, { componentOverrides: { [payload]: !current.componentOverrides[payload] } });
        } else if (action === "favorite") {
          if (!NEXORA.getThemeById(payload) && !current.personalThemes.some(theme => theme.id === payload)) throw new Error("Unknown theme.");
          const favorites = new Set(current.favoriteThemeIds);
          if (favorites.has(payload)) favorites.delete(payload); else favorites.add(payload);
          next = { ...current, favoriteThemeIds: [...favorites] };
        } else if (action === "random") {
          const pool = NEXORA.PRESET_THEMES.filter(theme => theme.id !== current.activeThemeId);
          const theme = pool[Math.floor(Math.random() * pool.length)];
          next = { ...current, activeThemeId: theme.id, customThemeApplied: false, autoDarkMode: false };
        } else throw new Error("Unknown settings action.");
      }
      if (current && action !== "history") {
        const appearance = value => Object.fromEntries(NEXORA.APPEARANCE_KEYS.map(key => [key, structuredClone(value[key])]));
        const before = appearance(current);
        if (JSON.stringify(before) !== JSON.stringify(appearance(next))) next.appearanceHistory = [...current.appearanceHistory, { at: Math.max(Date.now(), (current.appearanceHistory.at(-1)?.at || 0) + 1), appearance: before }].slice(-NEXORA.HISTORY_LIMIT);
      }
      await new Promise((resolve, reject) => chrome.storage.local.set({ [NEXORA.STORAGE_KEY]: next }, () => {
        const error = chrome.runtime.lastError;
        if (error) reject(new Error(error.message)); else resolve();
      }));
      return next;
    };
    const result = this._writeQueue.then(run);
    this._writeQueue = result.catch(() => {});
    return result;
  },
  _request(action, payload) {
    if (this.isWriter) return this._commit(action, payload);
    return new Promise((resolve, reject) => chrome.runtime.sendMessage({ type: "nexora:settings", action, payload }, response => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else if (!response?.ok) reject(new Error(response?.error || "Unable to save settings."));
      else resolve(response.settings);
    }));
  },
  set(partial) { return this._request("patch", partial); },
  selectTheme(id) { return this._request("select", id); },
  setRepositoryTheme(repository, theme) { return this._request("repositoryTheme", { repository, theme }); },
  copyRepositoryTheme(source, targets) { return this._request("copyRepositoryTheme", { source, targets }); },
  saveProfile(name, theme, id = null, readmeMode = false) { return this._request("saveProfile", { name, theme, id, readmeMode }); },
  deleteProfile(id) { return this._request("deleteProfile", id); },
  setPageProfile(page, id) { return this._request("pageProfile", { page, id }); },
  restore(settings) { return this._request("restore", settings); },
  reset() { return this._request("reset"); },
  toggle(key) { return this._request("toggle", key); },
  toggleComponent(id) { return this._request("component", id); },
  toggleFavorite(id) { return this._request("favorite", id); },
  randomTheme() { return this._request("random"); },
  savePersonal(theme, id = null) { return this._request("savePersonal", { theme, id }); },
  importPersonal(theme) { return this._request("importPersonal", { theme }); },
  deletePersonal(id) { return this._request("deletePersonal", id); },
  restoreHistory(index, at) { return this._request("history", { index, at }); },
  onChange(callback) {
    const listener = (changes, area) => {
      if (area !== "local" || !changes[NEXORA.STORAGE_KEY]) return;
      callback(NEXORA.Validator.settings(changes[NEXORA.STORAGE_KEY].newValue || {}, { strict: false }));
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }
};
