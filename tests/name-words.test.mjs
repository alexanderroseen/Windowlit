import test from 'node:test';
import assert from 'node:assert/strict';
// What the words for rooms and machines make of names in the eleven languages that homes often are named in, and what they must leave alone.
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), els = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => els[n], define: (n, t) => { els[n] = t; } };
globalThis.document ??= { hidden: false, addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {}, getContext: () => ({}) }), querySelector: () => null };
const at = (f) => import(new URL('fn/' + f, W));
const { targetValue } = await at('light-level.js'), { doneList, doneText } = await at('done.js'), { notHouse } = await at('house-openings.js'), { timeLeft } = await at('time-left.js'), { climateText } = await at('quick-room-list.js'), { machineOf, thingIn } = await at('name-words.js'), { roomUses } = await at('room-use.js'), { findHeat } = await at('system/heat-find.js');

const NOW = Date.now(), MINUTE = new Date(NOW - 6e4).toISOString(), list = (s) => s.split(', ');
const each = (table, ask) => { for (const [want, by] of Object.entries(table)) for (const [lang, names] of Object.entries(by)) for (const n of list(names)) assert.equal(String(ask(n)), want, `${lang}: ${n}`); };

const ROOMS = {
  150: { sv: 'Kök, Köket, Sommarkök', en: 'Kitchen, Kitchen/diner', de: 'Küche, Wohnküche, Kueche, Küchenzeile', nl: 'Keuken, Woonkeuken', da: 'Køkken, Køkkenet', no: 'Kjøkken, Kjøkkenet', fi: 'Keittiö, Avokeittiö', fr: 'Cuisine', es: 'Cocina', it: 'Cucina, Angolo cottura', pl: 'Kuchnia, Aneks kuchenny' },
  200: { sv: 'Badrum, Gästtoalett, Dusch, Tvättstuga', en: 'Bathroom, Shower room, Utility room', de: 'Bad, Badezimmer, Gästebad, Gäste-WC, Waschküche, Hauswirtschaftsraum, Fitnessraum', nl: 'Badkamer, Douche, Bijkeuken, Washok', da: 'Badeværelse, Bryggers, Vaskekøkken', no: 'Bad, Vaskerom, Treningsrom', fi: 'Kylpyhuone, Vessa, Kodinhoitohuone', fr: 'Salle de bain, Salle de bains, Buanderie', es: 'Baño, Cuarto de baño, Lavadero, Gimnasio', it: 'Bagno, Lavanderia, Palestra', pl: 'Łazienka, Toaleta, Pralnia, Siłownia' },
  50: { sv: 'Sovrum, Barnrum, Förråd, Garage', en: 'Bedroom, Nursery, Pantry', de: 'Schlafzimmer, Kinderzimmer, Abstellraum, Speisekammer', nl: 'Slaapkamer, Kinderkamer, Berging', da: 'Soveværelse, Børneværelse, Boernevaerelse, Pulterkammer', no: 'Soverom, Barnerom, Matbod', fi: 'Makuuhuone, Lastenhuone, Varasto, Autotalli', fr: 'Chambre, Chambre des enfants, Cellier', es: 'Dormitorio, Habitación, Trastero, Garaje', it: 'Camera da letto, Cameretta, Ripostiglio', pl: 'Sypialnia, Pokój dziecięcy, Garaż, Spiżarnia' },
  300: { sv: 'Kontor, Arbetsrum', en: 'Office, Study', de: 'Arbeitszimmer, Büro, Homeoffice', nl: 'Werkkamer, Kantoor', da: 'Kontor', no: 'Kontor, Hjemmekontor', fi: 'Työhuone', fr: 'Bureau', es: 'Oficina, Despacho', it: 'Ufficio', pl: 'Biuro, Gabinet' },
  0: { sv: 'Bastu', en: 'Sauna', de: 'Sauna', no: 'Badstue', fi: 'Sauna' },
};
test('a room gets its light level from its name in every language', () => each(ROOMS, (n) => targetValue(n, 'x').lx));
test('halls, stairs and living rooms are told apart, and the heating reads the same words', () => {
  each({ hold: { sv: 'Hall, Entré', en: 'Landing', de: 'Flur, Diele, Eingang', nl: 'Gang, Hal, Overloop', da: 'Gang, Entré', no: 'Gang, Vindfang', fi: 'Eteinen, Käytävä', fr: 'Entrée, Couloir', es: 'Pasillo, Recibidor', it: 'Ingresso, Corridoio', pl: 'Przedpokój, Korytarz' },
    stairs: { sv: 'Trappa', en: 'Stairs', de: 'Treppe, Kellertreppe, Treppenhaus', nl: 'Trap', da: 'Trappe', no: 'Trapp', fi: 'Portaat', fr: 'Escalier', es: 'Escalera', it: 'Scale', pl: 'Schody' },
    vardagsrum: { sv: 'Vardagsrum', en: 'Living room', de: 'Wohnzimmer, Esszimmer', nl: 'Woonkamer, Eetkamer', da: 'Stue, Spisestue, Alrum', no: 'Stue', fi: 'Olohuone', fr: 'Salon, Séjour, Salle à manger', es: 'Salón, Comedor, Sala de estar', it: 'Soggiorno, Sala da pranzo', pl: 'Salon, Jadalnia, Pokój dzienny' } }, (n) => targetValue(n, 'x').type);
  const use = (nameLabel) => roomUses({ _data: { room: [{ id: 'q', nameLabel, box: [0, 0, 4, 4], y: 0 }], object: [], planItems: {} } }).q;
  assert.equal(use('Schlafzimmer').use, 'bedroom'); assert.equal(use('Waschküche').use, 'laundry'); assert.deepEqual(use('Wohnküche'), { use: 'living', kitchen: true }); assert.deepEqual(use('Keuken'), { use: 'kitchen', kitchen: true });
});
test('a word inside another word is not a room', () => {
  each({ 100: { sv: 'Badminton, Lekrum', en: 'Badminton, Playroom, Dressing room, Studio, Guest room, Camera room, Cellar', de: 'Badminton, Kuchlraum, Hobbyraum, Wohnwagen, Bürste', nl: 'Bergkamer, Zolder', da: 'Kælder, Gangster', no: 'Kjeller, Stuert', fi: 'Kellari, Ullakko', fr: 'Bainville, Cave, Chambranle', es: 'Bañador, Sótano, Cocinero', it: 'Bagnoli, Cantina', pl: 'Piwnica, Biurowiec, Salonka' } }, (n) => targetValue(n, 'x').lx);
});
test('a sort that somebody has chosen, or a level of its own, goes before the name', () => {
  assert.equal(targetValue('Küche', 'r', null, 'study').lx, 300); assert.equal(targetValue('Küche', 'r', { kitchen: 80 }).lx, 80); assert.equal(targetValue('Küche', 'r', { r: 20 }).lx, 20);
});

const door = (name, dc = 'door', reg = {}, device) => ({ states: { 'binary_sensor.x': { state: 'on', attributes: { device_class: dc, friendly_name: name } } }, entities: { 'binary_sensor.x': { device_id: 'd', ...reg } }, devices: { d: { name: device || '' } } });
const house = (...a) => notHouse(door(...a)).size === 0;
const THINGS = {
  sv: 'Kylskåp, Frysen, Kylfrys, Diskmaskin, Tvättmaskin, Torktumlare, Ugn, Postlåda', en: 'Fridge, Freezer, Dishwasher Door, Washing machine, Dryer, Oven, Microwave, Mailbox',
  de: 'Kühlschrank, Kuehlschrank Tür, Kühlschranktür, Gefrierschrank, Gefriertruhe, Geschirrspüler, Spülmaschine, Waschmaschine, Trockner, Wäschetrockner, Backofen, Mikrowelle, Briefkasten', nl: 'Koelkast, Koelkastdeur, Vriezer, Vaatwasser, Wasmachine, Wasdroger, Oven, Magnetron, Brievenbus',
  da: 'Køleskab, Koeleskab, Køleskabet, Fryser, Kummefryser, Opvaskemaskine, Vaskemaskine, Tørretumbler, Ovn, Mikrobølgeovn, Postkasse', no: 'Kjøleskap, Kjøleskapsdør, Fryser, Oppvaskmaskin, Vaskemaskin, Tørketrommel, Stekeovn, Mikrobølgeovn, Postkasse',
  fi: 'Jääkaappi, Jääkaapin ovi, Pakastin, Pakastimen ovi, Astianpesukone, Pyykinpesukone, Kuivausrumpu, Uunin luukku, Mikroaaltouuni, Postilaatikko', fr: "Réfrigérateur, Porte du frigo, Congélateur, Lave-vaisselle, Lave-linge, Sèche-linge, Porte du four, Micro-ondes, Boîte aux lettres",
  es: 'Frigorífico, Nevera, Puerta de la nevera, Congelador, Lavavajillas, Lavadora, Secadora, Horno, Microondas, Buzón', it: 'Frigorifero, Porta del frigo, Congelatore, Lavastoviglie, Lavatrice, Asciugatrice, Forno, Microonde, Cassetta delle lettere', pl: 'Lodówka, Drzwi lodówki, Zamrażarka, Zmywarka, Pralka, Suszarka, Piekarnik, Mikrofalówka, Skrzynka na listy',
};
test('the door of a fridge, a machine or a letter box is not a door of the house', () => { for (const [lang, names] of Object.entries(THINGS)) for (const n of list(names)) assert.ok(!house(n), `${lang}: ${n}`); });
const DOORS = {
  sv: 'Ytterdörr, Ytterdörr vid kylskåpet, Dörr bredvid frysen, Tvättstugedörr, Köksdörr, Kallförråd', en: 'Front door, Front door fridge, Door next to the freezer, Laundry room door, Kitchen door, Ovenden door',
  de: 'Haustür, Haustür Kühlschrank, Tür neben dem Kühlschrank, Waschmaschinenraum, Waschküche, Küche, Kühlraum, Ofenbau', nl: 'Voordeur, Voordeur De Vries, Deur naast de koelkast, Washok, Keukendeur, Bijkeuken', da: 'Hoveddør, Hoveddør køleskab, Bryggers, Kølerum, Køkkendør', no: 'Inngangsdør, Dør ved siden av kjøleskapet, Vaskerom, Kjøkkendør',
  fi: 'Ulko-ovi, Ulko-ovi jääkaappi, Keittiön ovi, Kodinhoitohuone', fr: "Porte d'entrée, Porte d'entrée frigo, Porte à côté du frigo, Local du lave-linge, Cuisine, Fenêtre quatre", es: 'Puerta principal, Puerta de entrada nevera, Puerta junto a la nevera, Cuarto de la lavadora, Lavadero, Cocina', it: "Porta d'ingresso, Porta accanto al frigo, Locale della lavatrice, Lavanderia, Cucina", pl: 'Drzwi wejściowe, Drzwi wejściowe lodówka, Drzwi obok lodówki, Pralnia, Suszarnia, Kuchnia',
};
test('an outer door is never silenced by a word for a fridge, and what is not certain is a door of the house', () => { for (const [lang, names] of Object.entries(DOORS)) for (const n of list(names)) assert.ok(house(n), `${lang}: ${n}`); });
test('what Home Assistant says goes before the name of a door', () => {
  assert.ok(!house('Bosch KGN39', 'door', { translation_key: 'refrigerator_door' })); assert.ok(!house('Family Hub', 'door', { translation_key: 'cooler_door', platform: 'smartthings' })); assert.ok(!house('G 7000', 'door', { platform: 'miele' }));
  assert.ok(house('Kühlschrank', 'window')); assert.ok(house('Fenster Waschmaschine', 'window')); assert.ok(!house('Contact', 'door', {}, 'Kühlschrank'));
});

const MACHINES = {
  washer: 'washing_machine, tvattmaskin, waschmaschine, wasmachine, vaskemaskine, vaskemaskin, pyykinpesukone, lave_linge, lavadora, lavatrice, pralka', dish: 'dishwasher, diskmaskin, geschirrspuler, geschirrspueler, spulmaschine, vaatwasser, opvaskemaskine, oppvaskmaskin, astianpesukone, lave_vaisselle, lavavajillas, lavastoviglie, zmywarka',
  dryer: 'dryer, torktumlare, trockner, waschetrockner, wasdroger, torretumbler, torketrommel, kuivausrumpu, seche_linge, secadora, asciugatrice, suszarka',
};
const finished = (id, name = '') => ({ [id]: { state: 'finished', last_changed: MINUTE, attributes: { friendly_name: name } } });
test('a machine that is done is told in every language', () => { for (const [kind, ids] of Object.entries(MACHINES)) for (const m of list(ids)) { assert.equal(doneList(finished(`sensor.${m}_status`), null, NOW)[0]?.kind, kind, m); assert.equal(machineOf(m), kind, m); } });
test('what is no machine is never done, and the key of the integration goes before the name', () => {
  for (const n of list('backup, cocina, kuche, pralnia, lavadero, buanderie, waschkuche, washok, bryggers, tvattstuga, vacuum, horno, backofen, haartrockner')) assert.equal(doneList(finished(`sensor.${n}_status`), null, NOW).length, 0, n);
  const st = finished('sensor.ww90_job_state', 'Trockner Keller'), h = { states: st, entities: { 'sensor.ww90_job_state': { translation_key: 'washer_job_state' } } };
  assert.equal(doneList(st, null, NOW).length, 0); assert.equal(doneList(st, null, NOW, h.entities)[0].kind, 'washer'); assert.equal(doneText(h, st, null, NOW), 'The washing is done');
  assert.equal(doneList(finished('sensor.laundry_washing_machine_status'), null, NOW)[0].kind, 'washer'); assert.equal(doneList(finished('sensor.washer_dryer_status'), null, NOW)[0].kind, 'dryer');
  assert.equal(doneText({ states: {} }, finished('sensor.backofen', 'Backofen'), 'sensor.backofen', NOW), 'Backofen is done');
});
test('the time left knows the same machines', () => {
  const kind = (name) => timeLeft({ states: { 'sensor.x': { state: new Date(NOW + 9e5).toISOString(), attributes: { device_class: 'timestamp', friendly_name: name } } } }, 'sensor.x', NOW)?.kind;
  each({ washer: { en: 'Washer dryer', de: 'Waschtrockner', es: 'Lavadora', pl: 'Pralka', it: 'Lavasciuga' }, oven: { de: 'Backofen', da: 'Ovn', fi: 'Uuni', it: 'Forno', pl: 'Piekarnik' }, dish: { pl: 'Zmywarka' }, '': { es: 'Cocina, Horno microondas', de: 'Mikrowelle, Haartrockner, Küche', fr: 'Micro-ondes', nl: 'Magnetron', pl: 'Mikrofalówka' } }, kind);
});
test('"cocina" is a room and says nothing certain about a cooker', () => { assert.equal(targetValue('Cocina', 'x').type, 'kitchen'); assert.equal(machineOf('Cocina'), ''); assert.ok(!thingIn('Cocina')); });

const warm = (name) => climateText({ states: { 'climate.q': { state: 'heat', attributes: { current_temperature: 20, temperature: 21, friendly_name: name } } }, entities: { 'climate.q': { area_id: 'a' } }, devices: {}, areas: { a: { area_id: 'a', name: 'A' } } }) !== '';
test('the thermostat of a room is not that of a pool, a sauna, a fridge or the hot water', () => {
  each({ false: { sv: 'Spabad, Bastuaggregat, Frysskåp, Varmvatten', en: 'Hot tub, Freezer, Hot water', de: 'Schwimmbad, Saunaofen, Kühlschrank, Warmwasser', nl: 'Zwembad, Koelkast, Warm water', da: 'Svømmebassin, Fryser, Varmt vand', no: 'Basseng, Badstue, Varmtvann', fi: 'Uima-allas, Palju, Kiuas, Lämmin vesi', fr: 'Piscine, Congélateur, Eau chaude', es: 'Piscina, Nevera, Agua caliente', it: 'Piscina, Frigorifero, Acqua calda', pl: 'Basen, Lodówka, Ciepła woda' },
    true: { sv: 'Poolrum, Frysskydd garage, Badrum, Köket', en: 'Pool room, Basement, Bathroom', de: 'Badezimmer, Schwimmbadraum, Frostschutz', nl: 'Badkamer, Woonkamer', da: 'Badeværelse', no: 'Bad', fi: 'Kylpyhuone', fr: 'Salle de bain', es: 'Baño, Cocina', it: 'Bagno', pl: 'Łazienka, Kuchnia' } }, warm);
});
test('what heats a pool or a greenhouse is listed last among what heats the home', async () => {
  const states = {}, entities = {}, devices = {}; list('Schwimmbad, Gewächshaus, Heizkörper Küche, Waschmaschine, Palju, Termostato cocina').forEach((n, i) => { states[`climate.a${i}`] = { state: 'heat', attributes: { friendly_name: n, hvac_modes: ['heat', 'off'], temperature: 20, current_temperature: 19 } }; entities[`climate.a${i}`] = { entity_id: `climate.a${i}`, device_id: `d${i}`, platform: 'generic_thermostat' }; devices[`d${i}`] = { id: `d${i}`, name: n }; });
  const found = JSON.stringify(await findHeat({ states, entities, devices, areas: {}, callWS: async () => ({}), language: 'en' }, { _data: {} }));
  const order = [...new Set(found.match(/climate\.a\d/g))]; assert.deepEqual(order.slice(0, 2).sort(), ['climate.a2', 'climate.a5'], found.slice(0, 600));
});

// ---- What is asked about, which sensor it is, what is outdoors, and what a bin holds (from ut/konto2/u109/words.mjs) ----
const { Control } = await at('control.js'), { itemsName, sensorKind, withoutClass } = await at('item-names.js'), { windowName } = await at('door-type.js'), { binLabels, binLetter, lettersIn } = await at('bin-name.js'), { theBins, chosen, wasteDay } = await at('idle-bin.js'), { bells, parcels } = await at('away.js');
const asks = (name, ent = 'switch.plug_1', choice, on = false) => Control.prototype.askFirst.call({ k: { _name: () => name, _common: { ask: choice === undefined ? {} : { [ent]: choice } } }, controllable: () => 'turnedOn' }, ent, on);
const ASKED = {
  sv: 'Frys, Kylskåp, Kylen, Vinkyl, Akvarium, Akvariepump, Ventilation, Varmvattenberedare, Router, Larmet, Syrgas, CPAP, Medicinsk utrustning, Cirkulationspump', en: 'Freezer, Fridge plug, Refrigerator, Aquarium pump, Water heater, Boiler, Router, Alarm, Medical CPAP, Medical device, Oxygen concentrator, Ventilation, NAS',
  de: 'Kühlschrank, Kuehlschrank Steckdose, Gefriertruhe, Kühltruhe, Süßwasseraquarium, Lüftung, Lüftungsanlage, Warmwasserspeicher, Boiler, Wärmepumpe, Router, Alarmanlage, Sauerstoffgerät, Beatmungsgerät, Medizinisches Gerät', nl: 'Koelkast, Vriezer, Koelvriescombinatie, Aquarium, Ventilatiesysteem, WTW, Warmtepomp, Boiler, CV-ketel, Router, Alarmsysteem, Zuurstofapparaat, Medisch apparaat',
  da: 'Køleskab, Koeleskab, Kummefryser, Akvarium, Ventilationsanlæg, Vandvarmer, Varmt vand, Varmepumpe, Router, Alarm, Iltkoncentrator, Medicinsk udstyr', no: 'Kjøleskap, Fryser, Akvarium, Ventilasjon, Varmtvannsbereder, Varmepumpe, Ruter, Alarm, Oksygenkonsentrator, Medisinsk utstyr',
  fi: 'Jääkaappi, Pakastin, Viinikaappi, Akvaario, Ilmanvaihto, Ilmanvaihtokone, Lämminvesivaraaja, Lämpöpumppu, Reititin, Modeemi, Hälytin, Murtohälytys, Happirikastin, Lääkintälaite', fr: "Réfrigérateur, Congélateur, Frigo, Aquarium, VMC, Ventilation, Chauffe-eau, Ballon d'eau chaude, Chaudière, Pompe à chaleur, Routeur, Alarme, Respirateur, Appareil médical",
  es: 'Nevera, Frigorífico, Congelador, Acuario, Ventilación, Calentador de agua, Caldera, Bomba de calor, Router, Servidor, Alarma, Respirador, Oxígeno, Equipo médico', it: 'Frigorifero, Congelatore, Acquario, Ventilazione, Scaldabagno, Caldaia, Pompa di calore, Router, Allarme, Ossigeno, Respiratore, Dispositivo medico',
  pl: 'Lodówka, Zamrażarka, Chłodziarka, Akwarium, Wentylacja, Rekuperator, Podgrzewacz wody, Bojler, Kocioł, Pompa ciepła, Router, Serwer, Alarm, Respirator, Koncentrator tlenu, Sprzęt medyczny',
};
const NOT_ASKED = {
  sv: 'Frisör, Fönsterlampa, Badrumsfläkt, Kaffebryggare, Golvfläkt, Julgran, Servering, Medicinskåp', en: "Hair dryer, Floor lamp, Bathroom fan, Ceiling fan, Coffee maker, Christmas decorations, Pumpkin, Kyle's lamp, Medicine cabinet light", de: 'Friseur, Stehlampe, Ventilator, Deckenventilator, Lüfter Bad, Badlüfter, Weihnachtsdekoration, Kaffeemaschine, Medizinschrank, Kürbis',
  nl: 'Kapper, Staande lamp, Ventilator, Plafondventilator, Koffiezetapparaat, Pompoen, Waterkoker', da: 'Frisør, Gulvlampe, Loftventilator, Kaffemaskine, Juletræ', no: 'Frisør, Gulvlampe, Takvifte, Kaffetrakter, Juletre', fi: 'Kylpyhuone, Kylpyhuoneen tuuletin, Lattiavalaisin, Kahvinkeitin, Kampaamo, Iltavalot, Tuuletin',
  fr: 'Friteuse, Lampadaire, Ventilateur, Ventilateur de plafond, Cafetière, Décoration de Noël, Pompon', es: 'Freidora, Lámpara de pie, Ventilador, Bombilla, Bombillas del salón, Cafetera, Decoración', it: 'Friggitrice, Lampada da terra, Ventilatore, Macchina del caffè, Pompelmo', pl: 'Fryzjer, Lampa stojąca, Wentylator, Ekspres do kawy, Pompon, Choinka',
};
test('a plug that keeps something cold, warm, alive or connected is asked about before it is turned off, in every language', () => {
  each({ true: ASKED, false: NOT_ASKED }, (n) => asks(n));
  assert.ok(asks('Plug 4', 'switch.kuhlschrank_kuche')); assert.ok(asks('Plug 4', 'switch.lodowka')); assert.ok(!asks('Plug 4', 'switch.deckenventilator')); assert.ok(!asks('Plug 4', 'switch.kylpyhuone_valo'));
  assert.ok(!asks('Kühlschrank', undefined, undefined, true), 'turning it on is no danger');
});
test('"Ask first" that somebody has chosen goes before the name', () => { for (const n of ['Kühlschrank', 'Congélateur', 'Frys']) assert.equal(asks(n, 'switch.a', false), false, n); assert.equal(asks('Stehlampe', 'switch.a', true), true); });

const KINDS = {
  'motion sensor': { sv: 'Rörelsesensor hall, Närvaro kök', en: 'Motion sensor, Hall occupancy', de: 'Bewegungsmelder, Präsenzmelder Bad, Küche Bewegung', nl: 'Bewegingssensor, Aanwezigheidssensor', da: 'Bevægelsessensor', no: 'Bevegelsessensor', fi: 'Liiketunnistin, Liikkeentunnistin', fr: 'Détecteur de mouvement, Capteur de présence', es: 'Sensor de movimiento', it: 'Sensore di movimento', pl: 'Czujnik ruchu' },
  'window sensor': { sv: 'Fönstersensor', en: 'Window sensor', de: 'Fensterkontakt, Küchenfenster', nl: 'Raamsensor, Raamcontact, Keukenraam', da: 'Vinduessensor', no: 'Vindussensor, Vindu', fi: 'Ikkuna-anturi, Keittiön ikkuna', fr: 'Capteur de fenêtre', es: 'Sensor de ventana', it: 'Sensore finestra', pl: 'Czujnik okna' },
  'door sensor': { sv: 'Dörrsensor, Magnetkontakt', en: 'Door sensor', de: 'Türkontakt, Haustür', nl: 'Deursensor, Voordeur', da: 'Dørsensor, Hoveddør', no: 'Dørsensor, Inngangsdør', fi: 'Ovianturi, Ulko-ovi', fr: "Capteur de porte, Porte d'entrée", es: 'Sensor de puerta', it: 'Sensore porta', pl: 'Czujnik drzwi' },
  'leak sensor': { sv: 'Läckagesensor, Vattensensor', en: 'Water sensor', de: 'Wassermelder, Lecksensor', nl: 'Lekkagesensor, Watermelder', da: 'Lækagesensor, Vandsensor', no: 'Lekkasjesensor, Vannsensor', fi: 'Vesivuotoanturi', fr: "Détecteur de fuite", es: 'Sensor de fuga', it: 'Sensore perdite', pl: 'Czujnik zalania' },
  'smoke detector': { sv: 'Rökdetektor, Brandvarnare', en: 'Smoke alarm', de: 'Rauchmelder', nl: 'Rookmelder', da: 'Røgalarm', no: 'Røykvarsler', fi: 'Palovaroitin', fr: 'Détecteur de fumée', es: 'Detector de humo', it: 'Rilevatore di fumo', pl: 'Czujnik dymu' },
  thermometer: { sv: 'Termometer ute', en: 'Temperature', de: 'Temperatur Bad, Thermometer', nl: 'Temperatuur, Thermometer', da: 'Temperatur', no: 'Temperatur', fi: 'Lämpömittari, Lämpötila', fr: 'Température', es: 'Termómetro', it: 'Temperatura', pl: 'Temperatura' },
  'humidity sensor': { sv: 'Fuktgivare', en: 'Humidity', de: 'Luftfeuchtigkeit', nl: 'Luchtvochtigheid', da: 'Luftfugtighed', no: 'Luftfuktighet', fi: 'Ilmankosteus', fr: 'Humidité', es: 'Humedad', it: 'Umidità', pl: 'Wilgotność' },
  '': { sv: 'Hall, Natur', en: 'Corridor, Oven, Turntable', de: 'Kultur, Natur, Reparatur, Turm', nl: 'Kraam, Grandeur', da: 'Korridor, Vidunder', no: 'Korridor', fi: 'Kellari, Lasi', fr: 'Portable, Parfum', es: 'Comedor, Mostrador', it: 'Corridoio, Nuovi, Portatile', pl: 'Kuchnia, Drzewo' },
};
test('what a sensor is, by its name in every language', () => each(KINDS, (n) => sensorKind(n, '')));
test('what Home Assistant says a sensor is goes before its name', () => {
  assert.equal(sensorKind('Fensterkontakt', 'door'), 'door sensor'); assert.equal(sensorKind('Bewegungsmelder', 'temperature'), 'thermometer'); assert.equal(sensorKind('Vattensensor', 'smoke'), 'smoke detector'); assert.equal(sensorKind('Rauchmelder Flur', 'battery'), 'smoke detector'); assert.equal(sensorKind('', 'moisture'), 'leak sensor');
});
test('the word for the sensor is taken out of the name, the place stays', () => {
  const before = globalThis.sgLoc, names = (loc, list_) => { globalThis.sgLoc = loc; for (const [from, to] of Object.entries(list_)) assert.equal(itemsName(from), to, `${loc}: ${from}`); };
  try {
    names('sv-SE', { 'Magnetsensor altandörr': 'Altandörren', 'Rörelsesensor hall': 'Hall', 'Köksfönster': 'Köksfönstret', 'Magnetkontakt altan': 'Magnetkontakt altan' }); names('en-GB', { 'Hall motion sensor': 'Hall', 'Smoke detector hall': 'Smoke detector hall', 'Patio door contact': 'Patio door', 'Turntable': 'Turntable' });
    names('de', { 'Bewegungsmelder Flur': 'Flur', 'Küche Fensterkontakt': 'Küche', 'Haustür Kontakt': 'Haustür', 'Bad Temperatur': 'Bad', 'Rauchmelder Flur': 'Rauchmelder Flur', Kultur: 'Kultur' }); names('nl', { 'Bewegingssensor gang': 'Gang', 'Voordeur deurcontact': 'Voordeur' });
    names('da', { 'Bevægelsessensor stue': 'Stue', 'Hoveddør dørsensor': 'Hoveddør' }); names('nb', { 'Bevegelsessensor gang': 'Gang' }); names('fi', { 'Eteisen liiketunnistin': 'Eteisen', 'Keittiö lämpötila': 'Keittiö' });
    names('fr', { 'Détecteur de mouvement cuisine': 'Cuisine', "Capteur d'ouverture salon": 'Salon', 'Détecteur de fumée': 'Détecteur de fumée' }); names('es', { 'Sensor de movimiento cocina': 'Cocina' }); names('it', { 'Sensore di movimento cucina': 'Cucina' }); names('pl', { 'Czujnik ruchu kuchnia': 'Kuchnia', 'Czujnik dymu': 'Czujnik dymu' });
  } finally { globalThis.sgLoc = before; }
  for (const n of list('Hall Occupancy, Hall Belegung, Hall Beweging, Hall Bevægelse, Hall Bevegelse, Hall Liike, Hall Mouvement, Hall Movimiento, Hall Movimento, Hall Ruch')) assert.equal(withoutClass(n), 'Hall', n); assert.equal(withoutClass('Ruch'), 'Ruch'); assert.equal(withoutClass('Haustür'), 'Haustür');
});

const place = (n) => String(roomUses({ _data: { room: [{ id: 'q', nameLabel: n, box: [0, 0, 1, 1] }], object: [] } }, []).q.use);
test('a balcony, a terrace, a shed and a workshop are known, and a cellar is not a storeroom', () => each({
  outdoors: { sv: 'Balkong, Altan, Uteplats', en: 'Balcony, Porch, Deck, Sun deck, Patio', de: 'Balkon, Südbalkon, Terrasse, Dachterrasse', nl: 'Balkon, Terras, Dakterras', da: 'Altan, Terrasse', no: 'Balkong, Terrasse', fi: 'Parveke, Lasitettu parveke, Terassi', fr: 'Balcon, Terrasse', es: 'Balcón, Terraza', it: 'Balcone, Terrazza, Terrazzo', pl: 'Balkon, Taras' },
  storage: { sv: 'Bod, Verkstad, Förråd', en: 'Shed, Workshop, Deck storage', de: 'Schuppen, Geräteschuppen, Werkstatt', nl: 'Schuur, Fietsenschuur, Werkplaats', da: 'Skur, Redskabsskur, Værksted', no: 'Bod, Verksted', fi: 'Vaja, Piha vaja, Verstas', fr: 'Abri de jardin, Atelier, Cabanon', es: 'Cobertizo, Taller', it: 'Capanno, Officina', pl: 'Szopa, Warsztat' },
  null: { sv: 'Källare, Vind, Skurborste', en: 'Basement, Cellar, Decking samples, Attic', de: 'Keller, Balkonzimmer, Dachboden', nl: 'Kelder, Zolder', da: 'Kælder, Loft', no: 'Kjeller, Loft', fi: 'Kellari, Ullakko', fr: 'Cave, Grenier', es: 'Sótano, Ático', it: 'Cantina, Soffitta', pl: 'Piwnica, Strych' },
}, place));

const PAL = { label1: 'own1', label2: 'own2' }, label = (n) => { const p = binLabels(n, PAL); return p.label1 === p.label2 ? p.label1 : `${p.label1} ${p.label2}`; };
test('the label on a bin follows the sort of the waste, and what differs between countries keeps the ordinary one', () => each({
  '#cca87d': { sv: 'Papper, Kartong', en: 'Paper, Cardboard', de: 'Papier, Altpapier, Papiertonne', nl: 'Oud papier, Papierbak', da: 'Pap, Papir', no: 'Papir', fi: 'Paperi, Kartonki', fr: 'Papier, Bac à papier', es: 'Papel, Cartón', it: 'Carta, Cartone', pl: 'Papier, Makulatura' },
  '#54a854': { sv: 'Matavfall, Mat', en: 'Food waste', de: 'Biomüll, Biotonne', nl: 'GFT, GFT-bak', da: 'Madaffald', no: 'Matavfall', fi: 'Biojäte', fr: 'Biodéchets, Déchets alimentaires', es: 'Orgánico, Restos de comida', it: 'Umido, Organico', pl: 'Bioodpady' },
  '#1f1f21': { sv: 'Restavfall, Brännbart', en: 'General waste', de: 'Restmüll, Hausmüll', nl: 'Restafval', da: 'Restaffald', no: 'Restavfall', fi: 'Sekajäte', fr: 'Ordures ménagères', es: 'Resto', it: 'Indifferenziata, Secco', pl: 'Zmieszane' },
  '#9e5499': { sv: 'Plast', en: 'Plastic', de: 'Plastik, Kunststoff', nl: 'Kunststof', da: 'Plastik', no: 'Plast', fi: 'Muovi', fr: 'Plastique', es: 'Plástico', it: 'Plastica', pl: 'Plastik, Tworzywa' },
  '#3f8f8a': { sv: 'Glas', en: 'Glass', de: 'Glas, Altglas', nl: 'Glasbak', da: 'Glas', no: 'Glass', fi: 'Lasi, Lasijäte', fr: 'Verre', es: 'Vidrio', it: 'Vetro', pl: 'Szkło' },
  'own1 own2': { sv: 'Sopkärl, Den matta tunnan', en: 'Recycling, Trash, Garden waste', de: 'Gelber Sack, Blaue Tonne, Papierkorb', nl: 'PMD', da: 'Papirkurv', no: 'Søppel', fi: 'Roska-astia', fr: 'Recyclage, Poubelle jaune', es: 'Basura, Papelera', it: 'Rifiuti, Cartella', pl: 'Kosz' },
  '#cca87d #54a854': { sv: 'Kärl A papper och mat', de: 'Papier und Bio', da: 'Papir og madaffald', it: 'Carta e umido', pl: 'Papier i bio' },
}, label));
test('the letter and the name of a bin say which one is emptied', () => {
  for (const [n, l] of Object.entries({ 'Kärl A': 'a', 'Bin B (paper)': 'b', 'Tonne C': 'c', 'Container 2': '2', 'Spand A (pap)': 'a', 'Cubo B': 'b' })) assert.equal(binLetter(n), l, n);
  for (const n of ['Bac à verre', 'Bac a verre', 'Pojemnik z papierem', 'Kosz', 'Contenedor', '']) assert.equal(binLetter(n), undefined, n);
  assert.deepEqual(lettersIn('Tonne A, Tonne B'), ['a', 'b']);
  const hit = (names, type) => chosen(theBins({ object: list(names).map((bin, i) => ({ n: 'b' + i, bin, d: [] })) }), type).map((b) => b.id).join();
  assert.equal(hit('Restmülltonne, Biotonne', 'Biotonne'), 'b1'); assert.equal(hit('GFT, Restafval', 'GFT'), 'b0'); assert.equal(hit('Pap, Madaffald', 'Pap'), 'b0'); assert.equal(hit('Orgánico, Vidrio', 'Orgánico'), 'b0'); assert.equal(hit('Szkło, Zmieszane', 'Szkło'), 'b0'); assert.equal(hit('Tonne A, Tonne B', 'Tonne B'), 'b1');
  assert.equal(hit('Papier, Verre', 'Encombrants'), 'b0,b1', 'not known which: both');
});
test('the sensor for the waste is found by its id, and a Swedish or English one goes first', () => {
  const S = (...ids) => ({ states: Object.fromEntries(ids.map((id) => [id, { state: 'on', attributes: { nar: id } }])) }), found = (...ids) => { let x = null; wasteDay(S(...ids), {}, (s) => { x = s.state; return 1; }); return x; };
  for (const id of list('binary_sensor.abfall_morgen, binary_sensor.mullabfuhr, binary_sensor.afval_morgen, binary_sensor.affald_i_morgen, binary_sensor.soppel_i_morgen, binary_sensor.jatehuolto, binary_sensor.collecte_ordures, binary_sensor.basura_manana, binary_sensor.rifiuti_domani, binary_sensor.smieci_jutro')) assert.equal(found(id), id);
  assert.equal(found('binary_sensor.abfall_morgen', 'binary_sensor.waste_soon'), 'binary_sensor.waste_soon'); for (const id of list('binary_sensor.muller_door, binary_sensor.kitchen_door, binary_sensor.lajatelma')) assert.equal(found(id), null, id);
});
test('a window says where it sits, a glazed door does not, and "Temperatur" is no door', () => {
  const pane = (n) => windowName({ _hass: { states: { x: { attributes: { friendly_name: n } } } } }, 'x');
  each({ true: { sv: 'Badrumsfönster', en: 'Bathroom window', de: 'Küchenfenster, Fenster Temperatur', nl: 'Badkamerraam, Raam keuken', da: 'Vindue stue', no: 'Vindu stue', fi: 'Keittiön ikkuna', fr: 'Fenêtre cuisine', es: 'Ventana cocina', it: 'Finestra bagno', pl: 'Okno kuchnia' },
    false: { sv: 'Fönsterdörr', en: 'Window door', de: 'Fenstertür', nl: 'Deur, Kraam', da: 'Dør med vindue', no: 'Dør', fi: 'Ulko-ovi', fr: 'Porte-fenêtre', es: 'Puerta ventana', it: 'Porta finestra', pl: 'Drzwi, Oko' } }, pane);
});
test('a doorbell and a parcel are found by their ids', () => {
  const h = (id) => ({ states: { [id]: { state: 'on', attributes: {} } }, entities: {} });
  for (const id of list('binary_sensor.front_doorbell, binary_sensor.ytterdorr_besokare, binary_sensor.haustur_klingel, binary_sensor.voordeur_deurbel, binary_sensor.entree_sonnette, binary_sensor.entrada_timbre, binary_sensor.wejscie_dzwonek, binary_sensor.eteinen_ovikello')) assert.equal(bells(h(id)).length, 1, id);
  assert.equal(bells(h('binary_sensor.klingelton_test')).length, 0);
  for (const id of list('sensor.parcels_in_transit, sensor.dhl_pakete_unterwegs, sensor.postnl_pakketten_onderweg, sensor.colis_en_transit, sensor.paquetes_en_camino, sensor.pacchi_in_arrivo, binary_sensor.kamera_paket, binary_sensor.camera_pakket, binary_sensor.camera_colis')) assert.equal(parcels(h(id)).length, 1, id);
  assert.equal(parcels(h('sensor.pakkerom_temperatur')).length, 0);
});
