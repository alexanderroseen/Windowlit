"""Offline contracts for the map weather service. Run with python -I -S -B."""
import asyncio
import datetime as dt
import importlib
import json
from pathlib import Path
import sys
import types
import unittest
from unittest.mock import AsyncMock, patch


# Load the two leaf modules without starting the integration or importing HA.
PACKAGE = "_map_weather_tests"
box = types.ModuleType(PACKAGE)
box.__path__ = [str(Path(__file__).resolve().parents[1] / "custom_components" / "windowlit")]
with patch.dict(sys.modules, {PACKAGE: box}):
    weather = importlib.import_module(PACKAGE + ".area_weather")
    radar = importlib.import_module(PACKAGE + ".radar")


def epoch(text):
    return int(dt.datetime.fromisoformat(text).timestamp())


MIDNIGHT = epoch("2026-01-01T00:00:00+00:00")
SMHI = b'{"key":"radar_2601010000","valid":"x","updated":"y","formats":[{"key":"png","link":"/latest.png"}]}'
OPERA = (b"<Key>OPERA@20260101T0000@0@DBZH.tiff</Key>", b"<Key>OPERA@20251231T2355@0@DBZH.tiff</Key>")
FLASH = b'{"features":[{"properties":{"observed":"2025-12-31T23:59:30Z"},"geometry":{"coordinates":[10,55]}}]}'
EMPTY = b'{"host":"https://tilecache.rainviewer.com","radar":{"past":[]}}'
MET = b'{"properties":{"meta":{"radar_coverage":"ok"},"timeseries":[{"time":"2026-03-29T00:55:00Z","data":{"instant":{"details":{"precipitation_rate":0.1}}}},{"time":"2026-03-29T01:00:00Z","data":{"instant":{"details":{"precipitation_rate":3}}}}]}}'


async def run(function, *args):
    return function(*args)


class Sources(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.now = MIDNIGHT
        self.place = (55, 10, "DK", "auto")
        self.get = AsyncMock()
        self.service = weather.AreaWeather(self.get, run, lambda: self.place, lambda: self.now)
        # No arrays are needed for listing errors or a single cached frame.
        self.enterContext(patch.dict(sys.modules, {"numpy": types.ModuleType("numpy")}))

    async def test_midnight_and_previous_year(self):
        self.get.return_value = SMHI
        times = await weather.Smhi().times(self.get, self.now)
        self.assertEqual([at for at, _ in times], [MIDNIGHT - i * 300 for i in range(7)])
        self.assertTrue(times[1][1].endswith("/2025/12/31/radar_2512312355.tif"))
        self.get.reset_mock()
        self.get.side_effect = OPERA
        frames = await weather.Opera().times(self.get, self.now)
        self.assertEqual([at for at, _ in frames], [MIDNIGHT, MIDNIGHT - 300])
        self.assertIn("2025/12/31/OPERA/COMP/OPERA@20251231T23", self.get.await_args.args[0])

    async def test_spring_gap_is_five_minutes_in_utc(self):
        self.get.return_value = MET
        self.assertEqual(await self.service._met(55, 10), [
            [epoch("2026-03-29T01:55:00+01:00"), radar.LIGHT],
            [epoch("2026-03-29T03:00:00+02:00"), radar.HEAVY],
        ])

    async def test_repeated_autumn_hour_expires_the_earlier_observation(self):
        self.now = epoch("2026-10-25T02:05:00+01:00")
        earlier = epoch("2026-10-25T02:05:00+02:00")
        self.get.return_value = json.dumps({"features": [
            {"properties": {"observed": f"2026-10-25T{hour}:05:00Z"}, "geometry": {"coordinates": [10, 55]}}
            for hour in ("00", "01")
        ]}).encode()
        self.assertEqual(self.now - earlier, 3600)
        self.assertEqual((await self.service.lightning())["flashes"], [[self.now, 55, 10]])
        self.assertIn("2026-10-25T00:35:00Z", self.get.await_args.args[0])

    async def test_broken_listing_is_not_dry_weather(self):
        self.get.return_value = b"<html>not a listing</html>"
        report = await self.service.home()
        self.assertEqual(report["source"], "opera")
        self.assertEqual(report["failed_since"], MIDNIGHT)
        self.assertEqual(report["rain"], [])
        self.assertNotIn("covered", report)

    async def test_empty_lightning_answer_and_timeout_recovery(self):
        self.get.side_effect = [b"", TimeoutError(), b'{"features":[]}']
        for seconds, failed in [(0, MIDNIGHT), (120, MIDNIGHT), (240, None)]:
            self.now = MIDNIGHT + seconds
            reply = await self.service.lightning()
            self.assertEqual(reply["failed_since"], failed)
            self.assertEqual(reply["flashes"], [])

    async def test_timeout_keeps_the_last_frame_until_retry(self):
        self.service._moved()
        self.service.frames["opera", weather.NEAR] = {MIDNIGHT - 300: (None, b"saved")}
        self.get.side_effect = TimeoutError()
        first = await self.service.pictures(weather.NEAR)
        self.assertEqual(first["failed_since"], MIDNIGHT)
        self.assertEqual(first["frames"], [[MIDNIGHT - 300, "c2F2ZWQ="]])
        self.now += weather.AGAIN_SECONDS - 1
        self.assertEqual(await self.service.pictures(weather.NEAR), first)
        self.get.assert_awaited_once()
        self.now += 1
        await self.service.pictures(weather.NEAR)
        self.assertEqual(self.get.await_count, 2)

    async def test_switch_source_at_fixed_time(self):
        self.get.side_effect = TimeoutError()
        self.assertEqual((await self.service.home())["source"], "opera")
        self.place = (55, 10, "DK", "mrms")
        self.assertEqual((await self.service.home())["source"], "mrms")
        self.assertEqual(set(self.service.failed), {"mrms"})
        self.assertEqual(self.get.await_count, 2)
        self.place = (55, 10, "DK", "off")
        self.assertEqual(await self.service.pictures(weather.NEAR), {"source": None})
        self.assertEqual(self.get.await_count, 2)

    async def test_a_home_in_a_hole_of_the_swedish_picture_gets_the_european_one(self):
        self.place = (60, 15, "SE", "auto")
        asked, hole = [], {"smhi": None, "opera": 0}

        async def fetch(source, z, have, most, lat, lon):
            asked.append(source.key)
            have[self.now] = (source.key, b"")
        with patch.object(self.service, "_fetch", fetch), patch.object(weather.radar, "at_home", lambda np, found, *spot: hole[found]):
            self.assertEqual((await self.service.level(weather.NEAR))[0].key, "opera")
            self.assertEqual((await self.service.level(weather.NEAR))[0].key, "opera")
            self.assertEqual(asked, ["smhi", "opera"])          # the hole is remembered
            self.now += weather.BLIND_SECONDS + 1
            hole["smhi"] = 0
            self.assertEqual((await self.service.level(weather.NEAR))[0].key, "smhi")
            self.place, hole["smhi"] = (60, 15, "SE", "smhi"), None
            self.assertEqual((await self.service.level(weather.NEAR))[0].key, "smhi")   # chosen by hand: it stays, and the map says that it has no picture here

    async def test_empty_radar_list_reports_failure_and_retries(self):
        self.place = (55, 10, "DK", "rainviewer")
        self.get.return_value = EMPTY
        report = await self.service.home()
        self.assertEqual(report["rain"], [])
        self.assertEqual(report["failed_since"], MIDNIGHT)
        self.now += weather.AGAIN_SECONDS
        await self.service.home()
        self.assertEqual(self.get.await_count, 2)

    async def test_source_change_does_not_reuse_lightning_after_timeout(self):
        self.get.side_effect = [FLASH, TimeoutError()]
        self.assertEqual((await self.service.lightning())["flashes"], [[MIDNIGHT - 30, 55, 10]])
        self.place = (60, 15, "SE", "smhi")
        reply = await self.service.lightning()
        self.assertEqual(reply["failed_since"], MIDNIGHT)
        self.assertEqual(reply["flashes"], [])

    async def test_late_lightning_cannot_overwrite_a_new_place(self):
        started, finish = asyncio.Event(), asyncio.Event()

        async def late(url):
            started.set()
            await finish.wait()
            return FLASH

        self.get.side_effect = late
        pending = asyncio.create_task(self.service.lightning())
        await asyncio.wait_for(started.wait(), timeout=2)
        self.place = (55, 10, "DK", "off")
        self.assertEqual(await self.service.lightning(), {"source": None, "flashes": []})
        finish.set()
        self.assertEqual(await pending, {"source": None, "flashes": []})
        self.assertEqual(self.service.flashes, [])

    async def test_old_radar_timeout_cannot_mark_new_source_as_failed(self):
        started, finish = asyncio.Event(), asyncio.Event()

        async def late(url):
            started.set()
            await finish.wait()
            raise TimeoutError()

        self.get.side_effect = late
        pending = asyncio.create_task(self.service.pictures(weather.NEAR))
        await asyncio.wait_for(started.wait(), timeout=2)
        self.place = (55, 10, "DK", "off")
        self.assertEqual(await self.service.pictures(weather.NEAR), {"source": None})
        finish.set()
        self.assertEqual(await pending, {"source": None})
        self.assertFalse(self.service.failed)

    def test_invalid_stored_choice_uses_auto(self):
        for value in (None, 42, "not-a-source", [], {}):
            with self.subTest(value=value):
                self.assertEqual(weather.chosen({"radar": value}), "auto")


class Radar(unittest.TestCase):
    def test_non_picture_and_empty_picture(self):
        for payload in (b"", b"not a tiff"):
            with self.assertRaises(ValueError):
                radar.read_opera(None, payload)

    def test_forecast_stops_at_missing_coverage(self):
        with patch.object(radar, "at_home", side_effect=[radar.DRY, radar.LIGHT, None]) as read:
            self.assertEqual(radar.coming(None, None, [2, -1], (100, 100)), [[0, 0], [5, 1]])
            self.assertEqual(read.call_args.args[2:], (80, 110))

    def test_outside_grid_is_unknown(self):
        cells = types.SimpleNamespace(shape=(16, 16))
        self.assertIsNone(radar.at_home(None, cells, 0, 8))
        self.assertIsNone(radar.at_home(None, cells, 8, 15))


if __name__ == "__main__":
    unittest.main()
