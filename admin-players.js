// Crop an image, upload it, and return its public link
async function uploadPlayerImage(file, bucket, playerId, width, height) {
  const blob = await cropToJpeg(file, width, height);
  const path = "players/" + playerId + "/" + Date.now() + ".jpg";

  const { error } = await db.storage
    .from(bucket)
    .upload(path, blob, { contentType: "image/jpeg" });

  if (error) {
    throw error;
  }

  const { data } = db.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

function showImagePreview(imgId, rowId, removeId, url) {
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

function formatRecordDate(dateString) {
  const parts = dateString.split("-");
  return parts[2] + "." + parts[1] + "." + parts[0];
}

// The menu calls this when the Edit profiles tool opens
let refreshEditProfiles = function () {};

// ---------- Add profiles ----------
function setupAddProfile() {
  const message = document.getElementById("pa-message");
  const button = document.getElementById("pa-button");

  async function addProfile() {
    const name = document.getElementById("pa-name").value.trim();
    const bio = document.getElementById("pa-bio").value.trim();
    const avatarFile = document.getElementById("pa-avatar").files[0];
    const bannerFile = document.getElementById("pa-banner").files[0];

    if (name.length < 2 || name.length > 24) {
      message.textContent = "Username must be 2 to 24 characters.";
      return;
    }

    const files = [avatarFile, bannerFile].filter(Boolean);
    for (let i = 0; i < files.length; i++) {
      const problem = checkImageFile(files[i]);
      if (problem) {
        message.textContent = problem;
        return;
      }
    }

    button.disabled = true;
    message.textContent = "Creating profile...";

    const { data: newId, error } = await db.rpc("admin_add_player", {
      p_display_name: name,
      p_bio: bio
    });

    if (error) {
      console.log(error);
      message.textContent = "Could not add the profile: " + error.message;
      button.disabled = false;
      return;
    }

    // The player exists now; images are a second step so a failed upload
    // can be retried in Edit profiles without losing the profile
    if (avatarFile || bannerFile) {
      try {
        let avatarUrl = null;
        let bannerUrl = null;

        if (avatarFile) {
          message.textContent = "Uploading picture...";
          avatarUrl = await uploadPlayerImage(avatarFile, "avatars", newId, 256, 256);
        }

        if (bannerFile) {
          message.textContent = "Uploading banner...";
          bannerUrl = await uploadPlayerImage(bannerFile, "banners", newId, 1200, 400);
        }

        const { error: updateError } = await db.rpc("admin_update_player", {
          p_id: newId,
          p_display_name: name,
          p_bio: bio,
          p_avatar_url: avatarUrl,
          p_banner_url: bannerUrl
        });

        if (updateError) {
          throw updateError;
        }
      } catch (err) {
        console.log(err);
        message.textContent = "Profile created, but the images failed: " + err.message +
          ". Add them in Edit profiles.";
        button.disabled = false;
        return;
      }
    }

    button.disabled = false;
    message.textContent = "Added " + name + ". Use Edit profiles to add their completions.";

    document.getElementById("pa-name").value = "";
    document.getElementById("pa-bio").value = "";
    document.getElementById("pa-avatar").value = "";
    document.getElementById("pa-banner").value = "";
  }

  button.addEventListener("click", addProfile);
}

// ---------- Edit profiles ----------
function setupEditProfile() {
  const message = document.getElementById("pe-message");
  const select = document.getElementById("pe-select");
  const form = document.getElementById("pe-form");
  const saveButton = document.getElementById("pe-save");
  const addButton = document.getElementById("pe-add-records");
  const recordBox = document.getElementById("pe-records");

  let players = [];
  let levels = [];
  let current = null;

  async function loadLevels() {
    const { data, error } = await db
      .from("levels")
      .select("id, rank, name")
      .order("rank");

    if (error) {
      console.log(error);
      message.textContent = "Could not load the levels: " + error.message;
      return;
    }

    levels = data;
  }

  async function loadPlayerList(selectId) {
    const { data, error } = await db
      .from("players")
      .select("id, user_id, display_name, bio, avatar_url, banner_url")
      .order("display_name");

    if (error) {
      console.log(error);
      message.textContent = "Could not load the players: " + error.message;
      return;
    }

    players = data;
    select.innerHTML = "";

    const first = document.createElement("option");
    first.value = "";
    first.textContent = "Select a player...";
    select.appendChild(first);

    players.forEach(function (player) {
      const option = document.createElement("option");
      option.value = String(player.id);
      option.textContent = player.display_name + (player.user_id ? "  (has an account)" : "");
      select.appendChild(option);
    });

    const found = selectId && players.some(function (p) {
      return String(p.id) === String(selectId);
    });

    if (found) {
      select.value = String(selectId);
      await fillForm(select.value);
    } else {
      form.hidden = true;
      current = null;
    }
  }

  async function loadRecords() {
    recordBox.innerHTML = "";

    if (!current) {
      return;
    }

    const { data, error } = await db
      .from("records")
      .select("id, is_verification, completed_at, levels(rank, name)")
      .eq("player_id", current.id);

    if (error) {
      console.log(error);
      recordBox.textContent = "Could not load the records: " + error.message;
      return;
    }

    const rows = data
      .filter(function (r) { return r.levels; })
      .sort(function (a, b) { return a.levels.rank - b.levels.rank; });

    if (rows.length === 0) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "No records yet.";
      recordBox.appendChild(empty);
      return;
    }

    rows.forEach(function (r) {
      const row = document.createElement("div");
      row.className = "record-row";

      let text = "#" + r.levels.rank + "  " + r.levels.name;
      if (r.is_verification) {
        text += "  ·  verification";
      }
      text += "  ·  " + (r.completed_at ? formatRecordDate(r.completed_at) : "no date");

      const label = document.createElement("span");
      label.textContent = text;

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "record-remove";
      remove.textContent = "Remove";
      remove.addEventListener("click", async function () {
        if (!confirm("Remove " + r.levels.name + " from " + current.display_name + "?")) {
          return;
        }

        remove.disabled = true;
        const { error: deleteError } = await db.rpc("admin_delete_record", { p_id: r.id });

        if (deleteError) {
          console.log(deleteError);
          message.textContent = "Could not remove it: " + deleteError.message;
          remove.disabled = false;
          return;
        }

        message.textContent = "Removed " + r.levels.name + ".";
        await loadRecords();
      });

      row.appendChild(label);
      row.appendChild(remove);
      recordBox.appendChild(row);
    });
  }

  async function fillForm(id) {
    current = players.find(function (p) { return String(p.id) === String(id); });

    if (!current) {
      form.hidden = true;
      return;
    }

    document.getElementById("pe-name").value = current.display_name;
    document.getElementById("pe-bio").value = current.bio || "";
    document.getElementById("pe-avatar").value = "";
    document.getElementById("pe-banner").value = "";
    document.getElementById("pe-ranks").value = "";

    showImagePreview("pe-avatar-preview", "pe-avatar-remove-row", "pe-avatar-remove", current.avatar_url);
    showImagePreview("pe-banner-preview", "pe-banner-remove-row", "pe-banner-remove", current.banner_url);

    message.textContent = "";
    form.hidden = false;
    await loadRecords();
  }

  async function saveProfile() {
    if (!current) {
      return;
    }

    const name = document.getElementById("pe-name").value.trim();
    const bio = document.getElementById("pe-bio").value.trim();
    const avatarFile = document.getElementById("pe-avatar").files[0];
    const bannerFile = document.getElementById("pe-banner").files[0];

    if (name.length < 2 || name.length > 24) {
      message.textContent = "Username must be 2 to 24 characters.";
      return;
    }

    const files = [avatarFile, bannerFile].filter(Boolean);
    for (let i = 0; i < files.length; i++) {
      const problem = checkImageFile(files[i]);
      if (problem) {
        message.textContent = problem;
        return;
      }
    }

    saveButton.disabled = true;

    try {
      let avatarUrl = current.avatar_url || null;
      let bannerUrl = current.banner_url || null;

      if (avatarFile) {
        message.textContent = "Uploading picture...";
        avatarUrl = await uploadPlayerImage(avatarFile, "avatars", current.id, 256, 256);
      } else if (document.getElementById("pe-avatar-remove").checked) {
        avatarUrl = null;
      }

      if (bannerFile) {
        message.textContent = "Uploading banner...";
        bannerUrl = await uploadPlayerImage(bannerFile, "banners", current.id, 1200, 400);
      } else if (document.getElementById("pe-banner-remove").checked) {
        bannerUrl = null;
      }

      message.textContent = "Saving...";

      const { error } = await db.rpc("admin_update_player", {
        p_id: current.id,
        p_display_name: name,
        p_bio: bio,
        p_avatar_url: avatarUrl,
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
    await loadPlayerList(savedId);
    message.textContent = "Saved " + name + ".";
  }

  async function addRecords() {
    if (!current) {
      return;
    }

    const text = document.getElementById("pe-ranks").value;
    const isVerification = document.getElementById("pe-verification").checked;
    const date = document.getElementById("pe-date").value || null;

    const ranks = text
      .split(/[\s,]+/)
      .filter(function (t) { return t !== ""; })
      .map(function (t) { return Number(t); });

    if (ranks.length === 0) {
      message.textContent = "Type at least one level rank, like 1, 2, 5.";
      return;
    }

    if (ranks.some(function (n) { return !Number.isInteger(n) || n < 1; })) {
      message.textContent = "Ranks must be whole numbers, separated by commas.";
      return;
    }

    const unique = Array.from(new Set(ranks));
    const missing = [];

    addButton.disabled = true;
    message.textContent = "Adding...";

    let added = 0;

    for (let i = 0; i < unique.length; i++) {
      const level = levels.find(function (l) { return l.rank === unique[i]; });

      if (!level) {
        missing.push(unique[i]);
        continue;
      }

      const { error } = await db.rpc("admin_add_record", {
        p_player_id: current.id,
        p_level_id: level.id,
        p_is_verification: isVerification,
        p_completed_at: date
      });

      if (error) {
        console.log(error);
        message.textContent = "Stopped at #" + unique[i] + ": " + error.message +
          " (" + added + " added before that)";
        addButton.disabled = false;
        await loadRecords();
        return;
      }

      added++;
    }

    addButton.disabled = false;

    let result = "Added " + added + " record" + (added === 1 ? "" : "s") + ".";
    if (missing.length > 0) {
      result += " No level exists at rank: " + missing.join(", ") + ".";
    }

    message.textContent = result;
    document.getElementById("pe-ranks").value = "";
    await loadRecords();
  }

  select.addEventListener("change", function () {
    fillForm(select.value);
  });

  saveButton.addEventListener("click", saveProfile);
  addButton.addEventListener("click", addRecords);

  refreshEditProfiles = async function () {
    await loadLevels();
    await loadPlayerList(select.value);
  };
}

// ---------- Start both tools ----------
function startPlayerTools() {
  setupAddProfile();
  setupEditProfile();
}
