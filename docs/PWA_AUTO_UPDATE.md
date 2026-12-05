# Automatic application updates

During online use, the coordinator checks the root service worker at startup, after returning to the foreground or coming online, and at five-minute intervals. Foreground and connectivity checks are throttled to 30 seconds. Settings also offers Check for Updates.

The new worker installs in a separate release cache and validates the new files. It also prepares upgrades for worlds already downloaded. It waits while the game is active. Safe screens include the main menu, adventure picker, pause screen and finished story. Movement, map use, portrait blocking, transitions and all story beats retain the running build.

Every open client must vote ready before the waiting worker activates. Each client stops accepting input, clears pointers, completes its synchronous progress write, verifies settings and stores the intended resume screen. Web Locks serialize the update saves where supported. The worker checks for newly opened clients again, displays the update overlay and requests activation. A missing vote or failed save cancels that attempt and releases the clients. The next eligible attempt can retry. Only a prepared client seeing the expected controller reloads, and the restored page consumes its resume marker once.

A broken download leaves the previous worker and cache available. The first handoff from the older uncoordinated release uses the browser's normal waiting lifecycle until its old tabs are closed. After that handoff, coordinated activation can update open game tabs. A browser that has fully closed NYET checks again when it launches. [Service worker activation](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerGlobalScope/skipWaiting)
