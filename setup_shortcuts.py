"""
Crează icoana Focus Quest și shortcut-urile pentru Desktop + Start Menu
"""
import struct, zlib, os, sys

# ── 1. Generează iconița ─────────────────────────────────────────────────────
def draw_pixels(size):
    """Desenează ⚡ verde pe fundal albastru-închis."""
    pixels = []
    for y in range(size):
        for x in range(size):
            nx, ny = x / size, y / size
            r, g, b, a = 15, 15, 26, 255   # fundal închis

            in_bolt = False
            # Jumătatea de sus a fulgerului (dreapta-sus → stânga-jos)
            if 0.05 <= ny <= 0.52:
                t = (ny - 0.05) / 0.47
                cx = 0.70 - t * 0.32
                if abs(nx - cx) < 0.13:
                    in_bolt = True
            # Jumătatea de jos (stânga-sus → dreapta-jos)
            if 0.48 <= ny <= 0.95:
                t = (ny - 0.48) / 0.47
                cx = 0.38 + t * 0.32
                if abs(nx - cx) < 0.13:
                    in_bolt = True
            # Glow usor în jurul fulgerului
            if not in_bolt:
                for dy in range(-1, 2):
                    for dx in range(-1, 2):
                        nx2, ny2 = (x + dx) / size, (y + dy) / size
                        if 0.05 <= ny2 <= 0.52:
                            t = (ny2 - 0.05) / 0.47
                            cx = 0.70 - t * 0.32
                            if abs(nx2 - cx) < 0.13:
                                r2, g2, b2 = 10, 80, 35
                                r, g, b, a = r2, g2, b2, 200
                        if 0.48 <= ny2 <= 0.95:
                            t = (ny2 - 0.48) / 0.47
                            cx = 0.38 + t * 0.32
                            if abs(nx2 - cx) < 0.13:
                                r, g, b, a = 10, 80, 35, 200

            if in_bolt:
                r, g, b, a = 34, 197, 94, 255   # #22c55e
            pixels.append((r, g, b, a))
    return pixels

def make_png(size):
    """PNG valid cu RGBA."""
    pixels = draw_pixels(size)

    def chunk(name, data):
        return (struct.pack('>I', len(data)) + name + data +
                struct.pack('>I', zlib.crc32(name + data) & 0xffffffff))

    png = b'\x89PNG\r\n\x1a\n'
    ihdr = struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)
    png += chunk(b'IHDR', ihdr)

    raw = b''
    for y in range(size):
        raw += b'\x00'
        for x in range(size):
            r, g, b, a = pixels[y * size + x]
            raw += bytes([r, g, b, a])
    png += chunk(b'IDAT', zlib.compress(raw, 9))
    png += chunk(b'IEND', b'')
    return png

def create_ico(path):
    sizes = [16, 24, 32, 48, 64, 256]
    images = [(s, make_png(s)) for s in sizes]
    count  = len(images)
    offset = 6 + count * 16

    ico      = struct.pack('<HHH', 0, 1, count)
    entries  = b''
    data_blk = b''
    for s, png in images:
        w = s if s < 256 else 0
        entries  += struct.pack('<BBBBHHII', w, w, 0, 0, 1, 32, len(png), offset)
        offset   += len(png)
        data_blk += png

    with open(path, 'wb') as f:
        f.write(ico + entries + data_blk)
    print(f'  OK: {path}')

# ── 2. Creează shortcut .lnk ────────────────────────────────────────────────
def create_shortcut(lnk_path, target, arguments, workdir, icon_path, description):
    import winreg, ctypes
    try:
        import win32com.client
        shell    = win32com.client.Dispatch("WScript.Shell")
        shortcut = shell.CreateShortcut(lnk_path)
        shortcut.TargetPath      = target
        shortcut.Arguments       = arguments
        shortcut.WorkingDirectory = workdir
        shortcut.IconLocation    = icon_path
        shortcut.Description     = description
        shortcut.WindowStyle     = 7   # minimized (no console flash)
        shortcut.Save()
        return True
    except ImportError:
        return False

def create_shortcut_via_ps(lnk_path, target, arguments, workdir, icon_path, description):
    """Fallback: folosește PowerShell pentru a crea shortcut-ul."""
    import subprocess
    ps_cmd = f"""
$WshShell = New-Object -comObject WScript.Shell
$SC = $WshShell.CreateShortcut('{lnk_path}')
$SC.TargetPath = '{target}'
$SC.Arguments = '{arguments}'
$SC.WorkingDirectory = '{workdir}'
$SC.IconLocation = '{icon_path}'
$SC.Description = '{description}'
$SC.WindowStyle = 7
$SC.Save()
"""
    result = subprocess.run(["powershell", "-Command", ps_cmd],
                            capture_output=True, text=True)
    return result.returncode == 0

# ── Main ────────────────────────────────────────────────────────────────────
APP_DIR = r"D:\Proiecte\Moncler"
APP_PY  = os.path.join(APP_DIR, "app.py")
ICON    = os.path.join(APP_DIR, "focus_quest.ico")

# Găsim pythonw.exe
py_exe   = sys.executable
py_dir   = os.path.dirname(py_exe)
pythonw  = os.path.join(py_dir, "pythonw.exe")
if not os.path.isfile(pythonw):
    # Microsoft Store Python: stubs în WindowsApps
    pythonw = py_exe.replace("python.exe", "pythonw.exe")
if not os.path.isfile(pythonw):
    # Fallback la python.exe cu consolă ascunsă via vbs
    pythonw = py_exe

print("Focus Quest -- Setup shortcuts")
print("=" * 40)
print(f"  Python: {pythonw}")

print("\n[1/3] Creez iconita...")
LOGO = os.path.join(APP_DIR, "logo.png")
if os.path.exists(LOGO):
    try:
        from PIL import Image
        img = Image.open(LOGO).convert("RGBA")
        img.save(ICON, format="ICO", sizes=[(16,16),(32,32),(48,48),(64,64),(128,128),(256,256)])
        print("  OK (din logo.png)")
    except Exception as e:
        print(f"  Pillow indisponibil ({e}), folosesc iconita generata")
        create_ico(ICON)
else:
    create_ico(ICON)

DESKTOP    = os.path.join(os.environ["USERPROFILE"], "Desktop", "Focus Quest.lnk")
START_MENU = os.path.join(os.environ["APPDATA"],
             r"Microsoft\Windows\Start Menu\Programs", "Focus Quest.lnk")

ARGS = f'"{APP_PY}"'

def make_lnk(dest, label):
    ok = create_shortcut_via_ps(dest, pythonw, ARGS, APP_DIR, ICON, "Focus Quest")
    if ok:
        print(f'  OK: {dest}')
    else:
        print(f'  FAIL: {dest}')

print("\n[2/3] Desktop shortcut...")
make_lnk(DESKTOP, "Desktop")

print("\n[3/3] Start Menu shortcut...")
make_lnk(START_MENU, "Start Menu")

print("\nGata!")
print("  Desktop: dublu-click pe Focus Quest")
print("  Start: cauta Focus Quest -> click dreapta -> Pin to Start")
