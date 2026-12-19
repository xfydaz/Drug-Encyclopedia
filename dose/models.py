import secrets

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone


def invite_code():
    return secrets.token_urlsafe(24)


class Category(models.Model):
    name = models.CharField("分类名称", max_length=60, unique=True)

    class Meta:
        ordering = ["name"]
        verbose_name = verbose_name_plural = "文章分类"

    def __str__(self):
        return self.name


class Tag(models.Model):
    name = models.CharField("标签名称", max_length=40, unique=True)

    class Meta:
        ordering = ["name"]
        verbose_name = verbose_name_plural = "文章标签"

    def __str__(self):
        return self.name


class ArticleSettings(models.Model):
    site_intro = models.CharField("站点介绍", max_length=200, default="查阅药物资料，浏览分类与讨论。", blank=True)
    announcement = models.TextField("文章侧栏公告（支持 Markdown，留空隐藏）", default="百科已支持按药名、CAS 号和分子式检索。", blank=True)
    disclaimer = models.TextField("免责声明（支持 Markdown）", blank=True,
        default="本文供学习与查阅，不能替代医生或药师的个体化建议。请勿仅凭文章内容自行开始、调整或停止用药。")
    contact = models.TextField("联系方式与纠错说明（支持 Markdown）", blank=True)
    credit = models.CharField("默认署名", max_length=100, blank=True)
    license_name = models.CharField("许可协议名称", max_length=120, blank=True)
    license_url = models.URLField("许可协议链接", blank=True)
    show_info = models.BooleanField("显示文章信息与更新时间", default=True)
    navigation = models.BooleanField("显示上一篇和下一篇", default=True)
    related = models.BooleanField("显示相关文章", default=True)
    random = models.BooleanField("显示随机文章", default=True)

    class Meta:
        verbose_name = verbose_name_plural = "文章页设置"

    def __str__(self):
        return "全站文章页设置"


class Article(models.Model):
    credit = models.CharField("文章署名（可覆盖默认值）", max_length=100, blank=True)
    published_on = models.DateField("发布日期", null=True, blank=True)
    cas = models.CharField("CAS 登记号", max_length=30, blank=True)
    formula = models.CharField("分子式", max_length=80, blank=True)
    mechanism = models.TextField("药理机制", blank=True)
    source = models.URLField("参考资料链接", blank=True)
    source_label = models.CharField("资料名称", max_length=150, blank=True)

    def save(self, *args, **kwargs):
        if self.published and not self.published_on:
            self.published_on = timezone.localdate()
        super().save(*args, **kwargs)

    aliases = models.CharField("英文名及别名", max_length=300, blank=True)
    category = models.ForeignKey(Category, verbose_name="分类", blank=True, null=True,
                                 on_delete=models.SET_NULL)
    tags = models.ManyToManyField(Tag, verbose_name="标签", blank=True)
    title = models.CharField("标题", max_length=160)
    slug = models.SlugField("网址标识", max_length=100, unique=True)
    summary = models.CharField("摘要", max_length=280, blank=True)
    cover = models.UUIDField("封面图片", null=True, blank=True)
    references = models.ManyToManyField("self", symmetrical=False, blank=True, verbose_name="关联百科")
    body = models.TextField("正文（Markdown）", max_length=100_000)
    published = models.BooleanField("公开发布", default=False)
    updated_at = models.DateTimeField("最近编辑", auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        verbose_name = "百科文章"
        verbose_name_plural = "百科文章"

    def __str__(self):
        return self.title


class Topic(models.Model):
    author = models.ForeignKey(settings.AUTH_USER_MODEL, verbose_name="作者", on_delete=models.PROTECT)
    title = models.CharField("标题", max_length=160)
    body = models.TextField("内容", max_length=10_000)
    created_at = models.DateTimeField("发布时间", auto_now_add=True)
    hidden = models.BooleanField("隐藏", default=False)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = verbose_name_plural = "讨论主题"

    def __str__(self):
        return self.title


class Reply(models.Model):
    topic = models.ForeignKey(Topic, verbose_name="所属主题", on_delete=models.CASCADE, related_name="replies")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, verbose_name="作者", on_delete=models.PROTECT)
    body = models.TextField("回复内容", max_length=5000)
    created_at = models.DateTimeField("发布时间", auto_now_add=True)
    hidden = models.BooleanField("隐藏", default=False)

    class Meta:
        ordering = ["created_at"]
        verbose_name = verbose_name_plural = "讨论回复"

    def __str__(self):
        return self.body[:36]


class Dose(models.Model):
    route = models.CharField("给药途径", max_length=16, blank=True,
                            choices=[(v, v) for v in ("口服", "外用", "吸入", "注射", "其他")])
    meal = models.CharField("进食状态", max_length=8, blank=True,
                           choices=[("", "未记录"), ("空腹", "空腹"), ("已进食", "已进食")])
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    medicine = models.CharField("药物名称", max_length=120)
    amount = models.DecimalField("剂量", max_digits=10, decimal_places=3, validators=[MinValueValidator(0.001)])
    unit = models.CharField("单位", max_length=10, choices=[
        ("mg", "mg"), ("g", "g"), ("μg", "μg"), ("mL", "mL"),
        ("片", "片"), ("粒", "粒"), ("滴", "滴"), ("IU", "IU"),
    ])
    taken_at = models.DateTimeField("用药时间")
    note = models.CharField("备注（可选）", max_length=500, blank=True)

    class Meta:
        ordering = ["-taken_at", "-pk"]
        indexes = [models.Index(fields=["user", "medicine", "unit", "taken_at"])]


class RegistrationPolicy(models.Model):
    invite_required = models.BooleanField("仅允许持邀请码注册", default=True)

    @classmethod
    def current(cls):
        return cls.objects.filter(pk=1).first() or cls(pk=1)

    class Meta:
        verbose_name = verbose_name_plural = "注册设置"

    def __str__(self):
        return "仅限邀请" if self.invite_required else "开放注册"


class Invitation(models.Model):
    code = models.CharField("邀请码", max_length=64, unique=True, default=invite_code, editable=False)
    active = models.BooleanField("可用", default=True)
    max_uses = models.PositiveIntegerField("最多使用次数", default=1, validators=[MinValueValidator(1)])
    uses = models.PositiveIntegerField("已使用次数", default=0, editable=False)
    expires_at = models.DateTimeField("过期时间", blank=True, null=True)

    @classmethod
    def available(cls):
        return cls.objects.filter(active=True, uses__lt=models.F("max_uses")).filter(
            models.Q(expires_at__isnull=True) | models.Q(expires_at__gt=timezone.now())
        )

    class Meta:
        verbose_name = verbose_name_plural = "邀请码"

    def __str__(self):
        return self.code
