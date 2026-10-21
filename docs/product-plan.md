# Elsewhere — native app research and design plan

**Working concept:** Make room for what matters to you.

**Prepared:** 19 October 2026
**Stage:** Android beta 0.2.0 built with React Native/Expo, portable backups, and native encrypted storage. Physical-device verification, a signed iPhone build, and native app protection remain pending.
**Platforms:** Native iPhone and Android.

**Initial audience assumption:** Ages 13–17 who want help changing their own scrolling habits. Launch market, languages, budget, and team remain to be selected.

## 1. Product decision

Build a teen-led tool that helps someone follow through on a small, personally chosen action. App boundaries support that action. The main experience should take seconds, then let the person leave.

**Core job:** “When I notice I am scrolling longer than I intended, help me make room for something I actually want to do.”

**Core loop:** Choose an action, optionally linked to a personal goal → make a small plan → optionally protect the time → leave the app → check in when convenient.

“Meaningful” belongs to the teen. It can include making music, talking with a friend, reading, studying, moving, or resting. Intentional phone use for music, accessibility, navigation, and connection can support the plan.

The product hypothesis is that a concrete, achievable next action plus a voluntary boundary will help teens follow through. Desk research supports testing this direction; it does not establish that this particular product works.

## 2. What the research changes

| Evidence | Product implication | Practical limit |
| --- | --- | --- |
| Pew's 2025 U.S. teen survey found that 45% felt they spent too much time on social media and 44% reported cutting back. The same research found substantial friendship and creativity benefits. [Pew, April 2025](https://www.pewresearch.org/internet/2025/04/22/teens-social-media-and-mental-health/) | Start with the teen's own wish to change. Preserve intentional connection. | Self-report from U.S. teens; it is not an addiction diagnosis or evidence of causation. |
| A 2026 Pew report, based on 1,458 U.S. teen/parent pairs surveyed in 2025, found different uses across TikTok, Instagram, and Snapchat, including entertainment and messaging. [Pew, April 2026](https://www.pewresearch.org/internet/2026/04/15/teens-experiences-on-tiktok-instagram-and-snapchat/) | Let the teen choose apps and times. Discuss what needs to remain available. | Blocking an entire app can also block useful functions within it; do not promise feed-only blocking. |
| The AAP's “Crowding Out” guidance asks what media displaces, including sleep, connection, and other valued activities. [AAP, 5 Cs](https://www.aap.org/en/patient-care/media-and-children/center-of-excellence-on-social-media-and-youth-mental-health/how-to-use-the-5-cs-of-media-use-tips-for-pediatric-clinicians/) | Lead with what the person wants time for. Include rest and relationships in activity suggestions. | This is professional guidance, not an evaluation of this app. |
| APA emphasizes that effects differ by person, content, context, and platform features, with limits to causal and long-term evidence. [APA advisory](https://www.apa.org/topics/social-media-internet/health-advisory-adolescent-social-media-use) | Use supportive language and configurable boundaries. Avoid a universal healthy-minute quota or clinical claims. | Adult coaching and privacy needs also vary with development and circumstances. |
| A small Wellspent RCT involving 70 adults aged 18–45 reported approximately 29 fewer daily minutes in the target app versus control. It did not find robust improvements in problematic social-media use or self-efficacy. [JMIR mHealth, 2026](https://mhealth.jmir.org/2026/1/e56824/) | Test customizable pauses, self-chosen limits, and concrete alternative actions. | Adult, small, short, iOS-only study with missing usage data and developer affiliations; no established teen effect. |
| A 2025 adult trial of blocking smartphone internet found attention and well-being benefits, but only 119 of 467 participants met the blocking-compliance criterion. [PNAS Nexus, 2025](https://academic.oup.com/pnasnexus/article/4/2/pgaf017/8016017) | Begin with short, voluntary windows and preserve essential access. | A broad internet block in adults differs from selected-app boundaries for teens. |
| A rapid review included 41 youth digital-well-being studies, with varied and frequently combined interventions. [JMIR, 2024](https://www.jmir.org/2024/1/e59968/) | Combine planning, friction, and reflection; run teen research before making efficacy claims. | Heterogeneous measures and rapid-review limitations do not establish a single best app design. |

Most population evidence above is U.S.-based. Research with teens in the selected launch market is a prerequisite for finalizing tone, activities, consent, and family setup.

## 3. Competitive landscape

Official product pages checked for current patterns; this is a desk review, not a hands-on usability test.

| Product | Existing pattern | Implication for Elsewhere |
| --- | --- | --- |
| [Forest](https://www.forestapp.cc/) | Focus sessions, growing trees, blocking, and group focus. | Visual progress is familiar; avoid rewards that make stopping feel like a loss. |
| [one sec](https://one-sec.app/) | Intentional pauses before selected apps, customizable interventions, and blocking. | An interruption at the opening moment is already established. |
| [Opal](https://opalapp.com/) | Focus rules, sessions, scores, and milestones. | Automation matters, but progress should remain understandable. |
| [ScreenZen](https://screenzen.co/) | Pauses, limits, schedules, and activity checklists. | Alternative activities alone are not a unique selling point. |
| [Freedom](https://freedom.to/) | Cross-device and scheduled sessions; a calm experience without streaks or leaderboards. | A low-engagement product direction is viable as a design pattern. |

**Positioning hypothesis:** Teen agency + a personally relevant next action + realistic native protection + private, honest reflection. Validate this combination through comparative concept tests; do not claim it is an uncontested market gap.

## 4. Proposed mobile experience

### Visual direction

Use a warm paper-like background, deep green text, generous spacing, and restrained lime highlights. Pair a humanist display face with readable platform-native body text. Support the operating system's appearance, text scaling, reduced motion, screen readers, and familiar navigation.

Visual feedback: retain the existing palette and give the app more character. Compare **Bold editorial** (confident type, a paper/book collage, a dominant next action, and more distinct navigation) with **Pocket journal** (a warm illustrated reading scene, expressive serif headings, and tactile paper details). Both preserve the personal-goal and focus flows. Add brief press feedback with reduced-motion support; keep decoration out of the way of the next action. Choose a direction after reviewing these concepts before applying its full illustration system across all native screens.

The tone is calm and mature. Copy examples: “What would you like time for?”, “Rest counts”, and “Change of plan?” Avoid labels such as “addict,” “failed,” or “time wasted.” Elsewhere is a provisional name pending audience testing and availability checks.

### Screen map

| Screen | Primary job | Main action |
| --- | --- | --- |
| First run | Choose one personal intention; explain privacy simply. No account required. | Choose a starter action |
| Today | Put one saved next action within easy reach. | Make time |
| Ideas | Offer a small set of activities matched to time, energy, access needs, and available materials. | Choose an action |
| My goals | Create personal objectives, optional measurable targets, and a next action. | Add a goal |
| Goal detail | Show confirmed progress and make the next step easy to start. | Make time for this |
| Make a plan | Set the next physical step and a flexible duration; explain optional protection. | Start my time |
| Protection setup | Explain the specific system permission, then use native app selection and authorization. | Continue to system setup |
| Quiet session | Show the chosen action, next step, and actual protection status. Let the screen lock normally. | Put the phone down; controls remain available |
| Change of plan | Let the person finish early, change the plan, or continue. | Finish for now |
| Check-in | Optionally confirm an activity or record an amount toward a linked goal. | Save or skip |
| Progress | Show personal goals, confirmed updates, and optional reflections with clear labels. | Review privately |
| Settings | Manage permissions, reminders, accessibility, local data, and deletion. | Change settings |

**Navigation:** Today / Ideas / Progress, with settings in the app chrome. Progress brings together goals and private activity history. Today offers a route to personal goals alongside the suggested next action. On a repeat visit, starting a saved plan should take two taps once defaults are established.

Two home directions are worth testing: **My next step**, for teens who already know what they want to do, and **Help me choose**, for moments of boredom or indecision. The accompanying concept preview explores both. Its content and protection states are simulated; it is not a native application or a blocker.

### Example journey

1. A teen notices scrolling has displaced reading.
2. They choose “Read a few pages”; the suggested first step is “Open your book.”
3. They select ten minutes and optionally protect the window from selected apps.
4. After successful native setup, the app states what is protected. If permission is unavailable, it offers the plan with “Protection off.”
5. The teen puts the phone down. The app does not require watching a timer or earning rewards.
6. Protection ends at the planned time. A notification is optional, and reopening is unnecessary.
7. On a later return, the teen can confirm the activity, say it did not happen, or skip reflection.

### Personal objectives, goals, and progress

Users can add their own objectives instead of relying on the activity library. Keep creation short: a title, an optional small next action, and an optional measurable target with one consistent unit. An objective can remain open-ended without a completion percentage or deadline.

| Objective | Optional target | Small next action | Progress shown |
| --- | --- | --- | --- |
| Read more | 200 pages | Read a few pages | 35 of 200 pages, confirmed by the user |
| Learn guitar | 12 practice sessions | Practice one chord | 3 of 12 sessions, confirmed by the user |
| Feel more connected | No numeric target | Check in with someone | Recent confirmed actions; no invented percentage |

The first version includes creating, editing, pausing, and archiving goals; linking a session to a goal; and recording or correcting progress. A user can log something they did without running a focus session. Goal-linked check-ins replace the ordinary reflection question rather than adding another required task.

Only explicit user confirmation advances activity progress. Ending a timer never marks a book read or a practice completed. For pages or minutes, ask for the amount actually completed; for session counts, ask the user to confirm a completed practice. Skipping a check-in leaves progress unknown. Preserve past entries when a target changes, allow corrections, and avoid overdue warnings or streak penalties. Optional dates and weekly repeating targets can follow after testing the simpler total-target model.

The revised concept includes creating and editing goals, recording and undoing check-ins, pausing/resuming a goal, and starting a linked session. Prototype state is illustrative and is not native device storage.

### Adding more ideas later

The activity library is expandable. Keep ideas as versioned content records with stable IDs, title, first step, duration/energy/accessibility tags, and material requirements. More ideas can be bundled in later app releases without redesigning the screens or changing existing goals. Examples include music, cooking, creative projects, learning, community activities, and additional rest options, adapted to the user's circumstances.

Keep personal goals and curated suggestions separate so updating an idea never overwrites user-created content. A future remote content refresh can be optional; the first version remains useful offline. Present a finite selection at a time rather than an endless feed.

### Recovery behavior

| Situation | Required response |
| --- | --- |
| Permission denied or revoked | Continue with an honest “Protection off” plan. Provide a voluntary route back to setup. |
| Essential access needed | Keep essential apps outside selected restrictions; provide a clear route to temporary access or ending protection. Validate the exact route on each OS. |
| Session ends early | Use neutral language. Allow finishing, shortening, or changing the activity without a penalty. |
| No activity completed | Keep any timer record separate; offer a smaller action or rest only if requested. |
| App closes, phone restarts, or time changes | Reconcile native enforcement with stored session state. Show unverified status as unknown rather than active. |
| Teen returns after several days | Show the ordinary welcome screen. No lost streak, backlog, or guilt message. |
| Device permissions or family rules prevent the proposed mode | Explain the limitation; support a transparent family authorization path where applicable or a plan without blocking. |

## 5. First-version scope

**Must have:**

- A personal starter action and saved quick start.
- User-created objectives and goals, optional numeric targets, a small next action, session linking, editable check-ins, and a private Progress view.
- A curated, finite activity library covering making, learning, movement, connection, and rest; include seated, indoor, no-cost, and low-energy options.
- Editable 5-, 10-, 20-, and custom-minute plans.
- Optional native protection for user-selected apps, with accurate status and recovery.
- Quiet sessions that work offline and restore correctly after reopening.
- Optional reflection and a private local history.
- Permission comprehension, essential access, accessibility, and data deletion.

**Later, if research supports them:** Scheduled invitations, widgets, optional patterns across personal history, and transparent family-supported setup improvements.

**Outside the first version:** Social feeds, public rankings, streak penalties, parent surveillance dashboards, AI coaching, automated psychological judgments, and cross-device enforcement. These add complexity without proving the core loop.

Notifications begin off. If requested, allow one chosen reminder and an optional session-end notice. The app should be useful without enabling either.

## 6. Native feasibility and architecture

### iPhone

Use Family Controls for authorization/selection, Managed Settings for shields, and Device Activity for supported schedule and usage events. Distribution requires Apple's Family Controls entitlement permission; request it early for the required app and extensions. [Apple Screen Time APIs](https://developer.apple.com/documentation/screentimeapidocumentation/), [entitlement request](https://developer.apple.com/documentation/familycontrols/requesting-the-family-controls-entitlement).

Apple distinguishes guardian-authorized child use from individual authorization. Do not assume every 13–17 account can use the same route. Test real teen accounts and Family Sharing arrangements in the launch market. Individual authorization does not make deletion or bypass impossible. [Family Controls](https://developer.apple.com/documentation/familycontrols), [individual authorization overview](https://developer.apple.com/videos/play/wwdc2022/110336/).

The system shield supports constrained content and buttons, so keep it brief; richer activity choices belong in Elsewhere. Check API availability before relying on a shield button to open the main app. Native activity selection uses opaque tokens; keep selection and system reports on-device. [ShieldConfiguration](https://developer.apple.com/documentation/managedsettingsui/shieldconfiguration), [ShieldActionResponse](https://developer.apple.com/documentation/managedsettings/shieldactionresponse), [FamilyActivityPicker](https://developer.apple.com/documentation/familycontrols/familyactivitypicker).

### Android

UsageStatsManager supplies usage information after Settings-granted access; it is not a blocking API. Package suspension is a managed-device capability rather than the normal consumer path. [UsageStatsManager](https://developer.android.com/reference/android/app/usage/UsageStatsManager), [device-management security](https://developer.android.com/work/dpc/security).

Prototype an opt-in, deterministic AccessibilityService intervention against current Google Play requirements. This path requires declaration/review, prominent disclosure, and affirmative consent; approval is not guaranteed. Restrict processing to what the intervention needs, without capturing screen content. Do not use autonomous AI actions for enforcement. [Google Play Accessibility policy](https://support.google.com/googleplay/android-developer/answer/10964491?hl=en).

Validate behavior across supported Android versions and major manufacturers, including background restrictions, permission revocation, and reboot. Promise supported selected-app interventions only after testing them. [Android background optimization](https://developer.android.com/topic/performance/background-optimization).

### Implementation recommendation

The implemented first build uses React Native and Expo SDK 57 for shared native screens, with framework-independent goal/session rules and a local repository. It is not a WebView wrapper. This supports development in the available Windows environment. Platform restriction APIs still require native Swift/Kotlin integrations and real-device validation; the current protection adapter reports unavailable. The browser companion runs the same screens through React Native Web for interaction checks.

- **Local-first:** Goals, progress entries, plans, preferences, and reflections remain on the device in OS-protected storage. No account or server is required for the MVP.
- **Explicit session states:** Draft, permission-needed, planned/unprotected, active/protected, protection-unknown, ended, and reflected. A UI timer never proves enforcement is active.
- **Native enforcement adapter:** Each platform returns supported capabilities and observed status; the UI must not infer parity.
- **Small content engine:** Curated action templates with duration, energy, accessibility, setting, and material tags. No generative AI dependency.
- **Goals and progress:** A Goal stores its title, optional target/unit, next action, and status. An Action or Session may reference a goal ID. User-confirmed ProgressEntry records store the goal ID, amount/completion, date, and optional session link; they supply the progress total. Editing a target preserves entries. Editing or removing an entry recalculates the total. Open-ended goals show activity history without a percentage.
- **Privacy boundary:** Do not request social-media credentials, message contents, contacts, or precise location. Keep reflections and app selections out of remote analytics and logs.
- **Release engineering:** Device testing, native extension/service lifecycle, permission disclosures, and store review are part of the initial scope.

Before promising blocking, prove selection, activation, expiry, early release, essential access, revocation, restart recovery, and teen-account setup on actual devices. If either platform cannot support the design reliably, narrow that platform's protection promise while retaining the planning experience.

## 7. What success means

**Primary product question:** Did the app help the teen do what they chose?

Keep these measures separate:

| Measure | What it can establish |
| --- | --- |
| Planned session minutes | How much time someone intended to set aside. |
| Confirmed protection state/time | Supported enforcement state or events the OS actually verifies; gaps remain unknown. |
| Optional activity confirmation | The teen's report that they did some or all of the chosen activity. |
| User-confirmed goal progress | The amount the teen records toward their own target, or a history of actions for an open-ended objective. |
| Optional worthwhileness/control response | How useful or self-directed the experience felt. |
| Optional local target-app usage | Context about selected-app use when available and consented; not a direct measure of well-being. |

Do not label running-timer minutes as time reclaimed, offline time, or meaningful activity. Do not optimize daily app opens or time spent inside Elsewhere.

Track product guardrails through voluntary research: pressure or guilt, confusion about protection, disrupted essential access, notification burden, and accessibility failures. Research participation and incentives should not depend on reducing screen time or completing every session.

## 8. Validation plan

Steps 1–5 establish the design and feasibility before production implementation. Step 6 follows a working native MVP.

1. **Discovery:** Interview 12–16 teens across younger/older age groups, both platforms, varied access needs, and different experiences of family restrictions. Use age-appropriate assent and required guardian consent. Recruit in the intended launch market.
2. **Optional diary study:** About eight volunteers record moments when scrolling displaced their own plans and moments when social media helped. Avoid private feed screenshots or message collection.
3. **Concept testing:** Compare “My next step” with “Help me choose.” Explore whether each feels mature, supportive, and worth opening.
4. **Two usability rounds:** Six to eight teens per round. Test choosing an action, creating a personal goal, recording/correcting progress, understanding that a timer does not advance a goal, permission comprehension, starting without protection, urgent access, ending early, returning after a lapse, and deleting history.
5. **Technical spike in parallel:** Verify the native protection paths and supported account/device matrix before committing to production behavior.
6. **Two-week feasibility pilot:** Roughly 20–30 volunteers, followed by interviews. Evaluate follow-through, autonomy, burden, and reliability. This sample is for feasibility, not a powered clinical efficacy claim.

Key prompts: “Tell me about the last time scrolling got in the way of something you wanted.” “When is social media helpful?” “What would make this feel controlling?” “What must remain available on your phone?” “Would reflection help or become another task?”

**Build gate:** Resolve critical confusion about permissions and essential access; demonstrate reliable release of restrictions; confirm that teens find appealing actions and can start quickly. If they dislike the tone, struggle to choose, or feel monitored, revise the design before expanding scope.

## 9. Delivery sequence

Illustrative estimate: **10–14 weeks to a pilot-ready version**, assuming two mobile engineers, a product designer/researcher, and shared QA. Store entitlement decisions and external review can add time. Re-estimate after the technical spike.

| Phase | Indicative effort | Deliverable and decision |
| --- | --- | --- |
| Discovery + native feasibility | 2 weeks | Teen interviews, prototype routes, native proof on representative devices; decide protection promises. |
| Interaction and visual design | 2 weeks | Tested flow, accessibility behavior, copy, component specifications, and recovery states. |
| Native MVP implementation | 4–6 weeks | Both clients, local goals/progress, expandable activity library, protection adapters, check-ins, and lifecycle recovery. Re-estimate with the added goal scope after prototyping. |
| Device QA + feasibility pilot | 2–4 weeks | Reliability findings, teen feedback, revised scope, and a release recommendation. |

Before public release, settle launch markets/languages, supported devices and accounts, privacy/consent requirements, and the store approval outcome. Core planning and essential-access controls should remain available without a paywall; commercial packaging can be tested after usefulness is established.

## 10. Immediate next work

Review the first development build in `elsewhere-app/`, recruit the teen discovery group, and run the native permission/enforcement spikes. The approved Bold editorial direction is implemented with personal goals, explicit progress, an expandable activity library, persistent sessions, and local data. See the project's BUILD_STATUS.md for completed checks and device-testing limits. Use teen research and native feasibility findings to revise the next release before public launch.
