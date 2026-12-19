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


@admin.register(Article)
class ArticleAdmin(admin.ModelAdmin):
    list_display = ("title", "category", "published", "updated_at")
    list_filter = ("published", "category", "tags")
    filter_horizontal = ("tags",)
    search_fields = ("title", "summary")
    prepopulated_fields = {"slug": ("title",)}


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

