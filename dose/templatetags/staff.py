from django import template

register = template.Library()
SECTIONS = (
    ("百科内容", ("Article", "Category", "Tag")),
    ("社区讨论", ("Topic", "Reply")),
    ("用户与权限", ("User", "Group", "LogEntry")),
    ("网站设置", ("ArticleSettings",)),
    ("注册管理", ("RegistrationPolicy", "Invitation")),
)


@register.simple_tag
def staff_sections(apps):
    models = {item["object_name"]: item for app in apps for item in app["models"]}
    for key, name in {"Group": "角色与权限", "LogEntry": "操作日志", "User": "用户管理"}.items():
        if key in models:
            models[key] = dict(models[key], name=name)
    for title, keys in SECTIONS:
        items = [models[key] for key in keys if key in models]
        if items:
            yield title, items

@register.simple_tag
def dashboard(request):
    from datetime import timedelta
    from django.utils import timezone
    from django.contrib.auth.models import User
    from django.db.models import Count
    from django.db.models.functions import TruncDate
    from dose.models import Article, Topic, Reply, Invitation

    user = request.user
    days = 30 if request.GET.get("days") == "30" else 7
    today = timezone.localdate()
    dates = [today - timedelta(days=i) for i in reversed(range(days))]
    metrics, charts = [], []

    def trend(label, model, field):
        rows = model.objects.filter(**{field + "__date__gte": dates[0]}).order_by()
        values = dict(rows.values_list(TruncDate(field)).annotate(Count("pk")))
        peak = max(values.values(), default=1)
        charts.append((label, sum(values.values()), [
            (day, values.get(day, 0), 100 * values.get(day, 0) / peak) for day in dates]))

    if user.has_perm("dose.view_article"):
        metrics.extend([("已发布文章", Article.objects.filter(published=True).count(), "dose/article/?published__exact=1"),
                        ("草稿", Article.objects.filter(published=False).count(), "dose/article/?published__exact=0")])
    if user.is_superuser:
        metrics.append(("注册用户", User.objects.count(), "auth/user/"))
        trend("新增用户", User, "date_joined")
    if user.has_perm("dose.view_topic"):
        metrics.append(("讨论主题", Topic.objects.count(), "dose/topic/"))
        trend("新增讨论", Topic, "created_at")
    if user.has_perm("dose.view_reply"):
        metrics.append(("讨论回复", Reply.objects.count(), "dose/reply/"))
    if user.has_perm("dose.view_invitation"):
        metrics.append(("可用邀请码", Invitation.available().count(), "dose/invitation/"))
    return {"metrics": metrics, "charts": charts, "days": days}
