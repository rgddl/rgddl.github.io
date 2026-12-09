let refreshNews = function () {};

function setupNews() {
  const titleInput = document.getElementById("news-title");
  const bodyInput = document.getElementById("news-body");
  const saveButton = document.getElementById("news-save");
  const cancelButton = document.getElementById("news-cancel");
  const heading = document.getElementById("news-form-heading");
  const list = document.getElementById("news-admin-list");
  const message = document.getElementById("news-message");

  let editingId = null;

  function resetForm() {
    editingId = null;
    titleInput.value = "";
    bodyInput.value = "";
    heading.textContent = "Post news";
    saveButton.textContent = "Post";
    cancelButton.hidden = true;
  }

  function startEdit(post) {
    editingId = post.id;
    titleInput.value = post.title;
    bodyInput.value = post.body;
    heading.textContent = "Edit post";
    saveButton.textContent = "Save changes";
    cancelButton.hidden = false;
    message.textContent = "";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function load() {
    const { data, error } = await db
      .from("news")
      .select("id, title, body, created_at")
      .order("created_at", { ascending: false })
      .limit(50);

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
      label.textContent = new Date(post.created_at).toLocaleDateString("en-GB") +
        "  ·  " + post.title;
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
        if (!confirm('Delete the post "' + post.title + '"?')) {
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
          resetForm();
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

    if (title === "" || body === "") {
      message.textContent = "A post needs a title and some text.";
      return;
    }

    saveButton.disabled = true;
    message.textContent = "Saving...";

    let error;

    if (editingId === null) {
      ({ error } = await db.rpc("admin_add_news", { p_title: title, p_body: body }));
    } else {
      ({ error } = await db.rpc("admin_update_news", {
        p_id: editingId,
        p_title: title,
        p_body: body
      }));
    }

    saveButton.disabled = false;

    if (error) {
      console.log(error);
      message.textContent = "Could not save: " + error.message;
      return;
    }

    message.textContent = editingId === null ? "Posted." : "Saved.";
    resetForm();
    await load();
  }

  saveButton.addEventListener("click", save);
  cancelButton.addEventListener("click", function () {
    resetForm();
    message.textContent = "";
  });

  refreshNews = load;
}
