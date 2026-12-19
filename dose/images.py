from io import BytesIO
from uuid import uuid4

from django.conf import settings
from django.http import FileResponse, Http404, JsonResponse
from django.views.decorators.http import require_POST
from PIL import Image, ImageOps, UnidentifiedImageError

from .views import markdown


def can_edit(user):
    return user.is_active and user.is_staff and (
        user.has_perm("dose.add_article") or user.has_perm("dose.change_article")
    )


@require_POST
def preview(request):
    if not can_edit(request.user):
        return JsonResponse({}, status=403)
    return JsonResponse({"html": markdown.render(request.POST.get("body", "")[:100000])})


@require_POST
def upload(request):
    if not can_edit(request.user):
        return JsonResponse({}, status=403)
    file = request.FILES.get("image")
    if not file or file.size > 1000000:
        return JsonResponse({"error": "图片过大，请选择较小的图片。"}, status=400)
    buffer = BytesIO()
    try:
        with Image.open(file, formats=["JPEG", "PNG", "WEBP"]) as image:
            if image.width * image.height > 12000000:
                raise ValueError
            picture = ImageOps.exif_transpose(image)
            picture.thumbnail((1800, 1800))
            picture.save(buffer, "WEBP", quality=86)
    except (ValueError, OSError, UnidentifiedImageError, Image.DecompressionBombError):
        return JsonResponse({"error": "图片无效，请使用 JPG、PNG 或 WebP。"}, status=400)
    key = uuid4()
    folder = settings.MEDIA_ROOT
    folder.mkdir(parents=True, exist_ok=True)
    (folder / f"{key}.webp").write_bytes(buffer.getvalue())
    return JsonResponse({"url": f"/illustrations/{key}/"})


def illustration(request, key):
    try:
        stream = (settings.MEDIA_ROOT / f"{key}.webp").open("rb")
    except FileNotFoundError:
        raise Http404
    return FileResponse(stream, content_type="image/webp")
