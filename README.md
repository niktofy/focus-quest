# Focus Quest 🎮

A gamified productivity app for the desktop. Tasks become quests, focus sessions earn XP, procrastination is a weekly boss you fight by getting things done.

![dashboard](https://niktofy.github.io/Portofolio/assets/focusquest.png)

## Features

- **XP & HP system**: finishing quests earns XP, skipping days costs HP
- **Weekly boss fights**: a rotating boss (say hi to the Baron of Laziness) whose health bar drops with every completed quest
- **Skill tree, shop and streaks** built on top of your real task history
- **Focus timer** with per-day stats
- **Voice commands** (speech recognition + TTS responses)
- **Native desktop app**: system tray, single-instance lock, frameless window

## Architecture

| Layer | Tech |
|---|---|
| Backend | Django, SQLite |
| Native shell | PyWebView |
| Frontend | Vanilla JS + Anime.js, starfield canvas |
| Voice | SpeechRecognition + pyttsx3 |
| Packaging | PyInstaller (`build.spec`) |

## Run from source

```
pip install django pywebview SpeechRecognition pyttsx3 pystray pillow
python manage.py migrate
python app.py
```

`app.py` boots the Django server on a local port and opens the PyWebView shell around it.

---

**Vadim Melnic** · full-stack developer · [Portfolio](https://niktofy.github.io/Portofolio/) · vadimash204@gmail.com
