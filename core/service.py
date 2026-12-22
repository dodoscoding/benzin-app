from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import APIException, ValidationError

from .engine import estimate
from .models import Reading, Vehicle
from .providers import PROVIDERS


class Conflict(APIException):
    status_code = 409
    default_detail = "Vehicle changed. Refresh before submitting."


@transaction.atomic
def register_vehicle(owner, **fields):
    vehicle = Vehicle(owner=owner, **fields)
    vehicle.full_clean()
    vehicle.save()
    vehicle.readings.create(revision=0, provider="manual", level_l=vehicle.level_l,
                            distance_km=0, added_l=0, corrected=True)
    return vehicle


@transaction.atomic
def record(vehicle, revision, provider, payload):
    if vehicle.revision != revision:
        raise Conflict()
    change = PROVIDERS[provider].normalize(payload)
    corrected = change.level_l is not None
    try:
        result = estimate(vehicle.capacity_l, vehicle.l_per_100km,
                          change.level_l if corrected else vehicle.level_l,
                          change.distance_km, change.added_l)
    except ValueError as exc:
        raise ValidationError(str(exc)) from exc
    updated = Vehicle.objects.filter(pk=vehicle.pk, revision=revision).update(
        level_l=result.litres, revision=revision + 1, updated_at=timezone.now())
    if not updated:
        raise Conflict()
    Reading.objects.create(vehicle=vehicle, revision=revision + 1, provider=provider,
                           level_l=result.litres, distance_km=change.distance_km,
                           added_l=change.added_l, corrected=corrected)
    vehicle.refresh_from_db()
    return vehicle
