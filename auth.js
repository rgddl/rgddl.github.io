// Connect to the database
const db = supabase.createClient("https://pjzpwttzkjyyzsowksob.supabase.co", "sb_publishable_rYrj6PRtBoExhrnAEySWCQ_OZcHAdJK");

// How long ago something happened, in short words
function timeAgoShort(isoString) {
  const seconds = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);

  if (seconds < 60) {
    return "just now";
  }

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return minutes + " min ago";
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return hours + (hours === 1 ? " hour ago" : " hours ago");
  }

  const days = Math.floor(hours / 24);
  if (days < 30) {
    return days + (days === 1 ? " day ago" : " days ago");
  }

  const months = Math.floor(days / 30);
  return months + (months === 1 ? " month ago" : " months ago");
}

// The notification bell and its pop-up
async function setupBell(account) {
  const wrap = document.createElement("div");
  wrap.className = "bell-wrap";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "bell-button";
  button.setAttribute("aria-label", "Notifications");
  button.innerHTML =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/>' +
    '<path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>';

  const badge = document.createElement("span");
  badge.className = "bell-badge";
  badge.hidden = true;
  button.appendChild(badge);

  const panel = document.createElement("div");
  panel.className = "bell-panel";
  panel.hidden = true;

  wrap.appendChild(button);
  wrap.appendChild(panel);
  account.insertBefore(wrap, account.firstChild);

  let items = [];

  async function load() {
    const { data, error } = await db.rpc("get_notifications");

    if (error) {
      console.log(error);
      return;
    }

    items = data || [];

    const unread = items.filter(function (item) { return item.is_new; }).length;
    badge.textContent = unread > 9 ? "9+" : String(unread);
    badge.hidden = unread === 0;
  }

  function render() {
    panel.innerHTML = "";

    const title = document.createElement("h3");
    title.textContent = "Notifications";
    panel.appendChild(title);

    if (items.length === 0) {
      const empty = document.createElement("p");
      empty.className = "notif-empty";
      empty.textContent = "Nothing yet.";
      panel.appendChild(empty);
      return;
    }

    items.forEach(function (item) {
      const safeLink = item.link && /^[a-z-]+\.html(\?[A-Za-z0-9=&]*)?$/.test(item.link);
      const entry = document.createElement(safeLink ? "a" : "div");
      entry.className = "notif-item" + (item.is_new ? " is-new" : "");

      if (safeLink) {
        entry.href = item.link;
      }

      const message = document.createElement("p");
      message.textContent = item.message;
      entry.appendChild(message);

      if (item.detail) {
        const detail = document.createElement("p");
        detail.className = "notif-detail";
        detail.textContent = "Moderator: " + item.detail;
        entry.appendChild(detail);
      }

      const time = document.createElement("p");
      time.className = "notif-time";
      time.textContent = timeAgoShort(item.created_at);
      entry.appendChild(time);

      panel.appendChild(entry);
    });
  }

  button.addEventListener("click", async function (event) {
    event.stopPropagation();

    if (!panel.hidden) {
      panel.hidden = true;
      return;
    }

    render();
    panel.hidden = false;

    // Opening the bell marks everything as seen
    if (!badge.hidden) {
      badge.hidden = true;
      await db.rpc("mark_notifications_seen");
    }
  });

  document.addEventListener("click", function (event) {
    if (!wrap.contains(event.target)) {
      panel.hidden = true;
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      panel.hidden = true;
    }
  });

  await load();
}

// Change the header buttons depending on whether someone is logged in
async function setupHeader() {
  const account = document.getElementById("account");
  if (!account) {
    return;
  }

  const { data } = await db.auth.getSession();

  // Not logged in: leave the normal "Log in" button alone
  if (!data.session) {
    return;
  }

  // Logged in: replace it with a clickable profile picture and a Sign out button
  account.innerHTML = "";

  const avatar = document.createElement("img");
  avatar.className = "avatar";
  avatar.width = 38;
  avatar.height = 38;
  avatar.style.borderRadius = "50%";
  avatar.style.objectFit = "cover";
  avatar.src = "pfpdefault.png";
  avatar.alt = "Your profile picture";

  const profileLink = document.createElement("a");
  profileLink.href = "player.html";
  profileLink.title = "View your profile";
  profileLink.appendChild(avatar);

  const signOutButton = document.createElement("button");
  signOutButton.type = "button";
  signOutButton.className = "button";
  signOutButton.textContent = "Sign out";
  signOutButton.style.backgroundColor = "transparent";
  signOutButton.style.fontFamily = "inherit";
  signOutButton.style.fontSize = "1rem";
  signOutButton.style.color = "inherit";
  signOutButton.style.cursor = "pointer";
  signOutButton.addEventListener("click", async function () {
    await db.auth.signOut();
    window.location.href = "index.html";
  });

  account.appendChild(profileLink);
  account.appendChild(signOutButton);

  // The bell goes first in the row (it loads on its own, so nothing waits for it)
  setupBell(account);

  // Use the player's own picture if they have uploaded one
  const { data: player } = await db
    .from("players")
    .select("avatar_url")
    .eq("user_id", data.session.user.id)
    .maybeSingle();

  if (player && player.avatar_url) {
    avatar.src = player.avatar_url;
  }

  // Show an Admin tab in the menu, only for admins
  const { data: isAdmin } = await db.rpc("is_admin");
  const menu = document.querySelector(".site-header nav");

  if (isAdmin === true && menu) {
    const adminLink = document.createElement("a");
    adminLink.href = "admin.html";
    adminLink.textContent = "ADMIN";

    if (window.location.pathname.endsWith("admin.html")) {
      adminLink.className = "active";
    }

    menu.appendChild(adminLink);
  }
}

setupHeader();
