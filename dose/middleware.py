from django.middleware.clickjacking import XFrameOptionsMiddleware


class EditorFrameMiddleware(XFrameOptionsMiddleware):
    def get_xframe_options_value(self, request, response):
        if request.path.startswith("/admin/"):
            return "SAMEORIGIN"
        return super().get_xframe_options_value(request, response)
