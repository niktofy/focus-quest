# -*- mode: python ; coding: utf-8 -*-
import sys
from PyInstaller.utils.hooks import collect_data_files, collect_submodules

block_cipher = None

django_data = collect_data_files('django')

a = Analysis(
    ['app.py'],
    pathex=['.'],
    binaries=[],
    datas=[
        ('gui', 'gui'),
        ('focus_quest/migrations', 'focus_quest/migrations'),
        ('focus_quest_project', 'focus_quest_project'),
        *django_data,
    ],
    hiddenimports=[
        # Django
        'django.template.defaulttags',
        'django.template.defaultfilters',
        'django.template.loader_tags',
        'django.contrib.staticfiles',
        'django.contrib.admin',
        'django.contrib.auth',
        'django.contrib.auth.backends',
        'django.contrib.contenttypes',
        'django.contrib.sessions',
        'django.contrib.sessions.backends.db',
        'django.contrib.messages',
        'django.contrib.messages.storage.fallback',
        'django.middleware.security',
        # DRF
        'rest_framework',
        'rest_framework.authentication',
        'rest_framework.permissions',
        'rest_framework.renderers',
        'rest_framework.parsers',
        # PyWebView
        'webview.platforms.winforms',
        'clr',
        # DB
        'django.db.backends.sqlite3',
        '_sqlite3',
        # App
        'focus_quest',
        'focus_quest.models',
        'focus_quest.views',
        'focus_quest.migration_helper',
        'focus_quest.migrations',
        'focus_quest_project',
        'focus_quest_project.settings',
        'focus_quest_project.urls',
        'focus_quest_project.wsgi',
        # Audio / voice
        'pyttsx3',
        'pyttsx3.drivers',
        'pyttsx3.drivers.sapi5',
        'speech_recognition',
        # System tray
        'pystray',
        'pystray._win32',
        # PIL
        'PIL',
        'PIL._imaging',
        # Tk
        'tkinter',
        'tkinter.filedialog',
    ] + collect_submodules('django.core.management.commands'),
    hookspath=[],
    runtime_hooks=[],
    excludes=['matplotlib', 'numpy', 'pandas', 'scipy'],
    cipher=block_cipher,
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name='FocusQuest',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=False,
    icon='focus_quest.ico',
)

coll = COLLECT(
    exe,
    a.binaries,
    a.zipfiles,
    a.datas,
    strip=False,
    upx=True,
    name='FocusQuest',
)
