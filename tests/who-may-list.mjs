/* Every choice in Settings, Explore, Layers, the cards and Home: what it holds for, and who may change it. who-may.test.mjs is red when a choice is missing here.
   holds: "screen" (this browser), "screen in the home" (one screen, but kept in Home Assistant), "home" (every screen), "card" (that card, on every screen that shows the page).
   who:   "anyone", "admin", or "own" (anyone for the own screen, an administrator for the home or for other screens). Moving about in a menu is not a choice, but it is listed as "nothing". */
const l = (s) => s.trim().split(/\s+/);
export const PANELS = {
  settings: [
    ['screen', 'own', l('data-id data-dolj')],                                       // a function, a tool: an administrator's choice is also kept in Home Assistant
    ['screen', 'anyone', l('id=fntema id=fnsprak id=fnkval')],                       // light or dark, language, picture quality
    ['screen in the home', 'admin', l('id=fnmal id=fnnamn id=fntyp id=fnprof data-las data-rum data-fn=dop data-fn=forget data-fn=fullt')],
    ['home', 'admin', l('data-fn=laddaom data-fn=clear')],
  ],
  'theme-choice': [['screen', 'own', l('name=tema data-tema-kvall id=tema-kvall id=tema-nar id=tema-fran id=tema-till id=tema-egen')], ['screen', 'anyone', l('data-tema-folj data-tema-matt data-tema-valt id=tema-glas data-glas-foto data-glas-fil data-glas-bort')], ['home', 'admin', l('data-tema-alla')]],
  'night-mode': [['screen', 'anyone', l('id=fnonly id=fntime')]],
  'light-mode': [['screen', 'anyone', l('id=fnljus')]],
  'sign-choice': [['screen', 'anyone', l('data-skylt')]],
  'idle-choice': [['screen', 'own', l('data-del data-key')], ['screen', 'anyone', l('data-sk=follow data-sk=show')], ['home', 'admin', l('data-scope=1 data-color data-lagg data-sk=away data-sk=noll data-sk=nollfarg')]],
  'idle-board': [['home', 'admin', l('data-vy=add data-vy=assign data-vy=auto data-vy=flag data-vy=flagauto data-vyv')]],
  'quick-render': [['home', 'admin', l('data-sk=snabb data-sk=stop')]],
  'system-list': [['home', 'admin', l('data-role data-source data-sys=ja data-sys=no')]],
  'event-choice': [['home', 'admin', l('data-event')]],
  'person-picture-panel': [['home', 'admin', l('data-pa data-pa=row data-pv')]],
  'screen-measure-list': [['home', 'admin', l('data-measure')]],
  layers: [['screen', 'own', l('data-lager data-grund data-start data-angra')]],
  'idle-anywhere': [['screen', 'own', l('id=wl-saver')]],   // the same control in the 3D card and in More on the dashboard, which a guest does not have
  'screen-actions': [['screen', 'own', l('id=wl-screen')]],   // beside it, in the same two places
  'dashboard-settings': [['nothing', 'anyone', l('data-back')], ['screen', 'anyone', l('id=mer-mode id=mer-layout id=mer-far data-rest')]],   // Settings in More on the dashboard; the colours there are theme-choice
  'mode-sheet': [['nothing', 'anyone', l('data-lager')], ['screen', 'own', l('act=up act=downward act=hide act=restore')]],   // the first takes a layer away for now; the rest is Customise Check
};
export const EXPLORE = { anyone: l('ga time sun photo plantmap'), admin: l('why place') };
/** Functions that only an administrator has. All others can be turned on and off by anyone for the own screen, when no administrator has locked them there. */
export const ADMIN_FUNCTIONS = l('pattern point-automation relocateLamps network lamp-trail motion-trail sensors designer prestanda');
/** What only the home has in the screensaver: which sensors it reads. The parts and the looks can be chosen for the own screen. */
export const CARDS = {   // Home Assistant lets nobody but an administrator edit a page
  'quick card': l(`data-ask data-askdown data-askup data-down data-foot=show_source data-foot=show_updated data-foot=show_view3d data-imp data-impadd=1 data-import=1 data-layout data-ok=0 data-ok=1 data-only=1
    data-onlyhouse=1 data-pic data-pic=weather data-place data-plan data-reset data-reset=all data-sel data-show data-title data-undo=1 data-up`),
  'quick card form': l(`title actions photo plot theme view3d persons read openings battery show_heading visa_atHome visa_sakert visa_need show_source`),
  'light card': l(`room whole_theHouse groups`),
  '3D card': l(`modeKey vila_vecka vila_flaggdag vila_tradgard vila_dygn vila_tradfram vila_flaggstang vila_advent vila_weather vila_wind vila_nederbord vila_sun vila_moon vila_skyDome vila_norrsken vila_frost vila_thirsty vila_warning
    vila_behover vila_larmvad vila_battery vila_bus vila_bussbild vila_bussljus vila_camera vila_kameraljus vila_isOpen vila_lugn vila_press vila_todo vila_atHome vila_el vila_elgraf vila_own vila_entry vila_waste
    vila_karl vila_robot vila_ring vila_done vila_since vila_guest vila_windowPane vila_night vila_nightFrom vila_nightTo vila_mangd vila_forst vila_text vila_grannskap vila_omrade vila_kvalitet vila_bild
    vila_rorelse flaggdag_ent norrsken_ent warning_ent camera_ent todo_ent own_ent entry_ent waste_ent robot_ent done_ent since_ent guest_ent kamera_styr bussfarg busstext start look quality aspect chips animera
    weather bus buss_mot persons_not ring lamp_dots room_signs`),
  'dashboard': l(`parcels groups pages fuse layout theme look only time dots signs far view3d locks openings persons temperatures media calendars bins scenes camera guest childGuard_entity doorbell`),
};
/** Kept in this browser: for this screen, by anyone. */
export const BROWSER = l(`windowlit_machine_by windowlit_map_drawn windowlit_map_light windowlit_no_aerial windowlit_no_streets windowlit_rough_map windowlit-live sg_ak_vy sg_bildlage sg_energy_colour sg_first_view sg_fm_used sg_ga sg_hus_kvalitet sg_hus_lager sg_hus_skarm_egna sg_hus_skarm_id sg_hus_skarm_typ sg_hus_skarm_vy sg_hus_skarmar_cache sg_hus_solbana sg_hus_sprak sg_hus_takt
  sg_hus_look_slow sg_hus_takt_low sg_hus_tema sg_hus_vaxter sg_hus_verktyg_oppen sg_idle_screen sg_koll_oppna sg_larm_sett sg_led_watts sg_ljuslage sg_look sg_look_colour sg_look_evening sg_look_measures sg_mina_vanliga sg_monster_dolda sg_mower_fit sg_mower_turn sg_nat_val sg_nat_visa
  sg_paminn sg_panel_dold sg_r3_bredvid sg_r3_tillval sg_redtips sg_rum_senast sg_sk_vy sg_skottat sg_skyltar sg_snabb_namn sg_start_box sg_tips_stangd windowlit-dashboard windowlit-doors-often windowlit-far windowlit-home:
  windowlit-last-move windowlit-saver windowlit-screen windowlit_pages`);
/** Also for this screen, in a file that was not committed yet when the list was made (fn/phone-view.js): allowed to be missing. */
export const COMING = l('sg_panel_shut');
/** Kept in Home Assistant, for the whole home. */
export const SERVER = {
  anyone: l('fam_adjusted_light fam_screens'),
  admin: l(`sg_area_map sg_aterstallning sg_dolda sg_dorrtyp sg_electricity_contract sg_enheter_koppling sg_enheter_pos sg_ev_plan sg_finds_shown sg_drawing_names sg_foremal sg_fraga_forst sg_grannskap sg_home_binder sg_home_walls sg_house_proposals sg_hus_lista sg_hus_skarmar sg_kameror sg_katalog
    sg_klipp_bort sg_ladda_om sg_lamp_ljus sg_lamp_view sg_lampfolj sg_lampmodell sg_lampor_pos sg_las sg_look sg_mobelblock sg_namn sg_nat_pos sg_omraden sg_oversikt sg_person_pictures sg_pets sg_planritning sg_plant_strings
    sg_quiet_sensors sg_regler sg_riktvarden sg_rorstyr sg_scenljus sg_screen_measure sg_skarmslackare sg_snabbkort_jobb sg_system sg_unika sg_utelampor_pos sg_utkast sg_varme sg_vila_vy sg_vrid sg_ytor sg_zigbee_natt sg_zigbee_pos`),
};
/** Places where the name is worked out while running, read by hand: which of the names above it can be. */
export const WORKED_OUT = {
  server: { 'fn/dashboard-settings.js': 'sg_look, from theme-choice.js', 'datasource.js': 'any key that already has a restore point, a move or a lock', 'fn/example-home.js': 'the example, in the page only', 'fn/extension.js': 'sg_utkast__forslag', 'fn/house-proposals.js': 'the drawing, the furniture and the lamps when a proposal is made the house, and back again', 'fn/furnish-module.js': 'sg_enheter_pos, sg_lampor_pos, sg_zigbee_pos, sg_nat_pos', 'fn/ground-follow.js': 'what stands outdoors, when the height of the house is changed: sg_foremal, sg_lampor_pos, sg_utelampor_pos, sg_enheter_pos, sg_nat_pos, sg_kameror', 'fn/multi-house.js': 'every key of a house, sg_hus_lista, sg_aterstallning',
    'fn/plan-furniture.js': 'sg_foremal', 'fn/quick-auto.js': 'the pictures of the quick card, per house', 'twin.js': 'every key in the twin file', 'windowlit-card.js': 'the names and the link of a thing' },
  browser: { 'fn/away.js': 'when the home was last looked at', 'fn/dashboard-doorbell.js': 'which ring has been seen', 'fn/home-layout.js': 'windowlit-layout, windowlit-cards', 'fn/motion.js': 'sg_skelett, sg_vaknat, sg_first_lights', 'fn/night-mode.js': 'sg_time_of_day, sg_only_function', 'fn/quick-auto.js': 'which pictures are made',
    'fn/glass-backdrop.js': 'sg_glass, sg_glass_photo', 'fn/touch-camera.js': 'sg_fingertips, sg_viewbuttons', 'functions.js': 'the helper behind ls.set' },
};
