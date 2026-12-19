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
