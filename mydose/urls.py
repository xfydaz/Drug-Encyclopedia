from django.contrib import admin
from django.contrib.auth import views as auth
from django.urls import path

from dose import views

from dose import images

urlpatterns = [
    path("editor/upload/", images.upload),
    path("editor/preview/", images.preview),
    path("illustrations/<uuid:key>/", images.illustration),
    path("", views.home, name="home"),
    path("wiki/<slug:slug>/", views.article, name="article"),
    path("forum/", views.forum, name="forum"),
    path("forum/new/", views.new_topic, name="new_topic"),
    path("forum/<int:pk>/", views.topic, name="topic"),
    path("records/", views.records, name="records"),
    path("records/<int:pk>/delete/", views.delete_record, name="delete_record"),
    path("register/", views.register, name="register"),
    path("login/", auth.LoginView.as_view(template_name="dose/login.html"), name="login"),
    path("logout/", auth.LogoutView.as_view(), name="logout"),
    path("password/", auth.PasswordChangeView.as_view(template_name="dose/password.html",
         success_url="/records/"), name="password_change"),
    path("admin/", admin.site.urls),
]
