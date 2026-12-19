from django.contrib.auth.hashers import make_password
from django.db import migrations


def create_topics(apps, schema_editor):
    User = apps.get_model("auth", "User")
    Topic = apps.get_model("dose", "Topic")
    base = "MyDose站务"
    name = base
    index = 1
    while User.objects.filter(username=name).exists():
        index += 1
        name = f"{base}{index}"
    author = User.objects.create(username=name, password=make_password(None), is_active=False)
    for title, body in (
        ("百科纠错与补充", "发现药名、分类或正文有误时，欢迎在这里回复。请附上文章标题、需要修改的原句和可核对的来源，方便编辑定位。"),
        ("你想在百科里查到哪些药物？", "欢迎留下药物的通用名，以及希望了解的内容，例如剂型区别、药理术语或说明书如何阅读。已有条目也可以提出补充方向。"),
        ("第一次使用用药记录，从哪里开始？", "登录后打开「用药记录」，选择药名，按自己的实际记录填写时间、数量和单位。页面里的虚构示例可以用来熟悉曲线和表格。你的个人记录只在自己的账号中展示。"),
        ("手机端使用反馈", "如果遇到按钮被遮挡、图片无法上传或表格难以阅读，请留下页面名称、手机型号和操作步骤。截图前请遮住姓名、处方和其他个人信息。"),
    ):
        Topic.objects.create(author=author, title=title, body=body)


class Migration(migrations.Migration):
    dependencies = [("dose", "0009_remove_seeded_citations")]
    operations = [migrations.RunPython(create_topics, migrations.RunPython.noop)]
