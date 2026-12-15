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
});

const avatar = document.querySelector(".avatar");
const discordAvatar = new Image();
discordAvatar.referrerPolicy = "no-referrer";
discordAvatar.addEventListener("load", () => {
  avatar.src = discordAvatar.src;
}, { once: true });
discordAvatar.src = "https://api.lanyard.rest/1574120519198974124.webp";
