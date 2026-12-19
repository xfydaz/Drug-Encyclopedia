from django import template

register = template.Library()
SECTIONS = (
    ("百科内容", ("Article", "Category", "Tag")),
    ("社区讨论", ("Topic", "Reply")),
    ("用户与权限", ("User", "Group")),
    ("网站设置", ("ArticleSettings",)),
    ("注册管理", ("RegistrationPolicy", "Invitation")),
)


@register.simple_tag
def staff_sections(apps):
    models = {item["object_name"]: item for app in apps for item in app["models"]}
    for title, keys in SECTIONS:
        items = [models[key] for key in keys if key in models]
        if items:
            yield title, items
