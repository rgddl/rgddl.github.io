let refreshReview = function () {};

function reviewEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function reviewYoutubeId(url) {
  if (!url) {
    return null;
  }

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    let id = null;

    if (host === "youtu.be") {
      id = parsed.pathname.slice(1);
    } else if (host === "youtube.com" || host === "m.youtube.com") {
      if (parsed.pathname === "/watch") {
        id = parsed.searchParams.get("v");
      } else if (/^\/(embed|shorts|live)\//.test(parsed.pathname)) {
        id = parsed.pathname.split("/")[2];
      }
    }

    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch (err) {
    return null;
  }
}

function setupReview() {
  const queue = document.getElementById("review-queue");
  const detail = document.getElementById("review-detail");
  const message = document.getElementById("review-message");
  const count = document.getElementById("review-count");

  let items = [];
  let selectedId = null;

  function renderQueue() {
    queue.innerHTML = "";

    if (items.length === 0) {
      queue.appendChild(reviewEl("p", "hint", "Nothing waiting."));
      return;
    }

    items.forEach(function (item) {
      const card = reviewEl("button", "queue-item" + (item.record_id === selectedId ? " selected" : ""));
      card.type = "button";
      card.appendChild(reviewEl("strong", "", item.player_name));
      card.appendChild(reviewEl("span", "", "#" + item.level_rank + " " + item.level_name));
      card.appendChild(reviewEl("span", "", timeAgoShort(item.submitted_at)));

      card.addEventListener("click", function () {
        selectedId = item.record_id;
        renderQueue();
        renderDetail();
      });

      queue.appendChild(card);
    });
  }

  function renderDetail() {
    detail.innerHTML = "";

    const item = items.find(function (i) { return i.record_id === selectedId; });

    if (!item) {
      detail.appendChild(reviewEl("p", "hint", items.length === 0
        ? "No submissions waiting. You're all caught up."
        : "Select a submission from the list."));
      return;
    }

    const grid = reviewEl("div", "review-grid");

    // ----- Left: the proof and the player's notes -----
    const proof = reviewEl("div", "review-proof");

    if (item.proof_url && /^https:\/\//.test(item.proof_url)) {
      const shotLink = document.createElement("a");
      shotLink.href = item.proof_url;
      shotLink.target = "_blank";
      shotLink.rel = "noopener noreferrer";

      const shot = document.createElement("img");
      shot.className = "review-shot-large";
      shot.src = item.proof_url;
      shot.alt = "Screenshot submitted by " + item.player_name;

      shotLink.appendChild(shot);
      proof.appendChild(shotLink);
    }

    if (item.video_url && /^https?:\/\//.test(item.video_url)) {
      const ytId = reviewYoutubeId(item.video_url);

      if (ytId) {
        const wrap = reviewEl("div", "video-wrap");
        const frame = document.createElement("iframe");
        frame.src = "https://www.youtube-nocookie.com/embed/" + ytId;
        frame.title = "Submitted video";
        frame.loading = "lazy";
        frame.allowFullscreen = true;
        wrap.appendChild(frame);
        proof.appendChild(wrap);
      } else {
        const link = reviewEl("a", "button", "Open the submitted video");
        link.href = item.video_url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.style.display = "inline-block";
        link.style.marginTop = "14px";
        proof.appendChild(link);
      }
    }

    const notes = reviewEl("div", "review-notes");
    notes.appendChild(reviewEl("h3", "", "Extra notes"));
    notes.appendChild(reviewEl("p", "", item.note || "No notes."));
    proof.appendChild(notes);

    grid.appendChild(proof);

    // ----- Right: details, decision, other completions -----
    const info = reviewEl("div", "review-info");

    const title = reviewEl("h2");
    const titleLink = reviewEl("a", "", "#" + item.level_rank + ": " + item.level_name);
    titleLink.href = "level.html?id=" + item.level_id;
    titleLink.target = "_blank";
    titleLink.rel = "noopener noreferrer";
    title.appendChild(titleLink);
    info.appendChild(title);

    const by = reviewEl("p", "", "Submitted by: ");
    const byLink = reviewEl("a", "", item.player_name);
    byLink.href = "player.html?id=" + item.player_id;
    byLink.target = "_blank";
    byLink.rel = "noopener noreferrer";
    by.appendChild(byLink);
    info.appendChild(by);

    const details = reviewEl("div", "review-details");
    details.appendChild(reviewEl("p", "", "Details:"));
    details.appendChild(reviewEl("p", "", "Attempts: " +
      (item.attempts != null ? Number(item.attempts).toLocaleString("en-GB") : "not given")));
    details.appendChild(reviewEl("p", "", "Enjoyment: " +
      (item.enjoyment != null ? item.enjoyment + "/100" : "not given")));
    details.appendChild(reviewEl("p", "", "Personal placement: " +
      (item.placement != null ? "#" + item.placement : "not given")));
    info.appendChild(details);

    const comment = document.createElement("textarea");
    comment.rows = 2;
    comment.maxLength = 300;
    comment.placeholder = "Comment for the player (optional)";
    info.appendChild(comment);

    const actions = reviewEl("div", "review-actions");
    const reject = reviewEl("button", "review-reject", "Reject");
    reject.type = "button";
    const accept = reviewEl("button", "review-accept", "Accept");
    accept.type = "button";
    actions.appendChild(reject);
    actions.appendChild(accept);
    info.appendChild(actions);

    async function decide(approve) {
      const index = items.findIndex(function (i) { return i.record_id === item.record_id; });
      reject.disabled = true;
      accept.disabled = true;

      const { error } = await db.rpc("admin_review_record", {
        p_id: item.record_id,
        p_approve: approve,
        p_comment: comment.value
      });

      if (error) {
        console.log(error);
        message.textContent = "Could not save: " + error.message;
        reject.disabled = false;
        accept.disabled = false;
        return;
      }

      message.textContent = (approve ? "Accepted " : "Rejected ") +
        item.player_name + "'s record on " + item.level_name + ".";
      await load(index);
    }

    reject.addEventListener("click", function () { decide(false); });
    accept.addEventListener("click", function () { decide(true); });

    const others = reviewEl("div", "review-others");
    others.appendChild(reviewEl("h3", "", "Player's other completions:"));
    const othersList = reviewEl("div", "review-others-list");
    othersList.appendChild(reviewEl("p", "hint", "Loading..."));
    others.appendChild(othersList);
    info.appendChild(others);

    db.rpc("admin_player_records", { p_player_id: item.player_id }).then(function (result) {
      // The selection may have changed while this was loading
      if (selectedId !== item.record_id) {
        return;
      }

      othersList.innerHTML = "";

      if (result.error) {
        console.log(result.error);
        othersList.appendChild(reviewEl("p", "hint", "Could not load the records."));
        return;
      }

      const rows = result.data.filter(function (r) { return r.record_id !== item.record_id; });

      if (rows.length === 0) {
        othersList.appendChild(reviewEl("p", "hint", "No other records."));
        return;
      }

      const names = { approved: "Accepted", pending: "Pending", rejected: "Rejected" };

      rows.forEach(function (r) {
        let label = names[r.status] || r.status;
        if (r.is_verification && r.status === "approved") {
          label = "Verified";
        }

        othersList.appendChild(reviewEl("p", "", "#" + r.level_rank + ": " + r.level_name + " (" + label + ")"));
      });
    });

    grid.appendChild(info);
    detail.appendChild(grid);
  }

  // After a decision, pass the old position so the next item is selected
  async function load(preferIndex) {
    const { data, error } = await db.rpc("admin_list_pending");

    if (error) {
      console.log(error);
      queue.textContent = "Could not load the submissions: " + error.message;
      return;
    }

    items = data;
    count.textContent = items.length > 0 ? "(" + items.length + ")" : "";

    if (typeof preferIndex === "number") {
      selectedId = items.length > 0
        ? items[Math.min(preferIndex, items.length - 1)].record_id
        : null;
    } else if (!items.some(function (i) { return i.record_id === selectedId; })) {
      selectedId = items.length > 0 ? items[0].record_id : null;
    }

    renderQueue();
    renderDetail();
  }

  refreshReview = function () { return load(); };
  load();
}
