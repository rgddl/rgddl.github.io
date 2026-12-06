// Connect to the database
const db = supabase.createClient("https://pjzpwttzkjyyzsowksob.supabase.co", "sb_publishable_rYrj6PRtBoExhrnAEySWCQ_OZcHAdJK");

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

  // A link wrapped around the picture, so clicking it opens the profile page
  const profileLink = document.createElement("a");
  profileLink.href = "player.html";
  profileLink.title = "View your profile";
  profileLink.appendChild(avatar);

  const signOutButton = document.createElement("button");
  signOutButton.type = "button";
  signOutButton.style.backgroundColor = "transparent";
  signOutButton.style.fontFamily = "inherit";
  signOutButton.style.fontSize = "1rem";
  signOutButton.style.color = "inherit";
  signOutButton.style.cursor = "pointer";
  signOutButton.className = "button";
  signOutButton.textContent = "Sign out";
  signOutButton.addEventListener("click", async function () {
    await db.auth.signOut();
    window.location.href = "index.html";
  });

  account.appendChild(profileLink);
  account.appendChild(signOutButton);
}


  // Use the player's own picture if they have uploaded one
  const { data: me } = await db
    .from("players")
    .select("avatar_url")
    .eq("user_id", data.session.user.id)
    .maybeSingle();

  if (me && me.avatar_url) {
    avatar.src = me.avatar_url;
  }

setupHeader();
