# My courses

One page that links to all my course study sites.

To add a course or put one online, edit the `COURSES` list near the top of the script in `index.html`.

`plan.html` is the study plan: what to learn in each study block until the exams end on 12 February 2027. The timetable (`WEEK`), the course addresses (`COURSES`) and the lessons (`LESSONS`) are at the top of its script. When a course goes online, fill in its `url` in both files.

`sync.js` joins what was done in the copy on the computer with what was done online, in the same browser: open `plan.html` from the folder and press “Sync with online”. It also joins a phone or another computer: press “Add your phone” and scan the picture. Those devices meet in a small online store, `server/sync.mjs`, a Neon Function in the Neon project `study-sync` that only ever gets a locked package. If a course site changes how it saves progress, update its line in `RULES` there.
