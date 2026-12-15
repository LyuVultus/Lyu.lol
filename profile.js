const audio = document.querySelector("#audio");
const play = document.querySelector("#play");
const seek = document.querySelector("#seek");
const elapsed = document.querySelector("#elapsed");
const duration = document.querySelector("#duration");
const trackTitle = document.querySelector("#track-title");
const playerMessage = document.querySelector("#player-message");

function formatTime(seconds) {
  const wholeSeconds = Math.floor(seconds);
  const minutes = Math.floor(wholeSeconds / 60);
  return `${minutes}:${String(wholeSeconds % 60).padStart(2, "0")}`;
}

function updateTimeline() {
  const hasDuration = Number.isFinite(audio.duration) && audio.duration > 0;
  seek.disabled = !hasDuration;
  seek.max = hasDuration ? audio.duration : 1;
  seek.value = audio.currentTime;
  elapsed.textContent = formatTime(audio.currentTime);
  duration.textContent = hasDuration ? formatTime(audio.duration) : "–:––";
  seek.style.setProperty("--progress", hasDuration ? `${100 * audio.currentTime / audio.duration}%` : "0%");
  seek.setAttribute("aria-valuetext", `${elapsed.textContent} de ${duration.textContent}`);
}

function updatePlayButton() {
  const isPlaying = !audio.paused && !audio.ended;
  play.classList.toggle("playing", isPlaying);
  play.setAttribute("aria-label", `${isPlaying ? "Pausar" : "Reproduzir"} ${trackTitle.textContent}`);
}

function showPlayerMessage(message) {
  playerMessage.textContent = message;
  playerMessage.hidden = !message;
}

async function playTrack() {
  showPlayerMessage("");
  try {
    await audio.play();
  } catch (error) {
    if (error.name === "NotAllowedError") {
      showPlayerMessage("Use o botão de reprodução para ouvir Vultus.");
    } else if (error.name !== "AbortError") {
      showPlayerMessage("Não foi possível reproduzir esta faixa.");
    }
  }
}

play.addEventListener("click", () => {
  if (audio.paused || audio.ended) {
    void playTrack();
  } else {
    audio.pause();
  }
});

seek.addEventListener("input", () => {
  audio.currentTime = Number(seek.value);
});

for (const event of ["timeupdate", "loadedmetadata", "durationchange", "emptied"]) {
  audio.addEventListener(event, updateTimeline);
}
for (const event of ["play", "pause", "ended", "emptied"]) {
  audio.addEventListener(event, updatePlayButton);
}
audio.addEventListener("error", () => showPlayerMessage("Esta faixa está indisponível."));
audio.addEventListener("playing", () => showPlayerMessage(""));

play.hidden = false;
document.querySelector(".transport").hidden = false;
audio.hidden = true;
updateTimeline();
updatePlayButton();

const entry = document.querySelector("#entry");
const profile = document.querySelector("#profile");

profile.hidden = true;
document.body.classList.add("awaiting-entry");
entry.hidden = false;

document.querySelector("#enter").addEventListener("click", () => {
  entry.hidden = true;
  profile.hidden = false;
  profile.classList.add("revealed");
  document.body.classList.replace("awaiting-entry", "has-entered");
  document.querySelector("#name").focus({ preventScroll: true });
  void playTrack();
  connectDiscordStatus();
});

const discordId = "1574120519198974124";
const avatar = document.querySelector(".avatar");
const discordAvatar = new Image();
discordAvatar.referrerPolicy = "no-referrer";
discordAvatar.addEventListener("load", () => {
  avatar.src = discordAvatar.src;
}, { once: true });
discordAvatar.src = `https://api.lanyard.rest/${discordId}.webp`;

const discordStatus = document.querySelector(".discord-status");
const statusLabels = {
  online: "Online",
  idle: "Ausente",
  dnd: "Não perturbe",
  offline: "Offline",
};
const activity = document.querySelector(".activity");
const activityList = document.querySelector(".activity-list");
const activityLabels = new Map([
  [0, "Jogando"],
  [1, "Transmitindo"],
  [2, "Ouvindo"],
  [3, "Assistindo"],
  [5, "Competindo"],
]);

function renderDiscordActivities(presence) {
  const rows = [];
  const spotify = presence.spotify;
  const hasSpotifyTrack = presence.listening_to_spotify === true && typeof spotify?.song === "string" && spotify.song.trim();

  if (hasSpotifyTrack) {
    rows.push(["Ouvindo no Spotify", spotify.song, spotify.artist]);
  }

  const activities = Array.isArray(presence.activities) ? presence.activities : [];
  for (const item of activities) {
    const label = activityLabels.get(item?.type);
    if (!label || typeof item.name !== "string" || !item.name.trim()) continue;
    if (item.type === 2 && item.name === "Spotify" && hasSpotifyTrack) continue;
    rows.push([label, item.name]);
  }

  const entries = rows.map(([label, name, artist]) => {
    const entry = document.createElement("li");
    const type = document.createElement("span");
    type.className = "activity-type";
    type.textContent = label;
    const title = document.createElement("span");
    title.className = "activity-title";
    title.textContent = name;
    entry.append(type, title);
    if (typeof artist === "string" && artist.trim()) {
      const detail = document.createElement("span");
      detail.className = "activity-artist";
      detail.textContent = artist;
      entry.append(detail);
    }
    return entry;
  });

  activityList.replaceChildren(...entries);
  activity.hidden = entries.length === 0;
}

function connectDiscordStatus() {
  const socket = new WebSocket("wss://api.lanyard.rest/socket");
  let heartbeat;

  socket.addEventListener("message", ({ data }) => {
    let message;
    try {
      message = JSON.parse(data);
    } catch {
      return;
    }

    if (message?.op === 1) {
      const interval = message.d?.heartbeat_interval;
      if (heartbeat || !Number.isFinite(interval) || interval < 1000 || interval > 120000) return;
      socket.send(JSON.stringify({ op: 2, d: { subscribe_to_id: discordId } }));
      heartbeat = setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ op: 3 }));
      }, interval);
      return;
    }

    if (message?.op !== 0 || message.d?.discord_user?.id !== discordId) return;
    if (message.t !== "INIT_STATE" && message.t !== "PRESENCE_UPDATE") return;

    const status = message.d.discord_status;
    if (typeof status !== "string" || !Object.hasOwn(statusLabels, status)) return;
    discordStatus.dataset.status = status;
    const label = `Discord: ${statusLabels[status]}`;
    discordStatus.title = label;
    discordStatus.setAttribute("aria-label", label);
    discordStatus.hidden = false;
    renderDiscordActivities(status === "offline" ? {} : message.d);
  });

  socket.addEventListener("close", () => {
    clearInterval(heartbeat);
    discordStatus.hidden = true;
    renderDiscordActivities({});
    setTimeout(connectDiscordStatus, 5000);
  });
}
