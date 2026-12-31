# Can Windowlit save the last minute?

Not a whole minute, and not for every camera. **Save what just happened** saves half a minute from when you press, and up to about half a minute before it if the camera's stream was already running.

In **Check → Cameras → Clips**, expand **Camera day**. Times follow the home’s time zone. Events within 30 seconds are grouped together. **No recording** means the media list has no footage for the interval. **Camera not responding** comes from the camera’s state history. **Coverage unknown** means the available information cannot confirm coverage. Gaps do not tell you whether anyone was there.

## Save what just happened

The button is under the live picture of a camera (**Check → Cameras → Live**). It is there only when Home Assistant has the action `camera.record` and the camera gives a video stream, and never on a screen that only shows, in Time travel, or with a guest, a child or a babysitter.

The film is saved on the Home Assistant server, in the folder `windowlit` in the media folder, and is found there under **Media**. Windowlit then looks for the file and says how long it became. It is never saved in the public folder `www`, and it is not deleted by itself.

| What it says | What to do in Home Assistant |
|---|---|
| It starts when you pressed | Turn on **Preload stream** in the settings of the camera. Then the stream is always running and there is something from before |
| Home Assistant has no private folder to save in, or may not write to it | Add a folder under `media_dirs` or `allowlist_external_dirs` in `configuration.yaml` and restart |
| It gives Home Assistant no video stream | The camera can only give still pictures. It cannot be recorded this way |
| Your account may not record | Sign in with an account that may control the camera |
| There is no file | The camera gave no picture. Look at it in Home Assistant |

Windowlit changes none of these settings. **Preload stream** uses more power and network, so turn it on only for the cameras that need it.

## Why not a whole minute?

Home Assistant keeps only the latest few pieces of a stream that is running, about half a minute in all. When nobody watches and Preload stream is off, it keeps nothing. For everything that happened earlier, the camera has to record by itself, or a recorder such as Frigate has to.

Windowlit plays what a Reolink camera has recorded under **Clips**. An event time there is no proof that there is a film.
