"""Provider adapters normalize external payloads before persistence."""
from dataclasses import dataclass
from decimal import Decimal
from typing import Protocol

from rest_framework import serializers


@dataclass(frozen=True)
class Change:
    distance_km: Decimal
    added_l: Decimal
    level_l: Decimal | None


class Provider(Protocol):
    def normalize(self, payload: dict) -> Change: ...


class ManualPayload(serializers.Serializer):
    distance_km = serializers.DecimalField(12, 4, min_value=0, default=Decimal(0))
    added_l = serializers.DecimalField(6, 2, min_value=0, default=Decimal(0))
    level_l = serializers.DecimalField(6, 2, min_value=0, required=False)


class ManualProvider:
    def normalize(self, payload: dict) -> Change:
        data = ManualPayload(data=payload)
        if set(payload) - data.fields.keys():
            raise serializers.ValidationError("Unknown reading field.")
        data.is_valid(raise_exception=True)
        values = data.validated_data
        movement = bool(values["distance_km"] or values["added_l"])
        if movement == ("level_l" in values):
            raise serializers.ValidationError("Send a level correction or a trip/refuel.")
        return Change(values["distance_km"], values["added_l"], values.get("level_l"))


PROVIDERS: dict[str, Provider] = {"manual": ManualProvider()}
