globalThis.NEXORA = globalThis.NEXORA || {};

NEXORA.Workspace = {
  bind({ getSettings, update, activeTheme }) {
    const $ = id => document.getElementById(id);
    const { UI, Storage, Catalog } = NEXORA;
    const pageSelectors = { readme: "pageProfileReadme", review: "pageProfileReview" };
    let rowsSignature;
    let readmeSignature;
    let editingProfile = null;
    let editingRepository = null;

    function palette(id, previous) {
      if (!id) return activeTheme();
      if (id === "existing") return previous;
      return Catalog.find(id, getSettings());
    }

    function render() {
      const settings = getSettings();
      const choices = settings.appearanceProfiles.map(item => [item.id, item.name]);
      const palettes = Catalog.filter(Catalog.themes(settings), { sort: "name" }).map(theme => [theme.id, theme.name]);
      const profile = settings.appearanceProfiles.find(item => item.id === editingProfile);
      if (!profile && editingProfile) {
        $("profileName").value = "";
        $("profileReadmeMode").checked = false;
      }
      editingProfile = profile?.id || null;
      UI.options($("profileEdit"), [["", "New profile"], ...choices], editingProfile || "");
      UI.options($("profilePalette"), [["", "Current global palette"], ...(profile ? [["existing", profile.theme.name]] : []), ...palettes]);
      $("btnDeleteProfile").hidden = !profile;
      for (const [page, id] of Object.entries(pageSelectors)) {
        UI.options($(id), [["", "No automatic profile"], ...choices], settings.pageProfiles[page] || "");
      }

      const entries = Object.entries(settings.repositoryThemes).sort(([a], [b]) => a.localeCompare(b));
      const current = settings.repositoryThemes[editingRepository];
      UI.options($("repositoryPalette"), [["", "Current global palette"], ...(current ? [["existing", current.name]] : []), ...palettes]);
      UI.options($("repositoryCopySource"), entries.map(([name]) => [name, name]));
      $("repositoryCopyForm").hidden = !entries.length;
      const signature = JSON.stringify(entries.map(([name, theme]) => [name, theme.name]));
      if (signature !== rowsSignature) {
        rowsSignature = signature;
        const rows = entries.map(([name, theme]) => {
          const row = document.createElement("div");
          row.className = "workspace-repository";
          const title = document.createElement("bdi");
          title.dataset.i18nSkip = "";
          title.textContent = name;
          const paletteName = document.createElement("bdi");
          paletteName.dataset.i18nSkip = "";
          paletteName.textContent = theme.name;
          const edit = document.createElement("button");
          edit.className = "gs-btn gs-btn-ghost";
          edit.textContent = "Edit";
          UI.on(edit, "click", () => {
            editingRepository = name;
            $("repositoryNameInput").value = name;
            render();
            $("repositoryPalette").value = "existing";
            $("repositoryPalette").focus();
          });
          const remove = document.createElement("button");
          remove.className = "gs-btn gs-btn-ghost";
          remove.textContent = "Use global theme";
          UI.on(remove, "click", async () => {
            update(await Storage.setRepositoryTheme(name, null));
            $("repositoryNameInput").focus();
            UI.status("Global theme restored for this repository.");
          });
          const actions = document.createElement("div");
          actions.className = "workspace-actions";
          actions.append(edit, remove);
          row.append(title, paletteName, actions);
          return row;
        });
        if (!rows.length) {
          const empty = document.createElement("p");
          empty.className = "gs-sub";
          empty.textContent = "No repository themes saved.";
          rows.push(empty);
        }
        $("repositoryThemesList").replaceChildren(...rows);
      }
      const readme = JSON.stringify(settings.readme);
      if (readme !== readmeSignature) {
        readmeSignature = readme;
        $("readmeWidth").value = settings.readme.width;
        $("readmeLineHeight").value = settings.readme.lineHeight;
        $("readmeHideSidebar").checked = settings.readme.hideSidebar;
      }
    }

    UI.on($("profileEdit"), "change", () => {
      editingProfile = $("profileEdit").value;
      const profile = getSettings().appearanceProfiles.find(item => item.id === editingProfile);
      $("profileName").value = profile?.name || "";
      $("profileReadmeMode").checked = profile?.readmeMode ?? false;
      render();
      $("profilePalette").value = profile ? "existing" : "";
    });
    UI.on($("profileForm"), "submit", async event => {
      event.preventDefault();
      const profile = getSettings().appearanceProfiles.find(item => item.id === editingProfile);
      const theme = palette($("profilePalette").value, profile?.theme);
      const next = await Storage.saveProfile($("profileName").value, theme, editingProfile, $("profileReadmeMode").checked);
      editingProfile ||= next.appearanceProfiles.at(-1).id;
      update(next);
      $("profilePalette").value = "existing";
      UI.status("Appearance profile saved.");
    });
    UI.on($("btnDeleteProfile"), "click", async () => {
      update(await Storage.deleteProfile(editingProfile));
      $("profileEdit").focus();
      UI.status("Appearance profile deleted.");
    });
    for (const [page, id] of Object.entries(pageSelectors)) {
      UI.on($(id), "change", async () => update(await Storage.setPageProfile(page, $(id).value)));
    }

    UI.on($("repositoryNameInput"), "input", () => {
      const name = NEXORA.Validator.repositoryKey($("repositoryNameInput").value.trim());
      if (name === editingRepository) return;
      editingRepository = name;
      render();
    });
    UI.on($("repositoryForm"), "submit", async event => {
      event.preventDefault();
      const name = $("repositoryNameInput").value.trim();
      const existing = getSettings().repositoryThemes[NEXORA.Validator.repositoryKey(name)];
      const theme = palette($("repositoryPalette").value, existing);
      update(await Storage.setRepositoryTheme(name, theme));
      UI.status("Theme saved for this repository.");
    });
    UI.on($("repositoryCopyForm"), "submit", async event => {
      event.preventDefault();
      const targets = $("repositoryCopyTargets").value.split(/[,\n]+/).map(name => name.trim()).filter(Boolean);
      update(await Storage.copyRepositoryTheme($("repositoryCopySource").value, targets));
      $("repositoryCopyTargets").value = "";
      UI.status("Repository themes copied.");
    });
    UI.on($("readmeForm"), "submit", async event => {
      event.preventDefault();
      const readme = { width: $("readmeWidth").valueAsNumber, lineHeight: $("readmeLineHeight").valueAsNumber, hideSidebar: $("readmeHideSidebar").checked };
      update(await Storage.set({ readme }));
      UI.status("Reading preferences saved.");
    });
    return { render };
  }
};
