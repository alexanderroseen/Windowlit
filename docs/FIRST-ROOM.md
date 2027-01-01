# Draw your first room

From an empty drawing to a real light that you turn on in the house. It takes about five minutes. [Install Windowlit](../README.md#install) first.

Use a computer if you can. The drawing area is easier to use with a mouse. You must be signed in as an administrator.

1. **Prepare a light.** Pick one light that is safe to switch. In Home Assistant, check that it works and that it belongs to an area. It must be a `light.*` entity, not a switch and not a light group. Windowlit uses the area of the entity first and the area of its device second.
2. **Open the drawing tool.** Open **Windowlit** in the sidebar. Below the picture, choose **Design**, then **Draw the house** in the list. The window **Drawing tool** opens.
3. **Add a room.** Find **Start from …** (open it if it is closed). Under **Start with a rectangle**, enter **Width** and **Depth** in metres (the fields start at 10 and 8). Choose **Add the rectangle**. You get four walls and one room, and the room is selected.
4. **Link the room.** Under **Selected**, enter a **Name**. A room with the same name as an area in Home Assistant is linked to it by itself. Otherwise set **Area in HA** to the area of your light. An area can be linked to one room only.
5. **Save.** Tick **Show my drawing in 3D (on all screens)** at the bottom and choose **Save the drawing**. Your drawing now replaces the example home on all screens. You are asked if you want to furnish it now: choose **Later**.
6. **Turn on the light.** Choose **Control** below the picture and tap your room. Use the switch next to the light, or **Turn on all**. This controls the real light.
7. Reload the page. The room and its light should still be there.

Have you sorted your home into areas already? Then choose **Draw rooms from my areas …** in step 3 instead, and get [every room at once](../HOWTO-DRAWING.md#start-from-your-areas).

Next: [draw more rooms](../HOWTO-DRAWING.md) and [add furniture](FURNISH.md).

## If something is missing

| What you see | What to do |
|---|---|
| "No lights in the room." | Check in Home Assistant that the light is in an area. Then open **Design → Draw the house → Rooms**, check **Area in HA** and choose **Save the rooms**. |
| A light is in no room, or in the wrong one | Open **Explore → [Things without a room](3D-VIEW.md#things-without-a-room)**, or tap the light and choose **Change room …**. |
| The area is not in the list | Create the area in Home Assistant, give the light that area and reload the page. |
| No **Design** tools | You are not signed in as an administrator. Ask one to draw the home. |
| Still the example home | Open the drawing again, tick **Show my drawing in 3D (on all screens)** and save. |
| Still a demo home in the sidebar | Go to **Settings → Devices & services → Windowlit → Configure**. Continue to the step **Sidebar** and set **Home or data source** to **Automatic**. Complete all steps and reload the page. |
| Still a demo home on a dashboard | Remove `dataSource: demo` and `demo` from that card. |
| "Custom element doesn't exist" | Check that Windowlit is listed under Devices & services. Restart Home Assistant and reload the page. Do not add the scripts as resources by hand. |
