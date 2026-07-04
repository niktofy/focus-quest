"""
URL configuration for focus_quest_project project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, re_path
from django.conf import settings
from django.views.static import serve
import os
from focus_quest.views import index_view, state_api

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/state/', state_api),
    path('', index_view, name='index'),
    # Catch-all route to serve files directly from the gui directory at root url level
    # In frozen (PyInstaller) mode, gui files live in BUNDLE_DIR (_internal/); otherwise BASE_DIR
    re_path(r'^(?P<path>.*)$', serve, {'document_root': os.path.join(settings.BUNDLE_DIR, 'gui')}),
]
