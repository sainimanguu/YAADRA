<h1>YAADRA</h1>
Voice-First, Culturally Rooted Cognitive Care Platform for Elderly People Living with Dementia

YAADRA is an assistive cognitive-care platform designed to support older adults living with dementia and the family members who care for them. The project focuses on the North Eastern Region (NER) of India, with an emphasis on accessible interaction, familiar cultural content, daily-care routines and caregiver awareness.
Important: YAADRA is an assistive project prototype. It is not a medical diagnostic system, does not replace professional care and does not independently verify that a medicine has been swallowed. Game results are indicators of activity performance, not clinical measurements or a diagnosis.

Why YAADRA?
Many older adults may face barriers when using digital tools, including unfamiliar language, small text, complex navigation, culturally unfamiliar content and unreliable internet access. YAADRA is designed around these needs by combining voice support, simple interactions, culturally familiar cognitive activities and a patient-to-caregiver workflow.
Games and Cognitive Activities
The YAADRA home dashboard presents five separate cognitive games. Each game has its own progress card, so the patient and caregiver can review progress independently rather than combining every game into one score.
1. Basket Game — Working Memory
A working-memory activity built around familiar objects. The project report describes showing items such as tea leaves, a Gamusa and fruits, then asking the player to remember and recall them.
2. What Comes Next? — Pattern Recognition
A pattern-recognition activity in which the player observes a sequence or pattern and identifies what should come next.
3. What's Missing? — Attention
The player observes a group of objects, one object is removed, and the player identifies the missing item.
4. What Is This? — Object Recognition
An object-recognition activity that asks the player to identify an object shown in the game.
5. What Changed? — Visual Attention
A visual-attention activity that asks the player to notice and identify a change between visual displays.
Culturally Familiar Game Content
YAADRA uses regional and familiar visual references to make activities more meaningful to users. Examples described in the project report include Majuli mask matching, Kaziranga rhinoceros recognition, Gamusa, Jaapi, Assam tea and tea baskets, local visuals and patterns, and other cultural-memory content. Content should be adapted to each person's background; familiarity should not be assumed for every user in the North Eastern Region.
Per-Game Progress Tracking
The dashboard screenshot shows a separate card for each of the five games. A game card can display:
- Current status, such as Pending or In progress.
- Progress for the currently displayed level.
- Number of sessions in that level and recorded sessions across all levels.
- Latest score, current level and last-played date/time.
- A Play action to launch that game.
Progress is tracked game by game. The available levels and progression rules should follow each game's actual configuration. The project report documents a three-level adaptive rule for its prototype simulation; the current dashboard screenshot visibly shows a Level 5 entry for What Comes Next?. Keep the README and implementation documentation aligned with the live game's configured level range rather than assuming every game has the same number of levels.
Adaptive Difficulty
The adaptive engine uses game accuracy and average response time to decide whether to increase, decrease or maintain the current level. The documented prototype uses three levels and a transparent rule:
- Increase: accuracy is at least 80% and average response time is within the configured target.
- Decrease: accuracy is below 50% or average response time exceeds the configured upper limit.
- Maintain: neither condition is met.
The level is kept within the range of 1–3. Thresholds are configurable. The report demonstrates this rule with synthetic sessions; synthetic results should not be interpreted as patient outcomes.
Star Rewards
The prototype includes star rewards as simple positive feedback for completed game activities. Stars are intended to make progress easier to understand and encourage participation; they are not clinical scores.
Main Features
Multilingual and Voice-Assisted Interface
- Language options documented in the prototype: Assamese, Hindi and English.
- Voice guidance for schedule read-outs and basic interaction.
- Large typography, high-contrast presentation and simple actions designed for older users.
- Tap-based alternatives are important when speech recognition is unavailable or misunderstood.
Daily Care and Routine Support
- Daily routine cards for activities such as medication reminders, hydration and other daily tasks.
- Scheduled reminders and one-tap task confirmations.
- A record of a confirmation can be shared with the caregiver workflow.
- A confirmation represents a user-reported action; it is not proof of medication ingestion.
Caregiver Support
- A caregiver-facing view for reviewing patient activity and progress.
- Notifications and live-update workflow are part of the system design.
- Caregiver access should be restricted to the patient records they are authorised to view.
Game Session Tracking and Analytics
- Session details include the game, level, answers, accuracy and response time.
- Historical game-session data can be used to display performance trends.
- Trends are intended as supportive information for caregivers and clinicians, not as a diagnosis.
- A short or incomplete activity history should not be presented as a reliable long-term trend.
YAADRA AI Insights
The AI Insights layer is designed to analyse existing, stored game-session information and provide:
- Individual game-performance analysis.
- Weekly, monthly and custom-range progress reports.
- Short observations grounded in recorded performance metrics.
- Suggestions involving activities already available in YAADRA, for caregiver review.
The backend is responsible for calculating official metrics. AI-generated text explains the available data and must not invent measurements, overwrite game scores, diagnose a condition or independently change game difficulty. AI output should be validated and reviewed by a caregiver before it influences care decisions.
Offline-First Design
- Local storage is intended to keep core activities and schedules available during connectivity interruptions.
- Queued events are designed to synchronise with the server when the internet connection returns.
- Unique event identifiers are used in the design to help prevent duplicate processing.
- Complete offline/reconnection behaviour requires end-to-end testing before it can be claimed as fully validated.
System Design and Technologies
The project report describes the following architecture:
Area	Technologies / approach
Application interface	Flutter and Dart
Backend APIs	Python and FastAPI
Real-time updates	Node.js and WebSockets
Server-side database	PostgreSQL
Local/offline database	SQLite
AI Insights	Server-side language-model API with structured output validation
Development and testing	VS Code, Android Studio, Git/GitHub and Postman


The report also lists Firebase as under evaluation. Confirm the actual technologies and configuration in the current source code before treating every item in this table as part of the deployed build.
Prototype Validation Status
The project report distinguishes between features demonstrated in the prototype and checks that still require recorded evidence. The documented status is summarised below:
Area	Status documented in the report
Language selection	Demonstrated for Assamese, Hindi and English; speech-recognition quality still needs target-user testing
Cognitive activities	Five regional activities reported in the prototype
Adaptive difficulty	Rule implemented and illustrated with synthetic sessions; live-session evidence pending
Star rewards	Implemented in the prototype demonstration
Medication and hydration	Interface present; confirmation logs / trigger-timing evidence pending
Caregiver updates	Real-time updates reported; timestamp trace pending
Offline operation	Architecture and queue design described; disconnect/reconnect test pending
AI Insights	Integration described; verification checklist and execution evidence pending
Clinical validation	Not conducted; no clinical-effectiveness claim is made


This status reflects the project report at the time it was written. Update this section when additional implementation and testing evidence becomes available.
Privacy, Safety and Responsible Use
- Store and display only information necessary for the application's care-support purpose.
- Protect patient information through authentication and patient-specific authorisation.
- Keep AI-provider credentials on the server; never include secret API keys in client-side code or public repositories.
- Obtain appropriate consent before testing with real patients and follow applicable data-protection requirements.
- Do not use game scores or trends to diagnose dementia or make treatment decisions.
- Involve qualified healthcare professionals when interpreting patient health or cognitive concerns.
Project Scope
YAADRA brings together culturally familiar cognitive activities, multilingual assistance, routine support, caregiver connectivity, performance analytics and AI-generated summaries. Its current role is to demonstrate a technically feasible assistive prototype and provide a foundation for further usability, reliability and supervised clinical evaluation.
Future Improvements
- Broader support for languages and dialects used across the North Eastern Region.
- More extensive speech-recognition and accessibility testing with representative older users.
- End-to-end verification of reminders, caregiver notifications and offline synchronisation.
- Larger-scale usability evaluation and supervised clinical research before making health-outcome claims.
- Continued improvement of AI report validation, data sufficiency checks and caregiver review workflows.

YAADRA — Supporting memory, daily routines and caregiver connection through accessible, culturally familiar technology.
