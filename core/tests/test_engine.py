from decimal import Decimal as D
from unittest import TestCase

from core.engine import Estimate, estimate


class FuelTests(TestCase):
    def test_trip_and_refuel(self):
        self.assertEqual(estimate(D(50), D(8), D(25), D(100), D(3)),
                         Estimate(D(20), D(40), D(250)))

    def test_empty_then_refuel(self):
        self.assertEqual(estimate(D(50), D(8), D(1), D(100), D(5)).litres, D(5))

    def test_fractional_trips(self):
        level = D(40)
        for _ in range(100):
            level = estimate(D(40), D("7.13"), level, D("0.0001")).litres
        self.assertEqual(level, D("39.999287"))

    def test_invalid(self):
        for values in [(0, 1, 0), (10, 0, 0), (10, 1, 11), (10, 1, -1),
                       (10, 1, 0, -1), (10, 1, 10, 0, 1), (10, "NaN", 0)]:
            with self.subTest(values=values), self.assertRaises(ValueError):
                estimate(*map(D, values))
