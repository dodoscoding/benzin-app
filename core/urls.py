from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.db import transaction, IntegrityError
from django.http import JsonResponse
from django.urls import path, include
from rest_framework import serializers, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.authtoken.views import ObtainAuthToken
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.routers import SimpleRouter
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from . import service
from .engine import estimate
from .models import Vehicle, Reading
from .providers import PROVIDERS


class Credentials(serializers.ModelSerializer):
    password = serializers.CharField(trim_whitespace=False, max_length=128, write_only=True)

    class Meta:
        model = User
        fields = ["username", "password"]

    def validate(self, attrs):
        validate_password(attrs["password"], User(username=attrs["username"]))
        return attrs


class Login(ObtainAuthToken):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AnonRateThrottle]


class Register(Login):
    serializer_class = Credentials

    def post(self, request):
        data = Credentials(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                user = User.objects.create_user(**data.validated_data)
                token = Token.objects.create(user=user)
        except IntegrityError as exc:
            raise serializers.ValidationError("Username unavailable.") from exc
        return Response({"token": token.key}, status=201)


class Logout(APIView):
    def post(self, request):
        request.auth.delete()
        return Response(status=204)


class VehicleData(serializers.ModelSerializer):
    class Meta:
        model = Vehicle
        fields = ["id", "name", "capacity_l", "l_per_100km", "level_l", "revision", "updated_at"]
        read_only_fields = ["revision", "updated_at"]

    def validate(self, attrs):
        try:
            estimate(attrs["capacity_l"], attrs["l_per_100km"], attrs["level_l"])
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc
        return attrs

    def create(self, validated_data):
        return service.register_vehicle(**validated_data)

    def to_representation(self, instance):
        result = super().to_representation(instance)
        fuel = estimate(instance.capacity_l, instance.l_per_100km, instance.level_l)
        result["estimated_percent"] = format(fuel.percent, ".2f")
        result["estimated_range_km"] = format(fuel.range_km, ".2f")
        return result


class ReadingData(serializers.ModelSerializer):
    class Meta:
        model = Reading
        exclude = ["vehicle"]


class Submission(serializers.Serializer):
    revision = serializers.IntegerField(min_value=0)
    provider = serializers.ChoiceField(choices=list(PROVIDERS), default="manual")
    payload = serializers.DictField()


class Vehicles(viewsets.ModelViewSet):
    http_method_names = ["get", "post", "delete", "head", "options"]
    serializer_class = VehicleData

    def get_queryset(self):
        return Vehicle.objects.filter(owner=self.request.user).order_by("id")

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @action(detail=True, methods=["get", "post"])
    def readings(self, request, pk=None):
        vehicle = self.get_object()
        if request.method == "GET":
            page = self.paginate_queryset(vehicle.readings.order_by("-revision"))
            return self.get_paginated_response(ReadingData(page, many=True).data)
        data = Submission(data=request.data)
        data.is_valid(raise_exception=True)
        updated = service.record(vehicle, **data.validated_data)
        return Response(VehicleData(updated).data, status=201)


router = SimpleRouter()
router.register("vehicles", Vehicles, basename="vehicle")
urlpatterns = [
    path("health/", lambda request: JsonResponse({"status": "ok"})),
    path("api/v1/auth/register/", Register.as_view()),
    path("api/v1/auth/login/", Login.as_view()),
    path("api/v1/auth/logout/", Logout.as_view()),
    path("api/v1/", include(router.urls)),
]
