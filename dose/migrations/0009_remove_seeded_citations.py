from django.db import migrations


def remove_seeded_citations(apps, schema_editor):
    articles = apps.get_model("dose", "Article").objects
    references = {
        "memantine": ("Memantine", "a604006"), "amantadine": ("Amantadine", "a682064"),
        "diphenhydramine": ("Diphenhydramine", "a682539"), "pregabalin": ("Pregabalin", "a605045"),
    }
    for slug, (name, doc) in references.items():
        section = f"## 资料来源\n\n[美国国家医学图书馆 MedlinePlus · {name}](https://medlineplus.gov/druginfo/meds/{doc}.html)\n\n"
        for entry in articles.filter(slug=slug, body__contains=section):
            articles.filter(pk=entry.pk, body=entry.body).update(body=entry.body.replace(section, "", 1))


class Migration(migrations.Migration):
    dependencies = [("dose", "0008_article_cover_article_references_and_more")]
    operations = [migrations.RunPython(remove_seeded_citations, migrations.RunPython.noop)]
