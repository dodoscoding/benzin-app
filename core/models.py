from django.conf import settings
from django.db import models
from django.db.models import F, Q


class Vehicle(models.Model):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    name = models.CharField(max_length=100)
    capacity_l = models.DecimalField(max_digits=6, decimal_places=2)
    l_per_100km = models.DecimalField(max_digits=5, decimal_places=2)
    level_l = models.DecimalField(max_digits=12, decimal_places=8)
    revision = models.PositiveIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=Q(capacity_l__gt=0, l_per_100km__gt=0,
                                               level_l__gte=0, level_l__lte=F("capacity_l")),
                                   name="valid_vehicle_state"),
        ]


class Reading(models.Model):
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name="readings")
    revision = models.PositiveIntegerField()
    provider = models.CharField(max_length=40)
    distance_km = models.DecimalField(max_digits=12, decimal_places=4)
    added_l = models.DecimalField(max_digits=6, decimal_places=2)
    level_l = models.DecimalField(max_digits=12, decimal_places=8)
    corrected = models.BooleanField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["vehicle", "revision"], name="vehicle_revision"),
            models.CheckConstraint(condition=Q(distance_km__gte=0, added_l__gte=0, level_l__gte=0),
                                   name="nonnegative_reading"),
        ]
