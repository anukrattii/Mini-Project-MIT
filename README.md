# MIT Ujjain Attendance

Face attendance for a classroom. One teacher's device marks every student: the student looks at the camera,
blinks once, and the photo is compared with their college photo. It is front end only, with no server and no database.

## Run it

```
npm install
npm run dev
```

Open http://localhost:5173 in Chrome or Edge.

## Put it online

Push this folder to GitHub, then import the repository in Vercel. Vercel detects Vite and needs no settings.
The camera only works on `https://` (which Vercel provides) or on `localhost`.

## Pages

| Route | What it does |
| --- | --- |
| `/` | Today's register: switch between CSE A and CSD A, mark attendance, add a student |
| `/student/:id` | One student's attendance, month by month |
| `/student/:id/mark` | The camera check |
| `/organization` | Students who failed five times, with their class and all five photos, to approve or decline |
| `/organization/holidays` | All holidays. Open the college on a holiday, or add a holiday, for one class or all |
| `/guide` | How to use it |

## How a face is checked

1. **MediaPipe Face Landmarker** finds 478 points on the face and reports how closed each eye is.
2. The face must be centred, close enough, upright and well lit for about two seconds.
3. The frame turns green and a **blink** (eyes shut, then open) takes the photo. A printed photo never blinks, so it never gets captured.
   The teacher then chooses Use this photo or Try again. Only used photos count as a try.
4. The face is rotated and scaled so the eyes, nose and mouth sit at fixed positions.
5. **SFace**, OpenCV's face recognition model, turns the face into 128 numbers. The same is done for the college photo.
6. The two sets are compared with cosine similarity. The score must be at least 0.40.
   OpenCV publishes 0.363 for this model, but two different people here reached 0.35, so this leaves a margin.
7. The face must also be closer to this student than to any other student, so nobody can be marked in someone else's place.

A match marks the student present. A miss marks them absent with up to five tries. The fifth miss sends the day to `/organization`.

`opencv-python` and the Python build of `mediapipe` need a server. This project uses the same model files in the browser
instead, through `@mediapipe/tasks-vision` and `onnxruntime-web`. MediaPipe also finds the face, so YuNet isn't needed.

## Add students

Press **Add student** in the register. The app finds the face in the photo, crops it and saves the student in this browser.

To add a student for everyone who opens the site, put a clear, front-facing photo in `public/students/` and add a row to
`src/data/students.js`. Classes are listed at the top of the same file.

## Holidays

Saturdays, Sundays and the public holidays in `src/data/holidays.js` show in red. Attendance is closed on those days and nobody
counts as absent. To hold class on one, such as a Saturday seminar, open that date in Organization > Holidays.
The list covers 2026 and 2027, from the Central Government list and published Madhya Pradesh lists. Eid and Muharram follow
the moon and can move by a day. Check the dates against the college's own calendar, and add 2028 when it is announced.

## Good to know

- Records, added students and holiday changes live in this browser's `localStorage`. Another device or browser starts empty, and clearing site data erases them.
- Days before the first use are filled with sample attendance so the monthly record has something to show. Days after it are real,
  and so is everything about students you add.
- A video of a student blinking could still fool the check. Stopping that needs a depth camera or random head-turn prompts.
- Student photos in `public/students/` are visible to anyone who has the site's address or can see the repository.

## Credits

Eleven of the students are fictional samples. Their photos are from Unsplash:
[Aarav](https://unsplash.com/photos/iKd862vZ1IA), [Kabir](https://unsplash.com/photos/x8KQeAloV0o),
[Meera](https://unsplash.com/photos/wvTYdzF5K_A), [Riya](https://unsplash.com/photos/Akugnc8ROwg),
[Rohan](https://unsplash.com/photos/cZxNs7ZS1O0), [Ananya](https://unsplash.com/photos/VUGBcg9ZHBI),
[Arjun](https://unsplash.com/photos/Hkq79IlzegU), [Dev](https://unsplash.com/photos/ZN282Yept8M),
[Kavya](https://unsplash.com/photos/c07j-zSHezM), [Nikhil](https://unsplash.com/photos/a26KbF2Mz1I),
[Tara](https://unsplash.com/photos/9NtwJnIXrRM).
The logo belongs to Mahakal Institute of Technology, Ujjain. This is a student project, not an official college site.
Models: [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) and
[SFace from OpenCV Zoo](https://github.com/opencv/opencv_zoo/tree/main/models/face_recognition_sface), both Apache 2.0.
