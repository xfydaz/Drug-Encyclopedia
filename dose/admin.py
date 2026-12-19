from django.contrib import admin

from .models import ArticleSettings, Article, Category, Tag, Invitation, RegistrationPolicy, Reply, Topic

admin.site.site_header = "管理后台"
admin.site.site_title = "药物百科管理"
admin.site.index_title = "管理概览"
admin.site.enable_nav_sidebar = True



@admin.register(ArticleSettings)
class SettingsAdmin(admin.ModelAdmin):
    def has_add_permission(self, request):
        return not ArticleSettings.objects.exists() and super().has_add_permission(request)

    def has_delete_permission(self, request, obj=None):
        return False

    def save_model(self, request, obj, form, change):
        obj.pk = 1
        super().save_model(request, obj, form, change)


@admin.register(Category, Tag)
class TaxonomyAdmin(admin.ModelAdmin):
    search_fields = ("name",)


from uuid import uuid4
from django import forms
from django.utils.text import slugify


class ArticleEditor(forms.ModelForm):
    slug = forms.SlugField(label="文章地址", max_length=100, required=False,
                          help_text="留空时自动生成，已有地址可保留。")

    class Meta:
        model = Article
        fields = "__all__"
        widgets = {"summary": forms.Textarea(attrs={"rows": 2}), "cover": forms.HiddenInput()}

    def clean_slug(self):
        value = self.cleaned_data["slug"]
        if value:
            return value
        base = slugify(self.cleaned_data.get("title", ""))[:75] or "article"
        return f"{base}-{uuid4().hex[:12]}"


@admin.register(Article)
class ArticleAdmin(admin.ModelAdmin):
    list_display = ("title", "category", "published", "updated_at")
    list_filter = ("published", "category", "tags")
    form = ArticleEditor
    autocomplete_fields = ("tags", "category", "references")
    fieldsets = (
        ("文章内容", {"fields": ("title", "slug", "category", "tags", "summary", "cover", "body", "references")}),
        ("分类与发布", {"fields": ("published", "published_on", "credit")}),
        ("药物资料", {"classes": ("collapse",), "fields": ("aliases", "cas", "formula", "mechanism")}),
        ("参考文献", {"classes": ("collapse",), "fields": ("source_label", "source")}),
    )
    search_fields = ("title", "summary")



@admin.register(Topic)
class TopicAdmin(admin.ModelAdmin):
    list_display = ("title", "author", "created_at", "hidden")
    list_filter = ("hidden",)
    search_fields = ("title", "body")


@admin.register(Reply)
class ReplyAdmin(admin.ModelAdmin):
    list_display = ("topic", "author", "created_at", "hidden")
    list_filter = ("hidden",)
    search_fields = ("body",)


@admin.register(Invitation)
class InvitationAdmin(admin.ModelAdmin):
    list_display = ("code", "active", "uses", "max_uses", "expires_at")
    readonly_fields = ("code", "uses")
    search_fields = ("code",)


@admin.register(RegistrationPolicy)
class RegistrationPolicyAdmin(admin.ModelAdmin):
    list_display = ("invite_required",)

    def has_add_permission(self, request):
        return super().has_add_permission(request) and not RegistrationPolicy.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False

    def save_model(self, request, obj, form, change):
        obj.pk = 1
        super().save_model(request, obj, form, change)

from django.contrib.admin.models import LogEntry
from django.contrib.auth.admin import GroupAdmin, UserAdmin
from django.contrib.auth.models import Group, User
from django import forms


class RestrictedAdmin:
    def has_module_permission(self, request):
        return request.user.is_superuser

    def get_model_perms(self, request):
        return super().get_model_perms(request) if request.user.is_superuser else {}

    def has_view_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_add_permission(self, request):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser


admin.site.unregister(Group)
admin.site.unregister(User)


@admin.register(Group)
class RoleAdmin(RestrictedAdmin, GroupAdmin):
    filter_horizontal = ()
    list_display = ("name", "members")

    @admin.display(description="成员人数")
    def members(self, obj):
        return obj.user_set.count()

    def formfield_for_manytomany(self, db_field, request, **kwargs):
        kwargs["widget"] = forms.CheckboxSelectMultiple
        field = super().formfield_for_manytomany(db_field, request, **kwargs)
        field.queryset = field.queryset.filter(content_type__app_label="dose").exclude(
            content_type__model="dose").select_related("content_type")
        field.label = "角色权限"
        field.label_from_instance = permission_label
        return field


def permission_label(permission):
    action = permission.codename.split("_")[0]
    verb = {"add": "新增", "change": "编辑", "view": "查看", "delete": "删除"}.get(action, action)
    return f"{permission.content_type.name} · {verb}"


@admin.register(User)
class AccountAdmin(RestrictedAdmin, UserAdmin):
    list_display = ("username", "is_active", "is_staff", "roles", "date_joined")
    filter_horizontal = ()
    fieldsets = (
        ("账号", {"fields": ("username", "password", "email")}),
        ("角色与登录", {"fields": ("is_active", "is_staff", "groups"),
                    "description": "勾选工作人员状态并选择角色后，用户可登录后台。取消有效状态会停用账号。"}),
        ("高级权限", {"classes": ("collapse",), "fields": ("is_superuser", "user_permissions")}),
        ("个人资料", {"classes": ("collapse",), "fields": ("first_name", "last_name", "last_login", "date_joined")}),
    )

    @admin.display(description="角色")
    def roles(self, obj):
        return "超级管理员" if obj.is_superuser else "、".join(obj.groups.values_list("name", flat=True)) or "未分配"

    def formfield_for_manytomany(self, db_field, request, **kwargs):
        kwargs["widget"] = forms.CheckboxSelectMultiple
        field = super().formfield_for_manytomany(db_field, request, **kwargs)
        if db_field.name == "groups":
            field.label = "角色"
        else:
            field.label_from_instance = permission_label
        return field


@admin.register(LogEntry)
class AuditAdmin(RestrictedAdmin, admin.ModelAdmin):
    list_display = ("action_time", "user", "operation", "object_repr")
    search_fields = ("object_repr", "user__username")
    list_filter = ("action_flag", "action_time")
    fields = ("action_time", "user", "operation", "object_repr", "changes")
    readonly_fields = fields

    @admin.display(description="操作")
    def operation(self, obj):
        return {1: "新增", 2: "编辑", 3: "删除"}.get(obj.action_flag, "其他")

    @admin.display(description="变更详情")
    def changes(self, obj):
        return obj.get_change_message()

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

