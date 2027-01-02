# Doors, cameras and guests

Windowlit shows locks, doors, alarms and cameras that Home Assistant already has. It is a display and a remote control, not an alarm system.

## Doors, windows and locks

Give each lock and each door or window sensor an [area](FIRST-ROOM.md) in Home Assistant. Then it is found without any settings.

- In 3D, **Layers → Open** marks doors and windows that are open, with colour and a sign.
- **Check** says what is open or unlocked, and **House check** under **Control** goes through it item by item.
- To let a drawn door follow its sensor, tap the door in [the drawing tool](../HOWTO-DRAWING.md) and choose it under **Sensor in HA**.
- An interior door never needs to warn you. Tap the door in 3D and choose **Interior door** under **Kind of door**. It counts on all screens. Only an administrator sees the choice.

![Layers with Open turned on: the front door and a window are open, and both are marked in the house](../images/open-doors.webp)

An unlocked door can be locked from its sign, and an open gate closed. Both ask first, and say so when there is no answer.

**A lock or an alarm that wants a code** has a button that says so, such as **Lock with code** or **Disarm with code**. It opens Home Assistant's own dialog, and you write the code there. Windowlit never asks for a code, keeps it or sends it. **Good night** does not lock such a door: it tells you which one it is.

On [the whole dashboard](../DASHBOARD.md#the-whole-dashboard-as-one-card), Home says whether everything is locked and closed. **More → Security** lists every lock, door and alarm. Beside each outer door is a picture from the camera that sees it best, and who used the lock. The pictures are hidden while guests, a child or a babysitter use the home.

## Cameras

Cameras are found by themselves. Open **Check** and the row about the cameras:

![Check with the list of cameras, and a cone on the ground that shows what the camera at the entrance sees](../images/cameras.webp)

1. Choose **Position** beside a camera. Then choose **Move in 3D** and tap the ground where it is mounted, and **Aim in 3D** and tap where it is pointing. A camera that you have added from [the catalogue](FURNISH.md#add-something) and connected is aimed by turning it there.
2. A cone on the ground now shows roughly what it sees. Set how wide and how far with **Field of view** and **Range**. The cone is drawn while the list is open, or when the camera sees a person, a vehicle or an animal.
3. **Line up with the picture**, also under **Position**, makes the cone exact. [How to do it](#line-up-a-camera-with-its-picture).
4. Use **Snapshot**, **Live** or **Clips** to look. **Hide** takes away a camera that does not watch the home.

The daily list under **Clips** shows events and gaps. A sensor can detect movement while the camera is offline. [How recordings work](CAMERA-RECORD.md) explains the limits.

**Save what just happened** under the live picture asks Home Assistant to record the camera for half a minute. The answer says how long the film became and where it is, or why nothing was saved. The button is there only when Home Assistant and the camera can do it.

A camera that can turn and has saved positions also has **Look here**. Choose it and tap a spot in the house or the garden: the camera turns to the position that sees it best, and says which. The first time, you choose each position once so that its direction is known.

Only administrators open camera pictures in the 3D view. Two pictures come by themselves for everybody at home: the one when someone rings, and the one [when something happens](#when-something-happens), if you have chosen it. **Design → Sensor plan → Camera coverage** shows what no camera sees.

### Line up a camera with its picture

Open **Check** and the row about the cameras, and choose **Position** beside the camera. **Line up with the picture** lays a still image from the camera on the ground, seen from above. Change one value at a time until a path, an edge or a corner in the picture lies on the same one in the drawing:

1. **Direction** turns the picture around the camera. You can also tap the ground where the middle of the picture belongs.
2. **Tilt** moves it nearer or farther away.
3. **Field of view** makes it wider or narrower.
4. **Height** is how high above the ground the camera is mounted.

Choose **Save** when it fits. Nothing is changed before that. Only what lies on the ground can fit: walls, cars and people are stretched away from the camera. Edges near the camera are easiest to compare.

**Tap the same spots instead** works the values out for you. Tap a spot on the ground in the picture, such as the corner of a path or the foot of a post, and then the same spot in the drawing. Windowlit works out how sure it can be, and takes nothing that it is not sure of.

- Four spots are needed at least, or three when the model of the camera decides the direction. Up to eight can be used.
- Choose spots that are spread over the picture, both near and far away and on both sides. If they say too little, the panel asks for one more.
- If one spot does not fit with the others, the panel says which one, and you can remove it.
- Set the height of the camera first if you know it. It makes the rest surer.
- **Undo** takes away the last one. **Change the values** takes you back to the sliders, where you can adjust the result. With a keyboard, use the sliders.

A camera that is connected to a model in the house has its direction and height from the model, so only **Tilt** and **Field of view** are shown.

When a camera has been lined up, **On the ground** beside **Live** keeps its picture on the ground it covers, with a new still image every ten seconds, until you choose it again. If the camera reports its tilt and is no longer tilted as when it was lined up, the picture is taken away instead of lying in the wrong place. A camera that turns without reporting its tilt is trusted to be tilted the same.

The picture is never saved, and only administrators can open it.

## When water leaks

Place the main water shut-off from [the catalogue](FURNISH.md#add-something) where it is in your home. A leak alert then says which way to go to it, room by room. Nothing is turned off for you.

## The ways out at smoke or gas

When an alarm for smoke, gas or carbon monoxide sounds, the red box at the top of the 3D view says which way leads out from each room: "Out from Hall: Bedroom, Office". **The way from each room** shows it door by door, with the stairs.

- A way never goes through the room where an alarm sounds. A room that can only be left that way is told apart, with what to do if there is smoke there.
- A balcony and a door upstairs are not ways out. A garage door is taken last, since it may need electricity.
- It follows your drawing: a door that is not drawn is not known, and a room without a drawn door is told so.
- The alarm must have a room: give it an area in Home Assistant, or place it in the house.

It is a help and no promise. Smoke moves, and Windowlit does not know where it has spread or whether a door is locked. Plan and practise your ways out beforehand, and never rely on a screen for it.

## Where a sensor is missing

A washing machine without a leak sensor, a window that nobody watches, a bedroom without a thermometer: **Design → Sensor plan** goes through your home and says what is missing. It is for administrators.

![The sensor plan: the list of what is missing, and the places marked in the house](../images/sensor-plan.webp)

1. Open **Shopping list**. Water comes first, then doors and windows, then thermometers. Tap a line to see where it is.
2. Choose **Never opens** for a window that is always closed, and **Not needed** where no leak sensor is needed. They leave the list on all screens.
3. **Show in 3D** marks the places in the house: L for a leak, F for a window or a door, T for a thermometer.

**Camera coverage** shows what no camera sees, and suggests where a new one would help the most. Tick one or more cameras in the list to see only their squares: a dot means that two or more of them see it. The totals still count every camera. **Motion coverage** shows which rooms no motion sensor sees. Both are estimates: furniture, trees and darkness are not counted.

## When someone rings

On the whole dashboard, name the button and the camera. The picture is then shown for a minute, over whatever is open:

```yaml
type: custom:windowlit-dashboard-card
doorbell: { entity: event.front_door_ring, camera: camera.front_door }
```

A doorbell with a camera of its own needs only the button: leave out the camera, and the doorbell's own is shown. Without one it is the camera on Home.

For a tablet with the normal 3D card, see **Idle and doorbell** in [Screensaver](../SCREENSAVER.md#for-a-normal-card-on-a-wall-tablet).

## When something happens

A gate opens, the car comes home or a camera sees a parcel: the 3D view can show the camera in the corner for 15 seconds. A short line, such as *Garage is open*, stays for as long as it is so. The picture of a gate comes when it begins to open. Nothing is shown until an administrator has chosen it, and the choice holds for the whole home.

1. Open **Settings → Your home → When something happens**.
2. Choose a camera beside each gate, car or parcel sensor. If a camera is placed near the gate in the drawing, it is first in the list and marked as suggested. **Only a line of text** shows no picture.
3. Tap the picture to close it. The line stays.

If more than one thing happens at once, the gate goes first, then the car, then the parcel. The picture never lies over a warning, the doorbell or something you have open, and it does not come back afterwards. *Came home* is shown for ten minutes. With a guest, a child or a babysitter nothing is shown. A shared screen on the wall shows it, as it shows the doorbell.

A single screen can leave it out: turn off **When something happens** under **Settings → Screensaver → The 3D card on a wall tablet**.

## Good night, and before you go

In the evening the dashboard's Home gets a **Good night** row, and in the morning **Before you go**. They show what is open, unlocked or on, and can turn everything off. **Good night** asks about locking a door that is unlocked before the lights go out. With **Full picture** on a wide screen the house beside it shows which rooms go dark, before you press. You can change the hours, or set one to `false` to leave it out:

```yaml
type: custom:windowlit-dashboard-card
evening:
  night: ["21:00", "02:00"]
  leaving: ["06:00", "09:30"]
```

The 3D card has a **Good night** button of its own. Turn it on under **Settings → Screensaver**. The rooms go dark one at a time, and the view follows. On a child's screen it is only the child's room.

![Good night: the rooms go dark one at a time](../images/good-night.webp)

## Guests can see a wall

A camera and calendars are never shown on the dashboard's Home until you choose them. With **Guest mode** you name a switch. While it is on, locks, cameras, calendars, people and history are hidden. Alarms are always shown. If Home Assistant's own menu cannot be reached, for example on a kiosk screen, Home has a button that opens it.

```yaml
type: custom:windowlit-dashboard-card
guest: input_boolean.guests
```

While it is on, Windowlit does not lock, open or disarm anything either, on any of its cards. People who live in the home, with an account linked to a person, still can.

## What is a lock, and what is only hidden

In the 3D card a guest, a child, a babysitter and a shared screen on the wall see no live picture, no clips and no camera list, and what is playing stops when the screen changes to one of them.

Then search, links to a thing and the key F in the 3D view say nothing about people, locks or cameras either, and the search says that something is not shown. Smoke and leaks are always found, and so is a lock or a camera with an alarm.

**Guest mode, babysitter mode, the Child and Babysitter profiles and "only shows" are no protection.** They decide what Windowlit shows and sends from one screen. Whoever holds the screen can open Home Assistant itself, and there the account decides.

| Account in Home Assistant | What Home Assistant does |
|---|---|
| Administrator | Lets everything through |
| User | Lets everything through that controls a device: locks, gates and alarms too |
| Read-only (a group in Home Assistant that its own page for people does not offer) | Refuses every device. A script can still be started: the devices in it are refused, but a message or a web call in it is sent |

Not being an administrator only keeps somebody out of the settings. It does not keep them from unlocking the door.

For a tablet that guests or children can reach:

- Give it an account of its own, never yours, and never an administrator's.
- Put a code on the lock and the alarm. Then Home Assistant asks for it, whoever is pressing.
- Do not let a script or a scene unlock the door if the tablet can start it.
