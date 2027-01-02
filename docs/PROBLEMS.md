# Problems and answers

First of all: after an update, restart Home Assistant and reload the page.

## The card is not there

| What you see | What to do |
|---|---|
| "Custom element doesn't exist" | Check that Windowlit is listed under **Settings → Devices & services**. Restart Home Assistant and reload the page. Do not add the scripts as resources by hand |
| No **Windowlit** in the sidebar | Reload the page. Then look in Home Assistant's own sidebar settings: it may be hidden for you |
| An example home instead of yours | See [If something is missing](FIRST-ROOM.md#if-something-is-missing) |

## A light or a sensor is missing

1. Does it work in Home Assistant itself?
2. Does it have an area? **Explore → Things without a room** [lists what has none](3D-VIEW.md#things-without-a-room). Windowlit uses the area of the entity first, then the area of its device.
3. Is that area linked to a room? Look under **Design → Draw the house → Rooms**.
4. Reload the page.

A light that is there but in the wrong place is moved with **Design → Move**. Is it in the wrong room? Tap it and choose **Change room …**.

## I cannot change anything

Drawing, moving and shared settings need an administrator account. If you are one, look at **Settings → Screen**: **View only** may be on, or another profile than **All features**. Tools can also be hidden under **Settings → Advanced → Tools on this screen**.

## When the contact is lost

Every view says **No connection to Home Assistant** until it is back, and shows nothing old as if it were true. You do not need to reload the page.

A lock, an alarm or a garage door gets your tap once. If the contact is lost, or no answer comes within 15 seconds, you are told that it could not be controlled. It may still have moved: look at it before you try again. Windowlit never sends it again by itself.

After a restart some devices come back later than others. A door that is missing is counted as **not responding** in **Check** until it is back.

## The 3D view is slow

The house comes first and **Layers** a moment later. If **Layers** could not be fetched, tap it again.


1. Set **Settings → Appearance → Picture quality** to **Auto** or **Low**.
2. Under **Layers**, choose **House and plot** and turn off **Weather**.
3. On a phone or an old tablet, use the [quick card](../DASHBOARD.md#the-quick-card-in-yaml) or the [whole dashboard](../DASHBOARD.md#the-whole-dashboard-as-one-card). They show finished pictures and need no 3D.

**A tablet that cannot manage 3D** can show pictures of the house instead, with lights and doors to tap: **Settings → Appearance**, **Show as images**. The button is only there when such pictures lie in `/config/windowlit/data/bild` with an `index.json`, and Windowlit has no tool that makes them yet. **Show 3D** goes back.

To see how hard the screen works, an administrator turns on **Performance meter** under **Settings → Advanced**. It shows the pictures per second in a corner.

![The performance meter in the corner of the house, and its switch under Settings, Advanced](../images/performance-meter.webp)

To see how each screen manages, also the tablet on the wall: **Settings → Advanced → Measure all screens for a day**. Look there the next day. It says whether the house turns smoothly, how long it takes to open and how busy the screen is. Only numbers are saved, in your own Home Assistant.

## The quick card shows a plain plan

The picture is made from your 3D model once, by an administrator: **Settings → Screen → Quick card picture → Update the quick card picture**. The same button draws a picture of every room. Do it again when you have changed the house, and when [What is new](../CHANGELOG.md) says that the pictures are better.

## A guess is wrong

Windowlit chooses the weather, the lock, the car and other devices by itself. It understands names in eleven languages: a fridge that is open is not a door of the house, and "Bin A" is the bin that is emptied on that day. Rooms, lamps and machines are understood in nine more: Portuguese, Czech, Slovak, Hungarian, Romanian, Turkish, Russian, Ukrainian and Greek. Washing machines, doorbells and the waste collection are understood in eleven more languages, such as Bulgarian, Croatian, Hebrew, Japanese and Chinese. A doorbell and the waste collection are known by their id, and outside Sweden also by the name you have given them. Choose them yourself under **Settings → Devices & services → Windowlit → Configure**, step **Entities**.

## I want to go back

- **Before a large change:** save the drawing with **Save as file**, and the home with **Design → File and export → Download the twin file (.json)**.
- **After it:** load the file again in the same place. You see what will move before anything is changed. What is not in the file stays in your home.
- **What the twin file has:** the drawing, furniture, lamps, rooms, systems, the plant list and the home binder of the house you see, with what is inside the walls, and which camera is shown when something happens. Whoever has the file can read all of it.
- **What it leaves out** is said when you download it: pictures in the media folder, your own 3D models, what each screen has chosen, drafts and your other houses. Take a file from each house.
- **A damaged file:** what cannot be read is skipped and named, and the rest is loaded. A file from a newer Windowlit changes nothing: update Windowlit first.
- **One change:** **Design → File and export → Undo changes** lists the latest ones, from every screen.
- Everything is also part of a normal Home Assistant backup.
- **An earlier version of Windowlit:** install it and restart Home Assistant from its own menu. If you use **Save only what changed**, that restart writes the latest changes into your home, so the earlier version has them too. After a power cut, let Home Assistant start once before you change the version.
- **You put back `/config/.storage/windowlit` by hand:** stop Home Assistant first, and put back `windowlit.changes` from the same backup too. If the backup has none, delete the one that is there. Otherwise the latest changes can be made again on top of the file you put back.

## Still stuck?

[Open an issue](../../../issues) with your Home Assistant version, the browser, and the steps that lead to the problem. Take away names, addresses, camera pictures and passwords first.
