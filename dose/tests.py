from django.test import TestCase, override_settings
from .models import Article, Category, Tag


@override_settings(SECURE_SSL_REDIRECT=False)
class ArchiveTests(TestCase):
    def test_archive(self):
        category = Category.objects.create(name="药理")
        tag = Tag.objects.create(name="A+B")
        for index in range(22):
            item = Article.objects.create(title=f"文章{index}", slug=str(index),
                                          published=index != 0, category=category)
            item.tags.add(tag)
        Article.objects.create(title="其它", slug="other", published=True)
        result = self.client.get("/", {"category": "药理", "tag": "A+B", "page": 2, "layout": "archive"})
        self.assertContains(result, "21 篇文章")
        self.assertContains(result, "文章1</a>")
        self.assertNotContains(result, "文章0</a>")
        self.assertNotContains(result, "其它")
        self.assertContains(self.client.get("/wiki/1/"), "tag=A%2BB")
        self.assertContains(self.client.get("/", {"tag": "missing"}), "没有匹配")


@override_settings(SECURE_SSL_REDIRECT=False)
class StaffTests(TestCase):
    def test_staff_navigation(self):
        from django.contrib.auth.models import User
        self.client.force_login(User.objects.create(username="staff", is_staff=True, is_superuser=True))
        for path in ("/admin/", "/admin/dose/article/", "/admin/dose/article/add/",
                     "/admin/auth/user/", "/admin/dose/registrationpolicy/"):
            response = self.client.get(path)
            self.assertContains(response, "管理导航")
            self.assertContains(response, "百科内容")
            self.assertContains(response, "staff.css")

    def test_recorder(self):
        from django.contrib.auth.models import User
        from .models import Dose
        self.client.force_login(User.objects.create(username="reader"))
        item = Article.objects.create(title="美金刚", slug="memantine", published=True)
        item.tags.add(Tag.objects.create(name="药物简介"))
        self.assertContains(self.client.get("/records/"), 'data-name="美金刚"')
        response = self.client.post("/records/", {"medicine": "美金刚", "amount": "2.5",
            "unit": "mg", "taken_at": "2025-01-01T10:00", "meal": "已进食", "route": "口服"}, follow=True)
        self.assertContains(response, "口服 / 已进食")
        self.assertEqual(response.context["selected"], ("美金刚", "mg"))
        self.assertEqual(Dose.objects.count(), 1)

    def test_library_and_footer(self):
        from .models import ArticleSettings
        entry = Article.objects.create(title="美金刚", slug="memantine", published=True,
                                       cas="19982-08-2", formula="C12H21N", mechanism="受体")
        Article.objects.create(title="未发布内容", slug="draft")
        for query in ("19982-08-2", "C₁₂H₂₁N", "memantine"):
            self.assertContains(self.client.get("/", {"section":"chemistry", "q":query}), entry.title)
        ArticleSettings.objects.update(contact="**联系编辑**")
        response = self.client.get("/wiki/memantine/")
        self.assertContains(response, "<strong>联系编辑</strong>")
        self.assertNotContains(response, "未发布内容")

