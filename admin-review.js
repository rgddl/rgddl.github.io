let refreshReview = function () {};

function setupReview() {
  const list = document.getElementById("review-list");
  const message = document.getElementById("review-message");
  const count = document.getElementById("review-count");

  function formatDay(isoString) {
    const d = new Date(isoString);
    return d.toLocaleDateString("en-GB") + " " +
      d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  }

  async function review(item, approve, buttons, comment) {
    buttons.forEach(function (b) { b.disabled = true; });

    const { error } = await db.rpc("admin_review_record", {
      p_id: item.record_id,
      p_approve: approve,
      p_comment: comment
    });

    if (error) {
      console.log(error);
      message.textContent = "Could not save: " + error.message;
      buttons.forEach(function (b) { b.disabled = false; });
      return;
    }

    message.textContent = (approve ? "Approved " : "Rejected ") +
      item.player_name + "'s record on " + item.level_name + ".";
    await load();
  }

  async function load() {
    const { data, error } = await db.rpc("admin_list_pending");

    if (error) {
      console.log(error);
      list.textContent = "Could not load the submissions: " + error.message;
      return;
    }

    count.textContent = data.length > 0 ? "(" + data.length + ")" : "";
    list.innerHTML = "";

    if (data.length === 0) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "No submissions waiting.";
      list.appendChild(empty);
      return;
    }

    data.forEach(function (item) {
      const card = document.createElement("div");
      card.className = "review-item";

      const title = document.createElement("h3");
      title.textContent = item.player_name + " beat #" + item.level_rank + " " + item.level_name;
      card.appendChild(title);

      const when = document.createElement("p");
      when.textContent = "Submitted " + formatDay(item.submitted_at);
      card.appendChild(when);

      if (item.note) {
        const note = document.createElement("p");
        note.textContent = "Note: " + item.note;
        card.appendChild(note);
      }

      if (item.proof_url && /^https:\/\//.test(item.proof_url)) {
        const shotLink = document.createElement("a");
        shotLink.href = item.proof_url;
        shotLink.target = "_blank";
        shotLink.rel = "noopener noreferrer";

        const shot = document.createElement("img");
        shot.className = "review-shot";
        shot.src = item.proof_url;
        shot.alt = "Screenshot submitted by " + item.player_name;
        shot.loading = "lazy";

        shotLink.appendChild(shot);
        card.appendChild(shotLink);
      }

      const comment = document.createElement("textarea");
      comment.className = "review-comment";
      comment.rows = 2;
      comment.maxLength = 300;
      comment.placeholder = "Comment for the player (optional)";
      card.appendChild(comment);

      const buttonRow = document.createElement("div");
      buttonRow.className = "auth-buttons";

      const reject = document.createElement("button");
      reject.type = "button";
      reject.className = "button";
      reject.textContent = "Reject";

      const approve = document.createElement("button");
      approve.type = "button";
      approve.className = "button primary";
      approve.textContent = "Approve";

      const both = [reject, approve];
      reject.addEventListener("click", function () { review(item, false, both, comment.value); });
      approve.addEventListener("click", function () { review(item, true, both, comment.value); });

      buttonRow.appendChild(reject);
      buttonRow.appendChild(approve);
      card.appendChild(buttonRow);

      list.appendChild(card);
    });
  }

  refreshReview = load;
  load();
}
