"""
Focus Quest — PyWebView Native Runner with Django Backend
"""
import os
import sys
import json
import time
import socket
import subprocess
import threading
import webview
import speech_recognition as sr
import pyttsx3
import tkinter as tk
from tkinter import filedialog
import pystray
from PIL import Image

# Global references
window = None
tray_icon = None
server_process = None
is_closing_flag = False
_instance_sock = None  # single-instance lock socket
_is_maximized = False  # tracks maximize state for toggle

INSTANCE_PORT = 18293  # local port used as single-instance mutex


# ── Single-instance helpers ──────────────────────────────────────────────────
def acquire_instance_lock():
    """Try to bind the instance port. Returns socket on success, None if already running."""
    global _instance_sock
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 0)
    try:
        s.bind(('127.0.0.1', INSTANCE_PORT))
        s.listen(1)
        _instance_sock = s
        return s
    except OSError:
        s.close()
        return None


def notify_running_instance():
    """Send 'show' to the already-running instance."""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.settimeout(1)
        s.connect(('127.0.0.1', INSTANCE_PORT))
        s.sendall(b'show')
        s.close()
    except Exception:
        pass


def listen_for_show(lock_sock):
    """Background thread: bring window to front if second instance starts."""
    while True:
        try:
            conn, _ = lock_sock.accept()
            data = conn.recv(16)
            conn.close()
            if data.startswith(b'show') and window:
                window.show()
                window.restore()
                bring_to_front()
        except Exception:
            break

class FocusQuestApi:
    def get_state(self):
        try:
            from focus_quest.models import UserProfile
            from focus_quest.views import _get_unified_state
            profile = UserProfile.objects.get(id=1)
            return _get_unified_state(profile)
        except Exception as e:
            print("Error getting state from Django DB:", e)
            return None

    def save_state(self, state):
        try:
            from focus_quest.models import UserProfile
            from focus_quest.views import _save_unified_state
            from django.db import transaction
            profile = UserProfile.objects.get(id=1)
            with transaction.atomic():
                _save_unified_state(profile, state)
            return True
        except Exception as e:
            print("Error saving state to Django DB:", e)
            return False

    def minimize(self):
        global window
        if window:
            window.minimize()

    def toggle_maximize(self):
        global window, _is_maximized
        if window:
            if _is_maximized:
                window.restore()
                _is_maximized = False
            else:
                window.maximize()
                _is_maximized = True
            return _is_maximized
        return False

    def close(self):
        global window
        if window:
            window.hide()

    def speak(self, text):
        def _speak():
            try:
                engine = pyttsx3.init()
                voices = engine.getProperty('voices')
                ro_voice = None
                for voice in voices:
                    if "ro" in voice.languages or "rom" in voice.name.lower() or "ro-RO" in voice.id:
                        ro_voice = voice.id
                        break
                if ro_voice:
                    engine.setProperty('voice', ro_voice)
                engine.setProperty('rate', 170)
                engine.say(text)
                engine.runAndWait()
            except Exception as e:
                print("TTS Error:", e)
        threading.Thread(target=_speak, daemon=True).start()

    def start_listening(self, language="ro-RO"):
        r = sr.Recognizer()
        try:
            with sr.Microphone() as source:
                r.adjust_for_ambient_noise(source, duration=0.5)
                audio = r.listen(source, timeout=4, phrase_time_limit=8)
            text = r.recognize_google(audio, language=language)
            return {"success": True, "text": text}
        except sr.WaitTimeoutError:
            return {"success": False, "error": "Timeout - nu s-a detectat voce"}
        except sr.UnknownValueError:
            return {"success": False, "error": "Nu s-a înțeles vorbirea"}
        except sr.RequestError as e:
            return {"success": False, "error": f"Eroare serviciu: {e}"}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def notify(self, title, message):
        global tray_icon
        if tray_icon:
            tray_icon.notify(message, title)

    def export_backup(self):
        root = tk.Tk()
        root.withdraw()
        path = filedialog.asksaveasfilename(
            defaultextension=".json",
            filetypes=[("JSON files", "*.json")],
            initialfile="focus-quest-backup.json"
        )
        root.destroy()
        if path:
            state = self.get_state()
            if state:
                try:
                    with open(path, "w", encoding="utf-8") as f:
                        json.dump(state, f, ensure_ascii=False, indent=2)
                    return {"success": True, "path": path}
                except Exception as e:
                    return {"success": False, "error": str(e)}
        return {"success": False, "error": "Cancelled"}

    def import_backup(self):
        root = tk.Tk()
        root.withdraw()
        path = filedialog.askopenfilename(filetypes=[("JSON files", "*.json")])
        root.destroy()
        if path:
            try:
                with open(path, "r", encoding="utf-8") as f:
                    state = json.load(f)
                self.save_state(state)
                return {"success": True, "state": state}
            except Exception as e:
                return {"success": False, "error": str(e)}
        return {"success": False, "error": "Cancelled"}


def setup_tray(win):
    global tray_icon
    icon_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "focus_quest.ico")
    if os.path.exists(icon_path):
        try:
            icon_image = Image.open(icon_path)
        except Exception:
            icon_image = Image.new("RGB", (64, 64), color=(124, 58, 237))
    else:
        icon_image = Image.new("RGB", (64, 64), color=(124, 58, 237))

    def on_clicked(icon, item):
        global is_closing_flag
        if str(item) == "Deschide":
            win.show()
            try: win.restore()
            except Exception: pass
            bring_to_front()
        elif str(item) == "Ieșire":
            is_closing_flag = True
            icon.stop()
            win.destroy()

    tray_icon = pystray.Icon(
        "Focus Quest",
        icon_image,
        menu=pystray.Menu(
            pystray.MenuItem("Deschide", on_clicked, default=True),
            pystray.MenuItem("Ieșire", on_clicked)
        )
    )
    threading.Thread(target=tray_icon.run, daemon=True).start()


def on_window_closing():
    global is_closing_flag
    if is_closing_flag:
        # Stop tray icon first so the thread exits cleanly
        if tray_icon:
            try: tray_icon.stop()
            except Exception: pass
        kill_server()
        # Release instance lock
        if _instance_sock:
            try: _instance_sock.close()
            except Exception: pass
        return True
    else:
        window.hide()
        return False


_wsgi_server = None  # in-process server for frozen (PyInstaller) mode


def start_server():
    global server_process, _wsgi_server

    if getattr(sys, 'frozen', False):
        # Frozen exe: run Django WSGI server inside a daemon thread
        # (no manage.py subprocess needed — Django is already imported)
        from wsgiref.simple_server import make_server, WSGIRequestHandler
        from django.core.wsgi import get_wsgi_application

        class _Silent(WSGIRequestHandler):
            def log_message(self, *a): pass

        application = get_wsgi_application()
        _wsgi_server = make_server('127.0.0.1', 8000, application, handler_class=_Silent)
        threading.Thread(target=_wsgi_server.serve_forever, daemon=True).start()
        print("In-process Django server started on 127.0.0.1:8000")
    else:
        cwd = os.path.dirname(os.path.abspath(__file__))
        cmd = [sys.executable, "manage.py", "runserver", "127.0.0.1:8000", "--noreload"]
        creationflags = 0x08000000 if os.name == 'nt' else 0
        try:
            server_process = subprocess.Popen(
                cmd, cwd=cwd,
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                creationflags=creationflags
            )
            print("Django subprocess server started.")
        except Exception as e:
            print("Failed to start Django server:", e)


def kill_server():
    global server_process, _wsgi_server
    if _wsgi_server:
        try: _wsgi_server.shutdown()
        except Exception: pass
        _wsgi_server = None
    if server_process:
        print("Stopping Django server...")
        try:
            server_process.terminate()
            server_process.wait(timeout=2)
        except Exception:
            try: server_process.kill()
            except Exception: pass
        server_process = None


def run_migrations():
    if getattr(sys, 'frozen', False):
        # Frozen: call Django management directly (no subprocess)
        from django.core.management import call_command
        try:
            print("Running database migrations...")
            call_command('migrate', '--noinput', verbosity=0)
            print("Database migrations applied successfully.")
        except Exception as e:
            print("Failed to run database migrations:", e)
        return

    cwd = os.path.dirname(os.path.abspath(__file__))
    cmd = [sys.executable, "manage.py", "migrate", "--noinput"]

    creationflags = 0
    if os.name == 'nt':
        creationflags = 0x08000000

    try:
        print("Running database migrations...")
        subprocess.run(
            cmd,
            cwd=cwd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            creationflags=creationflags,
            check=True
        )
        print("Database migrations applied successfully.")
    except Exception as e:
        print("Failed to run database migrations:", e)


def bring_to_front():
    """Force the window to restore (un-minimize) and become the foreground window.
    A freshly-spawned process can't steal focus from Windows, so the window would
    otherwise sit minimized in the taskbar instead of appearing on screen."""
    if os.name != 'nt':
        return
    try:
        import ctypes
        user32 = ctypes.windll.user32
        kernel32 = ctypes.windll.kernel32
        hwnd = user32.FindWindowW(None, 'Focus Quest')
        if not hwnd:
            return
        SW_RESTORE = 9
        # Attach to the foreground thread's input so SetForegroundWindow is permitted
        fg = user32.GetForegroundWindow()
        cur_tid = user32.GetWindowThreadProcessId(fg, None)
        our_tid = kernel32.GetCurrentThreadId()
        attached = False
        if cur_tid and cur_tid != our_tid:
            attached = bool(user32.AttachThreadInput(cur_tid, our_tid, True))
        user32.ShowWindow(hwnd, SW_RESTORE)
        user32.BringWindowToTop(hwnd)
        user32.SetForegroundWindow(hwnd)
        if attached:
            user32.AttachThreadInput(cur_tid, our_tid, False)
    except Exception as e:
        print("bring_to_front error:", e)


def set_window_icon():
    """Set window title-bar icon and taskbar icon via Win32 API."""
    if os.name != 'nt':
        return
    ico_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "focus_quest.ico")
    if not os.path.exists(ico_path):
        return
    try:
        import ctypes
        WM_SETICON    = 0x0080
        IMAGE_ICON    = 1
        LR_LOADFROMFILE = 0x00000010
        hicon_sm = ctypes.windll.user32.LoadImageW(None, ico_path, IMAGE_ICON, 16, 16, LR_LOADFROMFILE)
        hicon_lg = ctypes.windll.user32.LoadImageW(None, ico_path, IMAGE_ICON, 32, 32, LR_LOADFROMFILE)
        hwnd = ctypes.windll.user32.FindWindowW(None, 'Focus Quest')
        if hwnd:
            ctypes.windll.user32.SendMessageW(hwnd, WM_SETICON, 0, hicon_sm)
            ctypes.windll.user32.SendMessageW(hwnd, WM_SETICON, 1, hicon_lg)
    except Exception as e:
        print("set_window_icon error:", e)


def main():
    global window

    # 0. Single-instance check
    lock = acquire_instance_lock()
    if lock is None:
        print("Focus Quest already running — focusing existing window.")
        notify_running_instance()
        sys.exit(0)

    # Start show-listener in background
    threading.Thread(target=listen_for_show, args=(lock,), daemon=True).start()

    # 1. Initialize Django settings and setup
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'focus_quest_project.settings')
    try:
        import django
        django.setup()
    except Exception as e:
        print("Django setup error:", e)

    # 2. Run migrations programmatically
    run_migrations()

    # 3. Apply JSON-to-SQLite data import if needed
    try:
        from focus_quest.migration_helper import run_json_to_sqlite_migration
        run_json_to_sqlite_migration()
    except Exception as e:
        print("Data migration from fq_save.json failed:", e)

    # 4. Start local Django HTTP server
    start_server()
    time.sleep(0.8) # Wait briefly for port 8000 to bind

    # 5. Initialize PyWebView frame pointing to Django
    api = FocusQuestApi()
    window = webview.create_window(
        title='Focus Quest',
        url='http://127.0.0.1:8000/',
        js_api=api,
        width=1080,
        height=680,
        min_size=(880, 580),
        background_color='#05050a',
        resizable=True
    )

    # Attach events
    window.events.closing += on_window_closing
    def _on_shown():
        time.sleep(0.4)
        set_window_icon()
        # Retry bringing the window forward to beat any focus/timing race on launch,
        # so the window always lands on screen instead of minimized in the taskbar.
        for _ in range(6):
            bring_to_front()
            time.sleep(0.35)

    window.events.shown += lambda: threading.Thread(target=_on_shown, daemon=True).start()

    # Start system tray icon
    setup_tray(window)

    # Start PyWebView loop
    try:
        webview.start()
    finally:
        kill_server()


if __name__ == "__main__":
    # Set AppUserModelID înainte de orice fereastră — face taskbar-ul să arate iconița noastră
    if os.name == 'nt':
        try:
            import ctypes
            ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID('FocusQuest.App.1')
        except Exception:
            pass
    main()
