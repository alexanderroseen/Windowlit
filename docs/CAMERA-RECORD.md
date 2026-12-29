# Can Windowlit save the last minute?

Windowlit can play a recording that already exists. It cannot promise a retrospective 60-second recording for every camera. No save action is implemented.

In **Check → Cameras → Clips**, expand **Camera day**. Times follow the home’s time zone. Events within 30 seconds are grouped together. **No recording** means the media list has no footage for the interval. **Camera not responding** comes from the camera’s state history. **Coverage unknown** means the available information cannot confirm coverage. Gaps do not tell you whether anyone was there.

## Evidence in this version

- `fn/clip.js` uses `camerasIMedia`, `todaysMow` and `mowAt` to browse the Reolink media source and select files by their start and end times. `link` resolves a temporary playback URL. This does not copy files to Home Assistant.
- `fn/time.js` uses `retrieveHistoryLog` and `entry` for state history. An event time is not proof of video coverage. `openClip` and `Clips` check access. The day list marks intervals without files separately from an unavailable camera.
- The integration contains no call to `camera.record`. It has no archive of the preceding minute.

## What would have to be verified on the installed version

These are implementation notes from memory. No live system or external documentation was consulted.

Home Assistant's recording action needs a camera that supplies a recordable stream, the stream integration and a writable, permitted filename on the Home Assistant server. The result is typically an MP4 at that server path, for example in a configured private media directory. It does not go into the viewer's downloads or back to the camera. Avoid public web directories.

Duration specifies a recording interval. Simply asking for 60 seconds starts a recording from now. Lookback depends on an already active stream and the recent segments still buffered. A cold stream, a short buffer, stream interruptions and segment boundaries can leave less than a minute. Check the installed version's lookback limit and actual timestamps. A continuous camera archive or recorder with verified coverage would be needed for a reliable retrospective export.

Without permission to control the entity, an allowed destination and filesystem write access, treat the request as failed. Surface the denial or write error, never claim a file was saved, never retry to a public location. A future implementation must verify the result and duration, restrict access to the saved file, define retention and recheck guest and babysitter modes before and after each asynchronous operation.
