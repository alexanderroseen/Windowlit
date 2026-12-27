import voluptuous as vol
from homeassistant import config_entries
from homeassistant.helpers import entity_registry, selector
from . import kept_settings
from .const import DOMAIN
from .options import HOMES, PROFILES, LINKS, clean, clean_links, found, language_choices, model_url_error
from .data_area import languages, replace_key


def _found(hass):
    """Everything except hidden and diagnostic entities."""
    registry = entity_registry.async_get(hass)
    rows = []
    for state in hass.states.async_all():
        entry = registry.async_get(state.entity_id)
        if not (entry and (entry.hidden_by or entry.entity_category)):
            rows.append((state.entity_id, state.state, state.attributes.get("device_class")))
    return {key: str(value) for key, value in found(rows).items()}


class WindowlitFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    @staticmethod
    def async_get_options_flow(config_entry):
        return WindowlitOptions(config_entry)

    async def async_step_user(self, user_input=None):
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        if user_input is not None:
            return self.async_create_entry(title="Windowlit", data={}, options=await kept_settings(self.hass))   # added again: as it was
        return self.async_show_form(step_id="user", description_placeholders=_found(self.hass))


class WindowlitOptions(config_entries.OptionsFlow):

    def __init__(self, entry):
        self._entry = entry
        self._new_key = False

    async def async_step_init(self, user_input=None):
        errors = {}
        now = clean(self._entry.options)
        if user_input is not None:
            val = clean(user_input)
            self._new_key = bool(user_input.get("new_data_key"))
            err = model_url_error(val["model_url"])
            if err:
                errors["model_url"] = err
                now = val
            else:
                self._val = val
                return await self.async_step_display()
        choices = language_choices(await self.hass.async_add_executor_job(languages, self.hass.config.path("windowlit", "data")))
        chosen = now["language"] if now["language"] in [c["value"] for c in choices] else "auto"   # its file is gone
        schema = vol.Schema({
            vol.Required("language", default=chosen): selector.SelectSelector(selector.SelectSelectorConfig(
                options=choices, mode=selector.SelectSelectorMode.DROPDOWN, translation_key="language")),
            vol.Optional("model_url", description={"suggested_value": now["model_url"]}): selector.TextSelector(),
            vol.Optional("save_changes", default=now.get("save_changes", False)): selector.BooleanSelector(),
            vol.Optional("new_data_key", default=self._new_key): selector.BooleanSelector(),
        })
        return self.async_show_form(step_id="init", data_schema=schema, errors=errors)

    async def async_step_display(self, user_input=None):
        now = clean(self._entry.options if user_input is None else user_input)
        errors = {}
        if user_input is not None:
            if now["home"] == "mqtt" and not now["mqtt_url"]:
                errors["mqtt_url"] = "invalid_broker"
            else:
                self._val.update({key: now[key] for key in ("home", "profile", "mqtt_url")})
                return await self.async_step_links()
        fields = {
            vol.Required(key, default=now[key]): selector.SelectSelector(selector.SelectSelectorConfig(
                options=list(values), mode=selector.SelectSelectorMode.DROPDOWN, translation_key=key))
            for key, values in (("home", HOMES), ("profile", PROFILES))
        }
        fields[vol.Optional("mqtt_url", description={"suggested_value": now["mqtt_url"]})] = selector.TextSelector()
        return self.async_show_form(step_id="display", data_schema=vol.Schema(fields), errors=errors)

    async def async_step_links(self, user_input=None):
        errors = {}
        now = clean(self._entry.options)["links"]
        if user_input is not None:
            now = clean_links(user_input)
            try:
                if self._new_key:   # last, so that a cancelled dialog changes nothing
                    await replace_key(self.hass)
                return self.async_create_entry(title="", data={**self._val, "links": now})
            except (OSError, KeyError):   # full disk, or the integration did not start
                errors["base"] = "data_key_failed"
        schema = vol.Schema({
            vol.Optional(slot, description={"suggested_value": now.get(slot)}): selector.EntitySelector(selector.EntitySelectorConfig(domain=list(domains)))
            for slot, domains in LINKS.items()
        })
        return self.async_show_form(step_id="links", data_schema=schema, errors=errors)
