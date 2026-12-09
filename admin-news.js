let refreshNews = function () {};

function setupNews() {
  const dateInput = document.getElementById("news-date");
  const titleInput = document.getElementById("news-title");
  const bodyInput = document.getElementById("news-body");
  const notifyBox = document.getElementById("news-notify");
  const notifyRow = document.getElementById("news-notify-row");
  const saveButton = document.getElementById("news-save");
  const cancelButton = document.getElementById("news-cancel");
  const heading = document.getElementById("news-form-heading");
  const list = document.getElementById("news-admin-list");
  const message = document.getElementById("news-message");

  let editingId = null;

  // Today's date in YYYY-MM-DD, in the browser's own time zone
  function today() {
    return new Date().toLocaleDateString("en-CA");
  }

  function formatDay(dateString) {
    const parts = dateString.split("-");
    return parts[2] + "." + parts[1] + "." + parts[0];
  }

  // keepDate leaves the date alone, handy when adding several entries for one day
  function resetForm(keepDate) {
    editingId = null;
    titleInput.value = "";
    bodyInput.value = "";
    notifyBox.checked = false;
    notifyRow.hidden = false;
    heading.textContent = "Post news";
    saveButton.textContent = "Post";
    cancelButton.hidden = true;

    if (!keepDate) {
      dateInput.value = today();
    }
  }

  function startEdit(post) {
    editingId = post.id;
    dateInput.value = post.posted_on;
    titleInput.value = post.title;
    bodyInput.value = post.body || "";
    notifyBox.checked = false;
    notifyRow.hidden = true;
    heading.textContent = "Edit entry";
    saveButton.textContent = "Save changes";
    cancelButton.hidden = false;
    message.textContent = "";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function load() {
    const { data, error } = await db
      .from("news")
      .select("id, title, body, posted_on, created_at")
      .order("posted_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.log(error);
      list.textContent = "Could not load the posts: " + error.message;
      return;
    }

    list.innerHTML = "";

    if (data.length === 0) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "No posts yet.";
      list.appendChild(empty);
      return;
    }

    data.forEach(function (post) {
      const row = document.createElement("div");
      row.className = "record-row";

      const label = document.createElement("span");
      label.textContent = formatDay(post.posted_on) + "  ·  " + post.title.replace(/\*\*/g, "");
      row.appendChild(label);

      const buttons = document.createElement("span");
      buttons.className = "row-buttons";

      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "record-remove";
      edit.textContent = "Edit";
      edit.addEventListener("click", function () { startEdit(post); });

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "record-remove";
      remove.textContent = "Delete";
      remove.addEventListener("click", async function () {
        if (!confirm("Delete this entry?")) {
          return;
        }

        remove.disabled = true;
        const { error: deleteError } = await db.rpc("admin_delete_news", { p_id: post.id });

        if (deleteError) {
          console.log(deleteError);
          message.textContent = "Could not delete it: " + deleteError.message;
          remove.disabled = false;
          return;
        }

        if (editingId === post.id) {
          resetForm(false);
        }

        message.textContent = "Deleted.";
        await load();
      });

      buttons.appendChild(edit);
      buttons.appendChild(remove);
      row.appendChild(buttons);
      list.appendChild(row);
    });
  }

  async function save() {
    const title = titleInput.value.trim();
    const body = bodyInput.value.trim();
    const date = dateInput.value || null;

    if (title === "") {
      message.textContent = "Write the entry first.";
      return;
    }

    saveButton.disabled = true;
    message.textContent = "Saving...";

    const wasNew = editingId === null;
    let error;

    if (wasNew) {
      ({ error } = await db.rpc("admin_add_news", {
        p_title: title,
        p_body: body,
        p_posted_on: date,
        p_notify: notifyBox.checked
      }));
    } else {
      ({ error } = await db.rpc("admin_update_news", {
        p_id: editingId,
        p_title: title,
        p_body: body,
        p_posted_on: date
      }));
    }

    saveButton.disabled = false;

    if (error) {
      console.log(error);
      message.textContent = "Could not save: " + error.message;
      return;
    }

    message.textContent = wasNew ? "Posted." : "Saved.";
    resetForm(wasNew);
    await load();
  }

  saveButton.addEventListener("click", save);
  cancelButton.addEventListener("click", function () {
    resetForm(false);
    message.textContent = "";
  });

  dateInput.value = today();
  refreshNews = load;
}
