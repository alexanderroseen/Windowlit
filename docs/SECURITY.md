# Doors, cameras and guests

Windowlit shows locks, doors, alarms and cameras that Home Assistant already has. It is a display and a remote control, not an alarm system.

## Doors, windows and locks

Give each lock and each door or window sensor an [area](../README.md#draw-your-first-room) in Home Assistant. Then it is found without any settings.

- In 3D, **Layers → Open** marks doors and windows that are open, with colour and a sign.
- **Check** says what is open or unlocked, and **House check** under **Control** goes through it item by item.
- To let a drawn door follow its sensor, tap the door in [the drawing tool](../HOWTO-DRAWING.md) and choose it under **Sensor in HA**.
- An interior door never needs to warn you. Tap the door in 3D and choose **Interior door** under **Kind of door**. It counts on all screens. Only an administrator sees the choice.

An unlocked door can be locked from its sign, and an open gate closed. Both ask first, and say so when there is no answer.

**A lock or an alarm that wants a code** has a button that says so, such as **Lock with code** or **Disarm with code**. It opens Home Assistant's own dialog, and you write the code there. Windowlit never asks for a code, keeps it or sends it. **Good night** does not lock such a door: it tells you which one it is.

On [the whole dashboard](../DASHBOARD.md#the-whole-dashboard-as-one-card), Home says whether everything is locked and closed. **More → Security** lists every lock, door and alarm. Beside each outer door is a picture from the camera that sees it best, and who used the lock.

## Cameras

Cameras are found by themselves. Open **Check** and the row about the cameras:

1. Choose **Position** beside a camera, then tap the ground where it is mounted and where it is pointing.
2. A cone on the ground now shows roughly what it sees. It is drawn while the list is open, or when the camera sees a person, a vehicle or an animal.
3. Use **Snapshot**, **Live** or **Clips** to look. **Hide** takes away a camera that does not watch the home.

A camera that can turn and has saved positions also has **Look here**. Choose it and tap a spot in the house or the garden: the camera turns to the position that sees it best, and says which. The first time, you choose each position once so that its direction is known.

Only administrators see camera pictures in the 3D view. **Plan → Sensor plan → Camera coverage** shows what no camera sees.

## When someone rings

On the whole dashboard, name the button and the camera. The picture is then shown for a minute, over whatever is open:

```yaml
type: custom:windowlit-dashboard-card
doorbell: { entity: event.front_door_ring, camera: camera.front_door }
```

For a tablet with the normal 3D card, see **Idle and doorbell** in [Screensaver](../SCREENSAVER.md#for-a-normal-card-on-a-wall-tablet).

## Good night, and before you go

In the evening the dashboard's Home gets a **Good night** row, and in the morning **Before you go**. They show what is open, unlocked or on, and can turn everything off. **Good night** asks about locking a door that is unlocked before the lights go out. You can change the hours, or set one to `false` to leave it out:

```yaml
type: custom:windowlit-dashboard-card
evening:
  night: ["21:00", "02:00"]
  leaving: ["06:00", "09:30"]
```

## Guests can see a wall

A camera and calendars are never shown on the dashboard's Home until you choose them. With **Guest mode** you name a switch. While it is on, locks, cameras, calendars, people and history are hidden. Alarms are always shown.

```yaml
type: custom:windowlit-dashboard-card
guest: input_boolean.guests
```

While it is on, Windowlit does not lock, open or disarm anything either, on any of its cards. People who live in the home, with an account linked to a person, still can.

## What is a lock, and what is only hidden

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
