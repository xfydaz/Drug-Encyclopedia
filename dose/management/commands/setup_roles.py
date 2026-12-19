from django.contrib.auth.models import Group, Permission
from django.core.management.base import BaseCommand
from django.db import transaction


class Command(BaseCommand):
    help = "仅创建缺失的后台角色，保留已有设置"

    @transaction.atomic
    def handle(self, **options):
        roles = {
            "百科编辑": {"article": "view add change", "category": "view add change", "tag": "view add change"},
            "社区版主": {"topic": "view change", "reply": "view change"},
            "邀请管理员": {"invitation": "view add change"},
            "内容审阅员": {"article": "view", "category": "view", "tag": "view"},
        }
        for name, rules in roles.items():
            group, created = Group.objects.get_or_create(name=name)
            if created:
                for model, actions in rules.items():
                    for action in actions.split():
                        group.permissions.add(Permission.objects.get(
                            content_type__app_label="dose", codename=f"{action}_{model}"))
