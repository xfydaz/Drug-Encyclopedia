from django.db import migrations
from django.utils import timezone


def initialize(apps, schema_editor):
    apps.get_model("dose", "ArticleSettings").objects.get_or_create(pk=1)
    articles = apps.get_model("dose", "Article").objects
    data = [
        ("memantine", "美金刚", "19982-08-2", "C12H21N", 4054, "美金刚拮抗 NMDA 型谷氨酸受体，调节与该受体有关的神经信号。"),
        ("amantadine", "金刚烷胺", "768-94-5", "C10H17N", 2130, "金刚烷胺具有较弱的 NMDA 受体拮抗作用。它缓解帕金森病症状的确切机制尚未完全明确。"),
        ("diphenhydramine", "苯海拉明", "58-73-1", "C17H21NO", 3100, "苯海拉明属于第一代抗组胺药，通过阻断组胺 H1 受体减轻过敏症状。"),
        ("pregabalin", "普瑞巴林", "148553-50-8", "C8H17NO2", 5486971, "普瑞巴林与电压门控钙通道的 α₂δ 亚基结合，影响神经递质释放。"),
    ]
    for slug, title, cas, formula, cid, mechanism in data:
        for entry in articles.filter(slug=slug, title=title):
            articles.filter(pk=entry.pk).update(
                cas=cas, formula=formula, mechanism=mechanism,
                source=f"https://pubchem.ncbi.nlm.nih.gov/compound/{cid}",
                source_label=f"PubChem · {slug.capitalize()} · CID {cid}",
                published_on=timezone.localdate(entry.updated_at) if entry.published else None,
            )


class Migration(migrations.Migration):
    dependencies = [("dose", "0005_articlesettings_article_cas_article_credit_and_more")]
    operations = [migrations.RunPython(initialize, migrations.RunPython.noop)]
