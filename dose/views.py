from urllib.parse import urlencode

from django.contrib import messages
from django.contrib.auth import login
from django.contrib.auth.decorators import login_required
from django.core.paginator import Paginator
from django.db import transaction
from django.db.models import F, Q
from django.db.models import Count
from django.db.models.functions import ExtractYear
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone
from django.utils.safestring import mark_safe
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_POST
from markdown_it import MarkdownIt

from .forms import DoseForm, RegisterForm, ReplyForm, TopicForm
from .models import ArticleSettings, Article, Category, Tag, Dose, Invitation, RegistrationPolicy, Topic

markdown = MarkdownIt("commonmark", {"html": False}).enable("table")


def paginate(request, queryset):
    return Paginator(queryset, 20).get_page(request.GET.get("page"))


def home(request):
    query = request.GET.get("q", "").strip()[:120]
    articles = Article.objects.filter(published=True)
    sections = {"drugs": "药物数据库", "chemistry": "化学物质", "mechanism": "药理机制"}
    section = request.GET.get("section", "")
    if section == "drugs":
        articles = articles.filter(tags__name="药物简介")
    elif section == "chemistry":
        articles = articles.exclude(cas="", formula="")
    elif section == "mechanism":
        articles = articles.exclude(mechanism="")
    else:
        section = ""
    if query:
        articles = articles.filter(Q(title__icontains=query) | Q(summary__icontains=query) | Q(aliases__icontains=query) |
                                   Q(slug__icontains=query) | Q(cas__icontains=query) |
                                   Q(formula__icontains=query.translate(str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789"))) |
                                   Q(mechanism__icontains=query))
    category = request.GET.get("category", "")[:60]
    tag = request.GET.get("tag", "")[:40]
    if category:
        articles = articles.filter(category__name=category)
    if tag:
        articles = articles.filter(tags__name=tag)
    counts = dict(articles.order_by().values_list(ExtractYear("updated_at")).annotate(Count("pk")))
    articles = articles.select_related("category").prefetch_related("tags").order_by("-updated_at", "-pk")
    page = paginate(request, articles)
    for entry in page:
        entry.text_size = sum(len(child.content.strip()) for token in markdown.parse(entry.body) if token.type == 'inline' for child in token.children or [] if child.type in ('text','code_inline'))
        entry.year = timezone.localtime(entry.updated_at).year
        entry.year_total = counts.get(entry.year, 0)
    return render(request, "dose/home.html", {
        "section": section, "heading": sections.get(section, "文章归档"),
        "page": page, "q": query, "category": category, "tag": tag,
        "categories": Category.objects.filter(article__published=True).distinct(),
        "tags": Tag.objects.filter(article__published=True).distinct(),
    })


def article(request, slug):
    entry = get_object_or_404(Article, slug=slug, published=True)
    config = ArticleSettings.objects.filter(pk=1).first() or ArticleSettings()
    others = Article.objects.filter(published=True).exclude(pk=entry.pk)
    tokens = markdown.parse(entry.body)
    toc = []
    size = 0
    for index, token in enumerate(tokens):
        if token.type == "heading_open":
            anchor = f"section-{len(toc) + 1}"
            token.attrSet("id", anchor)
            toc.append((anchor, tokens[index + 1].content, token.tag))
        if token.type == "inline":
            size += sum(len("".join(child.content.split())) for child in token.children or []
                        if child.type in ("text", "code_inline"))
    context = {
        "toc": toc, "wordcount": size, "minutes": max(1, (size + 399) // 400),
        "announcement": mark_safe(markdown.render(config.announcement)),
        "public_tags": Tag.objects.filter(article__published=True).distinct()[:24],
        "entry": entry, "config": config, "url": request.build_absolute_uri(request.path),
        "html": mark_safe(markdown.renderer.render(tokens, markdown.options, {})),
        "notice": mark_safe(markdown.render(config.disclaimer)),
        "contact": mark_safe(markdown.render(config.contact)),
    }
    if config.navigation:
        context["previous"] = others.filter(pk__lt=entry.pk).order_by("-pk").first()
        context["following"] = others.filter(pk__gt=entry.pk).order_by("pk").first()
    if config.related:
        matches = Q(tags__in=entry.tags.exclude(name="药物简介"))
        if entry.category_id:
            matches |= Q(category_id=entry.category_id)
        chosen = list(entry.references.filter(published=True).exclude(pk=entry.pk)[:5])
        context["related"] = chosen + list(others.filter(matches).exclude(pk__in=[a.pk for a in chosen]).distinct()[:5-len(chosen)])
        if not context["related"]:
            context["related"] = list(others.filter(tags__in=entry.tags.all()).distinct()[:2])
    if config.random:
        remaining = others.exclude(pk__in=[a.pk for a in context.get("related", [])])
        context["random_articles"] = remaining.order_by("?")[:5]
    return render(request, "dose/article.html", context)


def forum(request):
    topics = Topic.objects.filter(hidden=False).select_related("author")
    return render(request, "dose/forum.html", {"page": paginate(request, topics)})


@login_required
def new_topic(request):
    form = TopicForm(request.POST if request.method == "POST" else None)
    if form.is_valid():
        item = form.save(commit=False)
        item.author = request.user
        item.save()
        return redirect("topic", pk=item.pk)
    return render(request, "dose/form.html", {"form": form, "heading": "发布讨论", "action": "发布讨论"})


def topic(request, pk):
    item = get_object_or_404(Topic.objects.select_related("author"), pk=pk, hidden=False)
    form = ReplyForm(request.POST if request.method == "POST" else None)
    if request.method == "POST":
        if not request.user.is_authenticated:
            from django.contrib.auth.views import redirect_to_login
            return redirect_to_login(request.path)
        if form.is_valid():
            reply = form.save(commit=False)
            reply.topic = item
            reply.author = request.user
            reply.save()
            return redirect("topic", pk=pk)
    replies = item.replies.filter(hidden=False).select_related("author")
    return render(request, "dose/topic.html", {"item": item, "page": paginate(request, replies), "form": form})


@never_cache
def register(request):
    if request.user.is_authenticated:
        return redirect("home")
    policy = RegistrationPolicy.current()
    form = RegisterForm(request.POST if request.method == "POST" else None)
    form.fields["code"].required = policy.invite_required
    if form.is_valid():
        with transaction.atomic():
            code = form.cleaned_data["code"]
            required = RegistrationPolicy.current().invite_required
            if required or code:
                used = Invitation.available().filter(code=code).update(uses=F("uses") + 1)
                if used != 1:
                    form.add_error("code", "邀请码无效、已过期或没有剩余使用次数。")
            if not form.errors:
                if form._meta.model.objects.filter(username=form.cleaned_data["username"]).exists():
                    form.add_error("username", "该用户名已被使用。")
                    transaction.set_rollback(True)
                else:
                    user = form.save()
        if not form.errors:
            login(request, user)
            return redirect("home")
    return render(request, "dose/register.html", {"form": form, "required": policy.invite_required})


@never_cache
@login_required
def records(request):
    entries = Dose.objects.filter(user=request.user)
    form = DoseForm(request.POST if request.method == "POST" else None,
                    initial={"taken_at": timezone.localtime().replace(second=0, microsecond=0)})
    if form.is_valid():
        entry = form.save(commit=False)
        entry.user = request.user
        entry.save()
        messages.success(request, "已保存用药记录。")
        return redirect("/records/?" + urlencode({"medicine": entry.medicine, "unit": entry.unit}))
    choices = list(entries.order_by("medicine", "unit").values_list("medicine", "unit").distinct())
    selected = choices[0] if choices else None
    requested = (request.GET.get("medicine"), request.GET.get("unit"))
    if requested in choices:
        selected = requested
    points = []
    if selected:
        series = entries.filter(medicine=selected[0], unit=selected[1])
        for entry in reversed(list(series[:90])):
            points.append({"time": entry.taken_at.isoformat(), "amount": float(entry.amount)})
    demo = [
        {"time": f"2025-06-{day:02d}T{hour}:00+08:00", "amount": amount,
         "label": f"06-{day:02d} {hour}", "meal": meal}
        for day, hour, amount, meal in (
            (1, "08:12", 2, "已进食"), (2, "09:05", 1, "未记录"),
            (3, "08:40", 2, "空腹"), (5, "10:16", 2, "已进食"),
            (6, "09:22", 1, "已进食"),
        )
    ]
    return render(request, "dose/records.html", {
        "demo": demo,
        "form": form, "page": paginate(request, entries), "choices": choices, "selected": selected,
        "library": Article.objects.filter(published=True, tags__name="药物简介").select_related("category"),
        "recent": [{"name": d.medicine, "unit": d.unit, "time": d.taken_at.isoformat(),
                    "amount": float(d.amount)} for d in entries[:90]],
        "points": points, "zone": timezone.get_current_timezone_name(),
    })


@never_cache
@login_required
@require_POST
def delete_record(request, pk):
    get_object_or_404(Dose, pk=pk, user=request.user).delete()
    messages.success(request, "已删除用药记录。")
    return redirect("records")

