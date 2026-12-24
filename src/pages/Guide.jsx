import { Link } from 'react-router-dom'
import GuideFlow from '../components/GuideFlow.jsx'
import { Status } from '../components/ui.jsx'
import { MATCH_PERCENT } from '../lib/score.js'
import { MAX_ATTEMPTS } from '../lib/store.js'

const ADDING = ['Press Add student in the register', 'Enter the name, class and roll number', 'Choose a photo with one clear face', 'Mark them like anyone else']

const organization = <Link to="/organization" viewTransition>organization page</Link>

const HELP = [
  ['How do I change class?', 'Press CSE A or CSD A above the register. The app remembers the class you were in.'],
  ['How do I take attendance on a holiday?', <>Open <Link to="/organization/holidays" viewTransition>Holidays</Link> in Organization, choose the date and open the college with a reason, such as a seminar. Attendance then works as on any other day. You can also add a holiday there.</>],
  ['How do I get a good match?', 'Face a window or a lamp, with no bright light behind. Take off masks, caps and dark glasses. Keep one person in the picture, with the device at eye level and about an arm’s length away.'],
  ['The camera is blocked or doesn’t open', 'Press the icon beside the web address and set Camera to Allow. Close video calls and other apps that use the camera. The site must be open on https, or on localhost.'],
  ['The blink isn’t noticed', 'Close both eyes fully for a moment, then open them and look at the camera. Glasses that reflect light can hide the eyes.'],
  ['The right student doesn’t match', 'Improve the light and try again. An old or blurred college photo also lowers the score. If the app says the face looks more like someone else, check that you chose the right name.'],
  ['Who decides after five misses?', <>The {organization} shows the college photo beside all {MAX_ATTEMPTS} attempts. Approve marks the student present, and Decline marks them absent. Either can be undone.</>],
  ['Where is the monthly record?', <>Press a student’s name in the <Link to="/" viewTransition>register</Link>. Use the arrows to change month, and press a day to see how it was marked.</>],
  ['Where is the data kept?', 'In this browser only, including students you add. Faces are compared on this device and no photo is uploaded. Use the same device and browser every day, because clearing the browser’s site data erases the record.'],
]

export default function Guide() {
  return (
    <div className="wrap guide">
      <GuideFlow />

      <section>
        <h2>Adding a student</h2>
        <ol className="short">{ADDING.map((t) => <li key={t}>{t}</li>)}</ol>
      </section>

      <section>
        <h2>What each mark means</h2>
        <dl>
          <div><dt><Status status="present" /></dt><dd>The photos are at least {MATCH_PERCENT}% similar and no other student is closer, or the organization approved it.</dd></div>
          <div><dt><Status status="absent" /></dt><dd>The face didn’t match, or the student wasn’t marked that day.</dd></div>
          <div><dt><Status status="review" /></dt><dd>All {MAX_ATTEMPTS} tries missed. The photos are on the {organization}.</dd></div>
          <div><dt><Status status="holiday" /></dt><dd>Saturdays, Sundays and public holidays are red and never count as absent, unless the college opens that day.</dd></div>
        </dl>
      </section>

      <section>
        <h2>Common questions</h2>
        <div>{HELP.map(([q, a]) => <details key={q} name="help"><summary>{q}</summary><p>{a}</p></details>)}</div>
      </section>
    </div>
  )
}
