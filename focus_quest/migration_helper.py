import os
import json
import time
import django

DEFAULT_REWARDS = [
    {"emoji": "🎮", "name": "Gaming 30 min",        "cost": 30},
    {"emoji": "☕", "name": "Pauza cu cafea",         "cost": 15},
    {"emoji": "📱", "name": "Social media 15 min",   "cost": 25},
    {"emoji": "📋", "name": "Amana un task azi",     "cost": 40},
    {"emoji": "🍕", "name": "Comanda mancare",        "cost": 100},
    {"emoji": "🌳", "name": "Plimbare in natura",    "cost": 20},
]

def seed_default_rewards(profile):
    from focus_quest.models import Reward
    if Reward.objects.filter(user_profile=profile).exists():
        return
    for i, r in enumerate(DEFAULT_REWARDS):
        Reward.objects.create(
            id=f"default-reward-{i+1}",
            user_profile=profile,
            emoji=r["emoji"],
            name=r["name"],
            cost=r["cost"],
            bought=0
        )

def run_json_to_sqlite_migration():
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'focus_quest_project.settings')
    try:
        django.setup()
    except Exception:
        pass

    from focus_quest.models import UserProfile
    from focus_quest.views import _save_unified_state

    # Only run migration if the SQLite database is empty
    if UserProfile.objects.exists():
        return

    # Create default profile if not exists (handles fresh installs with no JSON)
    profile, created = UserProfile.objects.get_or_create(
        id=1,
        defaults={'name': 'Player', 'onboarded': False}
    )

    json_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "fq_save.json")
    if created and os.path.exists(json_path):
        try:
            with open(json_path, "r", encoding="utf-8") as f:
                state_data = json.load(f)
            _save_unified_state(profile, state_data)
            print("Data migration successful: fq_save.json imported into SQLite database.")
        except Exception as e:
            print("Migration Error importing fq_save.json:", e)

    # Seed default rewards for fresh profiles
    seed_default_rewards(profile)
