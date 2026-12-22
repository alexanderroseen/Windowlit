import voluptuous as vol
from homeassistant import config_entries
from homeassistant.helpers import selector
from .const import DOMAIN
from .options import HOMES, PROFILES, LANGUAGES, LINKS, clean, clean_links, model_url_error


class WindowlitFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    @staticmethod
    def async_get_options_flow(config_entry):
        return WindowlitOptions(config_entry)

    async def async_step_user(self, user_input=None):
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        if user_input is not None:
            return self.async_create_entry(title="Windowlit", data={})
        return self.async_show_form(step_id="user")


class WindowlitOptions(config_entries.OptionsFlow):

    def __init__(self, entry):
        self._entry = entry

    async def async_step_init(self, user_input=None):
        errors = {}
        now = clean(self._entry.options)
        if user_input is not None:
            val = clean(user_input)
            err = model_url_error(val["model_url"])
            if err:
                errors["model_url"] = err
                now = val
            else:
                self._val = val
                return await self.async_step_display()
        schema = vol.Schema({
            vol.Required("language", default=now["language"]): selector.SelectSelector(selector.SelectSelectorConfig(
                options=list(LANGUAGES), mode=selector.SelectSelectorMode.DROPDOWN, translation_key="language")),
            vol.Optional("model_url", description={"suggested_value": now["model_url"]}): selector.TextSelector(),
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
        if user_input is not None:
            return self.async_create_entry(title="", data={**self._val, "links": clean_links(user_input)})
        now = clean(self._entry.options)["links"]
        schema = vol.Schema({
            vol.Optional(slot, description={"suggested_value": now.get(slot)}): selector.EntitySelector(selector.EntitySelectorConfig(domain=list(domains)))
            for slot, domains in LINKS.items()
        })
        return self.async_show_form(step_id="links", data_schema=schema)
