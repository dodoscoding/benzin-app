from django.contrib.auth.models import User
from rest_framework.test import APITestCase

from core.models import Reading

AUTH = "/api/v1/auth/"
CARS = "/api/v1/vehicles/"
PROFILE = dict(name="City", capacity_l=50, l_per_100km=8, level_l=25)


class AuthTests(APITestCase):
    def test_session(self):
        credentials = dict(username="driver", password="Sample-Only-4621")
        self.assertEqual(self.client.get(CARS).status_code, 401)
        for action, code in [("register", 201), ("register", 400), ("login", 200)]:
            response = self.client.post(AUTH + action + "/", credentials, format="json")
            self.assertEqual(response.status_code, code)
        self.client.credentials(HTTP_AUTHORIZATION="Token " + response.data["token"])
        self.assertEqual(self.client.get(CARS).status_code, 200)
        self.assertEqual(self.client.post(AUTH + "logout/").status_code, 204)
        self.assertEqual(self.client.get(CARS).status_code, 401)

    def test_weak_password(self):
        response = self.client.post(AUTH + "register/", {"username": "a", "password": "123"},
                                    format="json")
        self.assertEqual(response.status_code, 400)


class VehicleTests(APITestCase):
    def setUp(self):
        self.client.force_authenticate(User.objects.create_user("driver"))
        response = self.client.post(CARS, PROFILE, format="json")
        self.assertEqual(response.status_code, 201)
        self.car = CARS + str(response.data["id"]) + "/"
        self.url = self.car + "readings/"

    def submit(self, revision, **payload):
        return self.client.post(self.url, dict(revision=revision, payload=payload), format="json")

    def test_history_and_replay(self):
        result = self.submit(0, distance_km=100, added_l=3)
        self.assertEqual(result.status_code, 201)
        self.assertEqual(result.data["estimated_range_km"], "250.00")
        self.assertEqual(self.submit(0, distance_km=100).status_code, 409)
        self.assertEqual(self.submit(1, level_l=0).data["estimated_percent"], "0.00")
        self.assertEqual(self.client.get(self.url).data["count"], 3)
        self.assertEqual(self.client.delete(self.car).status_code, 204)
        self.assertFalse(Reading.objects.exists())

    def test_invalid_inputs_are_atomic(self):
        for payload in [{}, {"added_l": 26}, {"level_l": 51}, {"distance_km": -1},
                        {"level_l": 1, "added_l": 2}, {"miles": 1}]:
            self.assertEqual(self.submit(0, **payload).status_code, 400)
        self.assertEqual(self.client.get(self.car).data["revision"], 0)
        self.assertEqual(Reading.objects.count(), 1)
        response = self.client.post(CARS, dict(PROFILE, l_per_100km=0), format="json")
        self.assertEqual(response.status_code, 400)

    def test_owner_isolation(self):
        self.client.force_authenticate(User.objects.create_user("other"))
        self.assertEqual(self.client.get(CARS).data["count"], 0)
        self.assertEqual(self.client.get(self.car).status_code, 404)
        self.assertEqual(self.submit(0, added_l=1).status_code, 404)
        self.assertEqual(self.client.delete(self.car).status_code, 404)
