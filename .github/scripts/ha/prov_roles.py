"""Who may control what, asked of Home Assistant's own code: an administrator, a user and a read-only account press everything the views press.
A throwaway home in a temporary folder with made-up devices, on this computer only.

  python prov_roles.py <checkout of home-assistant/core>

It says what HOME ASSISTANT refuses. What a view only leaves out (guest, babysitter, child, "only show") is in src/tests/control-places.test.mjs.
The Python that runs it needs the packages in Home Assistant's requirements.txt."""
import asyncio
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import prov_borttagning as base   # reads the same arguments: the checkout first, --source

FN = base.SOURCE / "www/windowlit"
# what is pressed, the file that sends it, the service, the entity, its fields, and the state it begins and ends in
ACTIONS = [
    ("Unlock the door", "fn/quick-card.js", "lock.unlock", "lock.door", {}, "locked", "unlocked"),
    ("Lock the door", "fn/dashboard-home.js", "lock.lock", "lock.door", {}, "unlocked", "locked"),
    ("Open the garage door", "fn/quick-card.js", "cover.open_cover", "cover.garage", {}, "closed", "open"),
    ("Close the garage door", "fn/quick-menu.js", "cover.close_cover", "cover.garage", {}, "open", "closed"),
    ("Turn off the alarm", "fn/quick-card.js", "alarm_control_panel.alarm_disarm", "alarm_control_panel.home", {}, "armed_away", "disarmed"),
    ("Turn on the alarm", "fn/quick-card.js", "alarm_control_panel.alarm_arm_away", "alarm_control_panel.home", {}, "disarmed", "armed_away"),
    ("Another temperature", "fn/mode-bar.js", "climate.set_temperature", "climate.hall", {"temperature": 25}, 20, 25),
    ("Light a lamp", "fn/control.js", "light.turn_on", "light.hall", {}, "off", "on"),
    ("Turn off a lamp", "fn/quick-card.js", "light.turn_off", "light.hall", {}, "on", "off"),
    ("Turn a room on", "fn/dashboard-rooms.js", "homeassistant.turn_on", "light.hall", {}, "off", "on"),
    ("Start a light scene", "fn/dashboard-lighting.js", "scene.turn_on", "scene.evening", {}, "off", "on"),
    ("Start a script", "fn/quick-card.js", "script.turn_on", "script.evening", {}, "off", "on"),
    ("A script by its own name", "", "script.evening", None, {}, "off", "on"),
    ("Start a script that sends a message", "fn/quick-card.js", "script.turn_on", "script.message", {}, "quiet", "told"),
    ("Save the adjusted light", "fn/adjust.js", "input_text.set_value", "input_text.sg_justering", {"value": "new"}, "old", "new"),
    ("Mark a chore as done", "fn/dashboard-home.js", "input_boolean.turn_off", "input_boolean.chore", {}, "on", "off"),
    ("Ask a phone where it is", "plants/windowlit-plant-map.js", "notify.mobile_app_test", None, {"message": "request_location_update"}, "quiet", "told"),
]
ACCOUNTS = ("administrator", "user", "read-only")
# What Home Assistant 2026.12.3 does with a read-only account where it does not simply refuse.
THROUGH = {
    "Start a script": "yes, and nothing happens",   # the script is started, and what it does is refused afterwards, where nobody hears it
    "Start a script that sends a message": "yes",   # what is no service of an entity is done
    "Ask a phone where it is": "yes",
}


async def furnish(hass):
    """Made-up devices that do as they are told."""
    from homeassistant.components.alarm_control_panel import AlarmControlPanelEntity, AlarmControlPanelEntityFeature, AlarmControlPanelState
    from homeassistant.components.climate import ClimateEntity, ClimateEntityFeature, HVACMode
    from homeassistant.components.cover import CoverDeviceClass, CoverEntity, CoverEntityFeature
    from homeassistant.components.light import ColorMode, LightEntity
    from homeassistant.components.lock import LockEntity
    from homeassistant.setup import async_setup_component

    class Lock(LockEntity):
        entity_id, _attr_should_poll, _attr_is_locked = "lock.door", False, True
        async def async_lock(self, **_): self.put(True)
        async def async_unlock(self, **_): self.put(False)
        def put(self, x): self._attr_is_locked = x; self.async_write_ha_state()
        def begin(self, s): self.put(s == "locked")

    class Garage(CoverEntity):
        entity_id, _attr_should_poll, _attr_is_closed = "cover.garage", False, True
        _attr_device_class = CoverDeviceClass.GARAGE
        _attr_supported_features = CoverEntityFeature.OPEN | CoverEntityFeature.CLOSE
        async def async_open_cover(self, **_): self.put(False)
        async def async_close_cover(self, **_): self.put(True)
        def put(self, x): self._attr_is_closed = x; self.async_write_ha_state()
        def begin(self, s): self.put(s == "closed")

    class Alarm(AlarmControlPanelEntity):
        entity_id, _attr_should_poll, _attr_code_arm_required = "alarm_control_panel.home", False, False
        _attr_supported_features = AlarmControlPanelEntityFeature.ARM_AWAY
        _attr_alarm_state = AlarmControlPanelState.DISARMED
        async def async_alarm_disarm(self, code=None): self.begin("disarmed")
        async def async_alarm_arm_away(self, code=None): self.begin("armed_away")
        def begin(self, s): self._attr_alarm_state = AlarmControlPanelState(s); self.async_write_ha_state()

    class Hall(ClimateEntity):
        entity_id, _attr_should_poll, _attr_target_temperature = "climate.hall", False, 20
        _attr_hvac_mode, _attr_hvac_modes = HVACMode.HEAT, [HVACMode.HEAT, HVACMode.OFF]
        _attr_supported_features = ClimateEntityFeature.TARGET_TEMPERATURE
        @property
        def temperature_unit(self): return self.hass.config.units.temperature_unit
        async def async_set_temperature(self, **kw): self.begin(kw["temperature"])
        def begin(self, s): self._attr_target_temperature = s; self.async_write_ha_state()

    class Lamp(LightEntity):
        entity_id, _attr_should_poll, _attr_is_on = "light.hall", False, False
        _attr_color_mode, _attr_supported_color_modes = ColorMode.ONOFF, {ColorMode.ONOFF}
        async def async_turn_on(self, **_): self.put(True)
        async def async_turn_off(self, **_): self.put(False)
        def put(self, x): self._attr_is_on = x; self.async_write_ha_state()
        def begin(self, s): self.put(s == "on")

    made = {}
    for thing in (Lock(), Garage(), Alarm(), Hall(), Lamp()):
        domain = thing.entity_id.split(".")[0]
        assert await async_setup_component(hass, domain, {}), domain
        await hass.data["entity_components"][domain].async_add_entities([thing])
        made[thing.entity_id] = thing
    lit = [{"service": "light.turn_on", "target": {"entity_id": "light.hall"}}]
    assert await async_setup_component(hass, "scene", {"scene": [{"name": "Evening", "entities": {"light.hall": "on"}}]})
    assert await async_setup_component(hass, "script", {"script": {"evening": {"sequence": lit}, "message": {"sequence": [{"service": "notify.mobile_app_test", "data": {"message": "x"}}]}}})
    assert await async_setup_component(hass, "input_text", {"input_text": {"sg_justering": {"initial": "old"}}})
    assert await async_setup_component(hass, "input_boolean", {"input_boolean": {"chore": {"initial": True}, "other": None}})
    phone = {"heard": "quiet"}

    async def hear(call): phone["heard"] = "told"
    hass.services.async_register("notify", "mobile_app_test", hear)
    await hass.async_block_till_done()
    return made, phone


async def run(root):
    import aiohttp
    config = root / "config"
    config.mkdir()
    base.real.stand_ins(root)
    base.real.install(base.SOURCE, config)
    table, wrong = [], []
    async with aiohttp.ClientSession() as http, base.running(config, http, start=False) as me:
        made, phone = await furnish(me.hass)
        calls = dict(zip(ACCOUNTS, (me.admin, me.user, me.guest)))
        for what, file, service, entity, fields, before, after in ACTIONS:
            domain, name = service.split(".")
            if file:
                code = (FN / file).read_text("utf8")
                assert ("notify" if domain == "notify" else name) in code, f"{file} no longer sends {service}: look over the table"
            seen = None if after == "told" else "light.hall" if domain in ("scene", "script") else entity
            row = [what]
            for account in ACCOUNTS:
                async def begin():
                    if seen in made:
                        made[seen].begin(before)
                    elif seen:
                        me.hass.states.async_set(seen, before, me.hass.states.get(seen).attributes)
                    phone["heard"] = "quiet"
                    await me.hass.async_block_till_done()

                def now():
                    state = me.hass.states.get(seen) if seen else None
                    return phone["heard"] if not seen else state.attributes["temperature"] if domain == "climate" else state.state
                await begin()
                assert now() == before, (what, now())
                kw = {"target": {"entity_id": entity}} if entity else {}
                answer = await calls[account]("call_service", domain=domain, service=name, service_data=fields, **kw)
                await me.hass.async_block_till_done()
                refused, moved = isinstance(answer, str), now() == after
                got = "refused" if refused and not moved else "yes" if moved and not refused else "yes, and nothing happens" if not refused else "refused, and it happened"
                if got != ("yes" if account != "read-only" else THROUGH.get(what, "refused")):
                    wrong.append(f"{what}, {account}: {got} ({answer})")
                if refused and calls[account].said != "Unauthorized":   # the word that why() in fn/lang.js turns into a sentence
                    wrong.append(f"{what}, {account}: {answer}: {calls[account].said}")
                row.append(got)
            table.append(row)
    for row in [["Pressed", *ACCOUNTS], *table]:
        print(f"{row[0]:38}" + "".join(f"{x:26}" for x in row[1:]))
    assert not wrong, "\n".join(wrong)
    print("OK: an administrator and a user may do everything, a read-only account nothing but", "; ".join(THROUGH))


if __name__ == "__main__":
    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
        asyncio.run(run(Path(folder)))
