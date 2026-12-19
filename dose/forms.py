from django import forms
from django.contrib.auth.forms import UserCreationForm
from django.utils import timezone

from .models import Dose, Reply, Topic


class RegisterForm(UserCreationForm):
    code = forms.CharField(label="邀请码", required=False, max_length=64)


class TopicForm(forms.ModelForm):
    class Meta:
        model = Topic
        fields = ("title", "body")


class ReplyForm(forms.ModelForm):
    class Meta:
        model = Reply
        fields = ("body",)
        widgets = {"body": forms.Textarea(attrs={"rows": 4})}


class DoseForm(forms.ModelForm):
    class Meta:
        model = Dose
        fields = ("medicine", "route", "meal", "amount", "unit", "taken_at", "note")
        widgets = {"meal": forms.RadioSelect(), "taken_at": forms.DateTimeInput(format="%Y-%m-%dT%H:%M", attrs={"type": "datetime-local"})}

    def clean_taken_at(self):
        value = self.cleaned_data["taken_at"]
        if value > timezone.now():
            raise forms.ValidationError("请输入已经发生的用药时间。")
        return value
