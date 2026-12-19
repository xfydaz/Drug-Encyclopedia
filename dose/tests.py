from django.test import TestCase
from .models import Article, Category, Tag


class ArchiveTests(TestCase):
    def test_archive(self):
        category = Category.objects.create(name="药理")
        tag = Tag.objects.create(name="A+B")
        for index in range(22):
            item = Article.objects.create(title=f"文章{index}", slug=str(index),
                                          published=index != 0, category=category)
            item.tags.add(tag)
        Article.objects.create(title="其它", slug="other", published=True)
        result = self.client.get("/", {"category": "药理", "tag": "A+B", "page": 2})
        self.assertContains(result, "21 篇文章")
        self.assertContains(result, "文章1</a>")
        self.assertNotContains(result, "文章0</a>")
        self.assertNotContains(result, "其它")
        self.assertContains(self.client.get("/wiki/1/"), "tag=A%2BB")
        self.assertContains(self.client.get("/", {"tag": "missing"}), "没有匹配")
