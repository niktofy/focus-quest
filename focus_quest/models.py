from django.db import models

class UserProfile(models.Model):
    name = models.CharField(max_length=150, default="Player")
    onboarded = models.BooleanField(default=False)
    created_at = models.BigIntegerField(default=0)
    
    # Stats
    total_xp = models.IntegerField(default=0)
    level = models.IntegerField(default=1)
    xp = models.IntegerField(default=0)
    skill_points = models.IntegerField(default=0)
    coins = models.IntegerField(default=0)
    hp = models.IntegerField(default=100)
    streak = models.IntegerField(default=0)
    best_streak = models.IntegerField(default=0)
    last_active_date = models.CharField(max_length=20, null=True, blank=True)
    total_focus_min = models.IntegerField(default=0)
    total_completed = models.IntegerField(default=0)
    
    # Settings
    sound = models.BooleanField(default=True)
    notifications = models.BooleanField(default=True)
    setting_pomodoro = models.IntegerField(default=25)
    setting_break_min = models.IntegerField(default=5)
    setting_accent = models.CharField(max_length=7, default="#22c55e")
    
    # Avatar
    avatar = models.CharField(max_length=50, null=True, blank=True)
    avatar_custom = models.TextField(null=True, blank=True)  # base64 data URL

    # Daily Energy
    energy_date = models.CharField(max_length=20, null=True, blank=True)
    energy_level = models.CharField(max_length=20, null=True, blank=True)
    
    # Loot boxes
    loot_boxes_pending = models.IntegerField(default=0)
    loot_boxes_completed_since = models.IntegerField(default=0)

    def __str__(self):
        return f"{self.name} (Lvl {self.level})"


class Quest(models.Model):
    user_profile = models.ForeignKey(UserProfile, on_delete=models.CASCADE, related_name="quests")
    id = models.CharField(max_length=50, primary_key=True) # preserve string IDs
    name = models.CharField(max_length=300)
    notes = models.TextField(blank=True, default="")
    category = models.CharField(max_length=100, default="portfolio")
    priority = models.CharField(max_length=20, default="normal")
    xp = models.IntegerField(default=30)
    coins = models.IntegerField(default=12)
    recurrence = models.CharField(max_length=50, default="none")
    interval_hours = models.IntegerField(null=True, blank=True)
    notify_interval = models.BooleanField(default=False)
    pomodoro = models.IntegerField(default=25)
    done = models.BooleanField(default=False)
    created_at = models.BigIntegerField()
    completed_at = models.BigIntegerField(null=True, blank=True)
    last_reset = models.CharField(max_length=20, blank=True, default="")
    last_reset_week = models.CharField(max_length=20, blank=True, default="")
    wheel_bonus = models.BooleanField(default=False)
    is_pinned = models.BooleanField(default=False) # tracks daily focus

    def __str__(self):
        return self.name


class Subtask(models.Model):
    quest = models.ForeignKey(Quest, on_delete=models.CASCADE, related_name="subtasks")
    id = models.CharField(max_length=50, primary_key=True)
    text = models.CharField(max_length=300)
    done = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.text} ({'Done' if self.done else 'Todo'})"


class Goal(models.Model):
    user_profile = models.ForeignKey(UserProfile, on_delete=models.CASCADE, related_name="goals")
    id = models.CharField(max_length=50, primary_key=True)
    name = models.CharField(max_length=300)
    target = models.FloatField()
    current = models.FloatField(default=0.0)
    unit = models.CharField(max_length=50, default="MDL")
    color = models.CharField(max_length=7, default="#22c55e")
    created_at = models.BigIntegerField()
    done = models.BooleanField(default=False)

    def __str__(self):
        return self.name


class Reward(models.Model):
    user_profile = models.ForeignKey(UserProfile, on_delete=models.CASCADE, related_name="rewards")
    id = models.CharField(max_length=50, primary_key=True)
    emoji = models.CharField(max_length=10, default="🎁")
    name = models.CharField(max_length=300)
    cost = models.IntegerField()
    bought = models.IntegerField(default=0)

    def __str__(self):
        return self.name


class Skill(models.Model):
    user_profile = models.ForeignKey(UserProfile, on_delete=models.CASCADE, related_name="skills")
    skill_id = models.CharField(max_length=100)

    class Meta:
        unique_together = ('user_profile', 'skill_id')

    def __str__(self):
        return self.skill_id


class ActivityLog(models.Model):
    user_profile = models.ForeignKey(UserProfile, on_delete=models.CASCADE, related_name="activities")
    date = models.CharField(max_length=20) # YYYY-MM-DD
    xp = models.IntegerField(default=0)
    completed = models.IntegerField(default=0)
    focus_min = models.IntegerField(default=0)

    class Meta:
        unique_together = ('user_profile', 'date')

    def __str__(self):
        return f"{self.date}: {self.xp} XP"


class HistoryLog(models.Model):
    user_profile = models.ForeignKey(UserProfile, on_delete=models.CASCADE, related_name="histories")
    id = models.CharField(max_length=50, primary_key=True)
    log_type = models.CharField(max_length=50) # e.g. quest, loot, skill
    text = models.CharField(max_length=500)
    xp = models.IntegerField(default=0)
    coins = models.IntegerField(default=0)
    ts = models.BigIntegerField()

    def __str__(self):
        return self.text


class BrainDump(models.Model):
    user_profile = models.ForeignKey(UserProfile, on_delete=models.CASCADE, related_name="braindumps")
    id = models.CharField(max_length=50, primary_key=True)
    text = models.TextField()
    ts = models.BigIntegerField()

    def __str__(self):
        return self.text[:50]


class WeeklyBoss(models.Model):
    user_profile = models.ForeignKey(UserProfile, on_delete=models.CASCADE, related_name="bosses")
    name = models.CharField(max_length=100)
    hp = models.IntegerField()
    max_hp = models.IntegerField()
    week_id = models.CharField(max_length=20)
    defeated = models.BooleanField(default=False)
    reward_xp = models.IntegerField()
    reward_coins = models.IntegerField()

    def __str__(self):
        return f"{self.name} ({self.hp}/{self.max_hp})"
