// ---------- Helpers shared by the level tools ----------
function checkImageFile(file) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    return "Images must be PNG, JPG or WebP.";
  }
  if (file.size > 8 * 1024 * 1024) {
    return "That image is too big (8 MB maximum).";
  }
  return "";
}

async function uploadLevelImage(file, folder, name, width, height) {
  const blob = await cropToJpeg(file, width, height);
  const path = folder + "/" + name + ".jpg";

  const { error } = await db.storage
    .from("levels")
    .upload(path, blob, { contentType: "image/jpeg" });

  if (error) {
    throw error;
  }

  const { data } = db.storage.from("levels").getPublicUrl(path);
  return data.publicUrl;
}

function parseNames(text) {
  return text
    .split(/[\n,]+/)
    .map(function (n) { return n.trim(); })
    .filter(function (n) { return n !== ""; });
}

// The menu calls this when the Edit levels tool opens, so new levels show up
let refreshEditLevels = function () {};

// ---------- Add levels ----------
function setupAddLevel() {
  const message = document.getElementById("add-message");
  const button = document.getElementById("add-button");

  document.getElementById("add-collab").addEventListener("change", function () {
    document.getElementById("add-collab-box").hidden = !this.checked;
  });

  async function addLevel() {
    const rank = parseInt(document.getElementById("add-rank").value, 10);
    const name = document.getElementById("add-name").value.trim();
    const creator = document.getElementById("add-creator").value.trim();
    const verifier = document.getElementById("add-verifier").value.trim();
    const video = document.getElementById("add-video").value.trim();
    const isCollab = document.getElementById("add-collab").checked;
    const thumbFile = document.getElementById("add-thumb").files[0];
    const bannerFile = document.getElementById("add-banner").files[0];
    const collabNames = parseNames(document.getElementById("add-collab-names").value);

    if (!Number.isInteger(rank) || rank < 1) {
      message.textContent = "Enter a rank of 1 or higher.";
      return;
    }

    if (name === "" || creator === "") {
      message.textContent = "Name and published-by are required.";
      return;
    }

    if (isCollab && collabNames.length < 2) {
      message.textContent = "List at least two creators for a collab (one per line).";
      return;
    }

    const files = [thumbFile, bannerFile].filter(Boolean);
    for (let i = 0; i < files.length; i++) {
      const problem = checkImageFile(files[i]);
      if (problem) {
        message.textContent = problem;
        return;
      }
    }

    button.disabled = true;

    try {
      let thumbUrl = null;
      let bannerUrl = null;
      const folder = crypto.randomUUID();

      if (thumbFile) {
        message.textContent = "Uploading thumbnail...";
        thumbUrl = await uploadLevelImage(thumbFile, folder, "thumbnail", 640, 360);
      }

      if (bannerFile) {
        message.textContent = "Uploading banner...";
        bannerUrl = await uploadLevelImage(bannerFile, folder, "banner", 1200, 400);
      }

      message.textContent = "Adding...";

      const { error } = await db.rpc("add_level", {
        p_rank: rank,
        p_name: name,
        p_creator: creator,
        p_verifier: verifier,
        p_video_url: video,
        p_is_collab: isCollab,
        p_collab_creators: isCollab ? collabNames : null,
        p_thumbnail_url: thumbUrl,
        p_banner_url: bannerUrl
      });

      if (error) {
        throw error;
      }
    } catch (err) {
      console.log(err);
      message.textContent = "Could not add the level: " + err.message;
      button.disabled = false;
      return;
    }

    button.disabled = false;
    message.textContent = "Added " + name + ". Levels at or below #" + rank + " moved down one place.";

    document.getElementById("add-rank").value = rank + 1;
    document.getElementById("add-name").value = "";
    document.getElementById("add-creator").value = "";
    document.getElementById("add-collab").checked = false;
    document.getElementById("add-collab-box").hidden = true;
    document.getElementById("add-collab-names").value = "";
    document.getElementById("add-video").value = "";
    document.getElementById("add-thumb").value = "";
    document.getElementById("add-banner").value = "";
  }

  button.addEventListener("click", addLevel);
}

// ---------- Edit levels ----------
function setupEditLevel() {
  const message = document.getElementById("edit-message");
  const select = document.getElementById("edit-select");
  const form = document.getElementById("edit-form");
  const saveButton = document.getElementById("edit-save");

  let levels = [];
  let current = null;

  async function loadLevelList(selectId) {
    const { data, error } = await db
      .from("levels")
      .select("*")
      .order("rank");

    if (error) {
      console.log(error);
      message.textContent = "Could not load the levels: " + error.message;
      return;
    }

    levels = data;
    select.innerHTML = "";

    const first = document.createElement("option");
    first.value = "";
    first.textContent = "Select a level...";
    select.appendChild(first);

    levels.forEach(function (level) {
      const option = document.createElement("option");
      option.value = String(level.id);
      option.textContent = "#" + level.rank + "  " + level.name;
      select.appendChild(option);
    });

    const found = selectId && levels.some(function (l) {
      return String(l.id) === String(selectId);
    });

    if (found) {
      select.value = String(selectId);
      fillForm(select.value);
    } else {
      form.hidden = true;
      current = null;
    }
  }

  function showPreview(imgId, rowId, removeId, url) {
    const img = document.getElementById(imgId);
    const row = document.getElementById(rowId);
    document.getElementById(removeId).checked = false;

    if (url) {
      img.src = url;
      img.hidden = false;
      row.hidden = false;
    } else {
      img.removeAttribute("src");
      img.hidden = true;
      row.hidden = true;
    }
  }

  function fillForm(id) {
    current = levels.find(function (l) { return String(l.id) === String(id); });

    if (!current) {
      form.hidden = true;
      return;
    }

    document.getElementById("edit-rank").value = current.rank;
    document.getElementById("edit-name").value = current.name;
    document.getElementById("edit-creator").value = current.creator;
    document.getElementById("edit-verifier").value = current.verifier || "";
    document.getElementById("edit-video").value = current.video_url || "";
    document.getElementById("edit-collab").checked = !!current.is_collab;
    document.getElementById("edit-collab-box").hidden = !current.is_collab;
    document.getElementById("edit-collab-names").value =
      (current.collab_creators || []).join("\n");
    document.getElementById("edit-thumb").value = "";
    document.getElementById("edit-banner").value = "";

    showPreview("edit-thumb-preview", "edit-thumb-remove-row", "edit-thumb-remove", current.thumbnail_url);
    showPreview("edit-banner-preview", "edit-banner-remove-row", "edit-banner-remove", current.banner_url);

    message.textContent = "";
    form.hidden = false;
  }

  async function saveLevel() {
    if (!current) {
      return;
    }

    const rank = parseInt(document.getElementById("edit-rank").value, 10);
    const name = document.getElementById("edit-name").value.trim();
    const creator = document.getElementById("edit-creator").value.trim();
    const verifier = document.getElementById("edit-verifier").value.trim();
    const video = document.getElementById("edit-video").value.trim();
    const isCollab = document.getElementById("edit-collab").checked;
    const thumbFile = document.getElementById("edit-thumb").files[0];
    const bannerFile = document.getElementById("edit-banner").files[0];
    const collabNames = parseNames(document.getElementById("edit-collab-names").value);

    if (!Number.isInteger(rank) || rank < 1) {
      message.textContent = "Enter a rank of 1 or higher.";
      return;
    }

    if (name === "" || creator === "") {
      message.textContent = "Name and published-by are required.";
      return;
    }

    if (isCollab && collabNames.length < 2) {
      message.textContent = "List at least two creators for a collab (one per line).";
      return;
    }

    const files = [thumbFile, bannerFile].filter(Boolean);
    for (let i = 0; i < files.length; i++) {
      const problem = checkImageFile(files[i]);
      if (problem) {
        message.textContent = problem;
        return;
      }
    }

    saveButton.disabled = true;

    try {
      // Keep the current image, replace it, or remove it
      let thumbUrl = current.thumbnail_url || null;
      let bannerUrl = current.banner_url || null;
      const folder = crypto.randomUUID();

      if (thumbFile) {
        message.textContent = "Uploading thumbnail...";
        thumbUrl = await uploadLevelImage(thumbFile, folder, "thumbnail", 640, 360);
      } else if (document.getElementById("edit-thumb-remove").checked) {
        thumbUrl = null;
      }

      if (bannerFile) {
        message.textContent = "Uploading banner...";
        bannerUrl = await uploadLevelImage(bannerFile, folder, "banner", 1200, 400);
      } else if (document.getElementById("edit-banner-remove").checked) {
        bannerUrl = null;
      }

      message.textContent = "Saving...";

      const { error } = await db.rpc("update_level", {
        p_id: current.id,
        p_rank: rank,
        p_name: name,
        p_creator: creator,
        p_verifier: verifier,
        p_video_url: video,
        p_is_collab: isCollab,
        p_collab_creators: isCollab ? collabNames : null,
        p_thumbnail_url: thumbUrl,
        p_banner_url: bannerUrl
      });

      if (error) {
        throw error;
      }
    } catch (err) {
      console.log(err);
      message.textContent = "Could not save: " + err.message;
      saveButton.disabled = false;
      return;
    }

    saveButton.disabled = false;

    const savedId = current.id;
    await loadLevelList(savedId);
    message.textContent = "Saved " + name + ".";
  }

  select.addEventListener("change", function () {
    fillForm(select.value);
  });

  document.getElementById("edit-collab").addEventListener("change", function () {
    document.getElementById("edit-collab-box").hidden = !this.checked;
  });

  saveButton.addEventListener("click", saveLevel);

  refreshEditLevels = function () {
    return loadLevelList(select.value);
  };
}

// ---------- Start both tools ----------
function startLevelTools() {
  setupAddLevel();
  setupEditLevel();
}
