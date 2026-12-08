function setupVictors() {
  const select = document.getElementById("edit-select");
  const box = document.getElementById("victors-names");
  const message = document.getElementById("victors-message");
  const button = document.getElementById("victors-save");

  // Same order as the level page, without the verifier (who is set in Edit profiles)
  function sortVictors(a, b) {
    const aDate = a.completed_at;
    const bDate = b.completed_at;

    if (!aDate && bDate) {
      return -1;
    }
    if (aDate && !bDate) {
      return 1;
    }

    if (!aDate && !bDate) {
      const byOrder = (a.victor_order ?? 1e9) - (b.victor_order ?? 1e9);
      return byOrder || a.created_at.localeCompare(b.created_at);
    }

    return aDate.localeCompare(bDate) || a.created_at.localeCompare(b.created_at);
  }

  async function loadVictors() {
    box.value = "";
    message.textContent = "";

    if (!select.value) {
      return;
    }

    const { data, error } = await db
      .from("records")
      .select("is_verification, completed_at, victor_order, created_at, proof_url, players(display_name)")
      .eq("level_id", select.value);

    if (error) {
      console.log(error);
      message.textContent = "Could not load the victors: " + error.message;
      return;
    }

    box.value = data
      .filter(function (r) { return r.players && !r.is_verification; })
      .sort(sortVictors)
      .map(function (r) {
        return r.proof_url
          ? r.players.display_name + " | " + r.proof_url
          : r.players.display_name;
      })
      .join("\n");
  }

  async function saveVictors() {
    if (!select.value) {
      return;
    }

    const names = box.value
      .split("\n")
      .map(function (n) { return n.trim(); })
      .filter(function (n) { return n !== ""; });

    button.disabled = true;
    message.textContent = "Saving...";

    const { data: unmatched, error } = await db.rpc("admin_set_victors", {
      p_level_id: Number(select.value),
      p_names: names
    });

    button.disabled = false;

    if (error) {
      console.log(error);
      message.textContent = "Could not save: " + error.message;
      return;
    }

    if (unmatched && unmatched.length > 0) {
      message.textContent = "Saved, but these players don't exist yet: " +
        unmatched.join(", ") + ". Add them in Add profiles, then save again.";
    } else {
      message.textContent = "Saved " + names.length + " victors.";
    }
  }

  select.addEventListener("change", loadVictors);
  button.addEventListener("click", saveVictors);
}
