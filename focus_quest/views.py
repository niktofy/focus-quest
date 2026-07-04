import time
import json
from django.shortcuts import render
from django.db import transaction
from django.http import JsonResponse
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.response import Response
from rest_framework import status
from .models import (
    UserProfile, Quest, Subtask, Goal, Reward,
    Skill, ActivityLog, HistoryLog, BrainDump, WeeklyBoss
)

# Render main HTML SPA
def index_view(request):
    return render(request, 'index.html')


@api_view(['GET', 'POST'])
@authentication_classes([])
@permission_classes([])
def state_api(request):
    # Ensure default user profile exists
    profile, created = UserProfile.objects.get_or_create(
        id=1,
        defaults={
            'name': 'Player',
            'created_at': int(time.time()),
            'onboarded': False,
        }
    )

    if request.method == 'GET':
        return Response(_get_unified_state(profile))

    elif request.method == 'POST':
        state_data = request.data
        if not state_data:
            return Response({"error": "Empty state"}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            with transaction.atomic():
                _save_unified_state(profile, state_data)
            return Response({"success": True})
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


def _get_unified_state(profile):
    # 1. Profile & Stats
    state = {
        "version": 2,
        "profile": {
            "name": profile.name,
            "onboarded": profile.onboarded,
            "createdAt": profile.created_at,
            "avatar": profile.avatar,
            "avatarCustom": profile.avatar_custom
        },
        "stats": {
            "totalXp": profile.total_xp,
            "level": profile.level,
            "xp": profile.xp,
            "skillPoints": profile.skill_points,
            "coins": profile.coins,
            "hp": profile.hp,
            "streak": profile.streak,
            "bestStreak": profile.best_streak,
            "lastActiveDate": profile.last_active_date,
            "totalFocusMin": profile.total_focus_min,
            "totalCompleted": profile.total_completed
        },
        "settings": {
            "sound": profile.sound,
            "notifications": profile.notifications,
            "pomodoro": profile.setting_pomodoro,
            "breakMin": profile.setting_break_min,
            "accent": profile.setting_accent
        },
        "energy": {
            "date": profile.energy_date,
            "level": profile.energy_level
        },
        "lootBoxes": {
            "pending": profile.loot_boxes_pending,
            "completedSince": profile.loot_boxes_completed_since
        }
    }

    # 2. Quests & Subtasks
    quests_list = []
    quests = Quest.objects.filter(user_profile=profile)
    for q in quests:
        subtasks = []
        for s in q.subtasks.all():
            subtasks.append({
                "id": s.id,
                "text": s.text,
                "done": s.done
            })
        
        quests_list.append({
            "id": q.id,
            "name": q.name,
            "notes": q.notes,
            "category": q.category,
            "priority": q.priority,
            "xp": q.xp,
            "coins": q.coins,
            "recurrence": q.recurrence,
            "intervalHours": q.interval_hours,
            "notifyInterval": q.notify_interval,
            "pomodoro": q.pomodoro,
            "done": q.done,
            "createdAt": q.created_at,
            "completedAt": q.completed_at,
            "lastReset": q.last_reset,
            "lastResetWeek": q.last_reset_week,
            "wheelBonus": q.wheel_bonus,
            "subtasks": subtasks
        })
    state["quests"] = quests_list

    # 3. Daily Focus
    pinned_quest_ids = list(Quest.objects.filter(user_profile=profile, is_pinned=True).values_list('id', flat=True))
    state["dailyFocus"] = {
        "date": profile.last_active_date or "",
        "questIds": pinned_quest_ids
    }

    # 4. Goals
    goals_list = []
    for g in Goal.objects.filter(user_profile=profile):
        goals_list.append({
            "id": g.id,
            "name": g.name,
            "target": g.target,
            "current": g.current,
            "unit": g.unit,
            "color": g.color,
            "createdAt": g.created_at,
            "done": g.done
        })
    state["goals"] = goals_list

    # 5. Rewards
    rewards_list = []
    for r in Reward.objects.filter(user_profile=profile):
        rewards_list.append({
            "id": r.id,
            "emoji": r.emoji,
            "name": r.name,
            "cost": r.cost,
            "bought": r.bought
        })
    state["rewards"] = rewards_list

    # 6. Skills
    state["skills"] = list(Skill.objects.filter(user_profile=profile).values_list('skill_id', flat=True))

    # 7. History
    history_list = []
    for h in HistoryLog.objects.filter(user_profile=profile).order_by('ts'):
        history_list.append({
            "id": h.id,
            "type": h.log_type,
            "text": h.text,
            "xp": h.xp,
            "coins": h.coins,
            "ts": h.ts
        })
    state["history"] = history_list

    # 8. Brain Dump
    bd_list = []
    for bd in BrainDump.objects.filter(user_profile=profile).order_by('ts'):
        bd_list.append({
            "id": bd.id,
            "text": bd.text,
            "ts": bd.ts
        })
    state["brainDump"] = bd_list

    # 9. Activity Log
    activity_dict = {}
    for a in ActivityLog.objects.filter(user_profile=profile):
        activity_dict[a.date] = {
            "xp": a.xp,
            "completed": a.completed,
            "focusMin": a.focus_min
        }
    state["activity"] = activity_dict

    # 10. Weekly Boss
    boss = WeeklyBoss.objects.filter(user_profile=profile).first()
    if boss:
        state["weeklyBoss"] = {
            "name": boss.name,
            "hp": boss.hp,
            "maxHp": boss.max_hp,
            "weekId": boss.week_id,
            "defeated": boss.defeated,
            "reward": {
                "xp": boss.reward_xp,
                "coins": boss.reward_coins
            }
        }
    else:
        state["weeklyBoss"] = None

    return state


def _save_unified_state(profile, state):
    # 1. Update Profile & Stats
    p_data = state.get("profile", {})
    profile.name = p_data.get("name", profile.name)
    profile.onboarded = p_data.get("onboarded", profile.onboarded)
    profile.created_at = p_data.get("createdAt", profile.created_at)
    profile.avatar = p_data.get("avatar", profile.avatar)
    profile.avatar_custom = p_data.get("avatarCustom", profile.avatar_custom)

    st_data = state.get("stats", {})
    profile.total_xp = st_data.get("totalXp", profile.total_xp)
    profile.level = st_data.get("level", profile.level)
    profile.xp = st_data.get("xp", profile.xp)
    profile.skill_points = st_data.get("skillPoints", profile.skill_points)
    profile.coins = st_data.get("coins", profile.coins)
    profile.hp = st_data.get("hp", profile.hp)
    profile.streak = st_data.get("streak", profile.streak)
    profile.best_streak = st_data.get("bestStreak", profile.best_streak)
    profile.last_active_date = st_data.get("lastActiveDate", profile.last_active_date)
    profile.total_focus_min = st_data.get("totalFocusMin", profile.total_focus_min)
    profile.total_completed = st_data.get("totalCompleted", profile.total_completed)

    set_data = state.get("settings", {})
    profile.sound = set_data.get("sound", profile.sound)
    profile.notifications = set_data.get("notifications", profile.notifications)
    profile.setting_pomodoro = set_data.get("pomodoro", profile.setting_pomodoro)
    profile.setting_break_min = set_data.get("breakMin", profile.setting_break_min)
    profile.setting_accent = set_data.get("accent", profile.setting_accent)

    en_data = state.get("energy", {})
    profile.energy_date = en_data.get("date", profile.energy_date)
    profile.energy_level = en_data.get("level", profile.energy_level)

    lb_data = state.get("lootBoxes", {})
    profile.loot_boxes_pending = lb_data.get("pending", profile.loot_boxes_pending)
    profile.loot_boxes_completed_since = lb_data.get("completedSince", profile.loot_boxes_completed_since)
    profile.save()

    # 2. Sync Quests
    # Keep track of active IDs to prune deleted quests
    received_quest_ids = []
    quests_data = state.get("quests", [])
    
    # Check if quest IDs are pinned in dailyFocus
    df_data = state.get("dailyFocus", {})
    pinned_ids = df_data.get("questIds", [])

    for q_data in quests_data:
        q_id = q_data.get("id")
        received_quest_ids.append(q_id)
        
        quest, _ = Quest.objects.update_or_create(
            id=q_id,
            defaults={
                'user_profile': profile,
                'name': q_data.get("name"),
                'notes': q_data.get("notes", ""),
                'category': q_data.get("category"),
                'priority': q_data.get("priority"),
                'xp': q_data.get("xp"),
                'coins': q_data.get("coins"),
                'recurrence': q_data.get("recurrence"),
                'interval_hours': q_data.get("intervalHours"),
                'notify_interval': q_data.get("notifyInterval", False),
                'pomodoro': q_data.get("pomodoro", 25),
                'done': q_data.get("done", False),
                'created_at': q_data.get("createdAt"),
                'completed_at': q_data.get("completedAt"),
                'last_reset': q_data.get("lastReset", ""),
                'last_reset_week': q_data.get("lastResetWeek", ""),
                'wheel_bonus': q_data.get("wheelBonus", False),
                'is_pinned': q_id in pinned_ids
            }
        )

        # Sync subtasks for this quest
        subtasks_data = q_data.get("subtasks", [])
        received_subtask_ids = []
        for s_data in subtasks_data:
            s_id = s_data.get("id")
            received_subtask_ids.append(s_id)
            Subtask.objects.update_or_create(
                id=s_id,
                defaults={
                    'quest': quest,
                    'text': s_data.get("text"),
                    'done': s_data.get("done", False)
                }
            )
        # Prune deleted subtasks
        Subtask.objects.filter(quest=quest).exclude(id__in=received_subtask_ids).delete()

    # Prune deleted quests
    Quest.objects.filter(user_profile=profile).exclude(id__in=received_quest_ids).delete()

    # 3. Sync Goals
    received_goal_ids = []
    for g_data in state.get("goals", []):
        g_id = g_data.get("id")
        received_goal_ids.append(g_id)
        Goal.objects.update_or_create(
            id=g_id,
            defaults={
                'user_profile': profile,
                'name': g_data.get("name"),
                'target': g_data.get("target"),
                'current': g_data.get("current", 0.0),
                'unit': g_data.get("unit"),
                'color': g_data.get("color"),
                'created_at': g_data.get("createdAt"),
                'done': g_data.get("done", False)
            }
        )
    Goal.objects.filter(user_profile=profile).exclude(id__in=received_goal_ids).delete()

    # 4. Sync Rewards
    received_reward_ids = []
    for r_data in state.get("rewards", []):
        r_id = r_data.get("id")
        received_reward_ids.append(r_id)
        Reward.objects.update_or_create(
            id=r_id,
            defaults={
                'user_profile': profile,
                'emoji': r_data.get("emoji", "🎁"),
                'name': r_data.get("name"),
                'cost': r_data.get("cost"),
                'bought': r_data.get("bought", 0)
            }
        )
    Reward.objects.filter(user_profile=profile).exclude(id__in=received_reward_ids).delete()

    # 5. Sync Skills
    Skill.objects.filter(user_profile=profile).delete()
    for s_id in state.get("skills", []):
        Skill.objects.create(user_profile=profile, skill_id=s_id)

    # 6. Sync History
    received_history_ids = []
    for h_data in state.get("history", []):
        h_id = h_data.get("id")
        received_history_ids.append(h_id)
        HistoryLog.objects.update_or_create(
            id=h_id,
            defaults={
                'user_profile': profile,
                'log_type': h_data.get("type"),
                'text': h_data.get("text"),
                'xp': h_data.get("xp", 0),
                'coins': h_data.get("coins", 0),
                'ts': h_data.get("ts")
            }
        )
    HistoryLog.objects.filter(user_profile=profile).exclude(id__in=received_history_ids).delete()

    # 7. Sync Brain Dumps
    received_bd_ids = []
    for bd_data in state.get("brainDump", []):
        bd_id = bd_data.get("id")
        received_bd_ids.append(bd_id)
        BrainDump.objects.update_or_create(
            id=bd_id,
            defaults={
                'user_profile': profile,
                'text': bd_data.get("text"),
                'ts': bd_data.get("ts")
            }
        )
    BrainDump.objects.filter(user_profile=profile).exclude(id__in=received_bd_ids).delete()

    # 8. Sync Activity Logs
    received_dates = []
    activity_data = state.get("activity", {})
    for date_str, act_data in activity_data.items():
        received_dates.append(date_str)
        ActivityLog.objects.update_or_create(
            user_profile=profile,
            date=date_str,
            defaults={
                'xp': act_data.get("xp", 0),
                'completed': act_data.get("completed", 0),
                'focus_min': act_data.get("focusMin", 0)
            }
        )
    ActivityLog.objects.filter(user_profile=profile).exclude(date__in=received_dates).delete()

    # 9. Sync Weekly Boss
    boss_data = state.get("weeklyBoss")
    if boss_data:
        WeeklyBoss.objects.update_or_create(
            user_profile=profile,
            defaults={
                'name': boss_data.get("name"),
                'hp': boss_data.get("hp"),
                'max_hp': boss_data.get("maxHp"),
                'week_id': boss_data.get("weekId"),
                'defeated': boss_data.get("defeated", False),
                'reward_xp': boss_data.get("reward", {}).get("xp", 0),
                'reward_coins': boss_data.get("reward", {}).get("coins", 0)
            }
        )
    else:
        WeeklyBoss.objects.filter(user_profile=profile).delete()
