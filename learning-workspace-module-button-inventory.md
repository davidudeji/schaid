# Learning Workspace Interactive Control Inventory

| Page | Component | Control | Expected action | Actual behavior | Root cause | Backend dependency | Status | Priority | Recommended fix |
|---|---|---|---|---|---|---|---|---|---|
| Learning workspace | Course header | Select course | Switch class and load canonical course content | Updates class ID and query; loads all LMS data | UI state plus API calls | `GET /admin/classes`, LMS class routes | Working | High | Preserve deep-link state and show per-request loading/error states |
| Learning workspace | Header | Upload material | Open material upload for a selected module | Disabled when no class/modules; opens modal | Missing module guard | Local state | Working | High | Hide for learners and disable with clear lecturer-only copy |
| Learning workspace | Header | Add module | Open module form | Opens modal when a class is selected | Local state | `POST /lms/classes/:classId/modules` | Working, insufficient role UI | High | Hide for learners and add submitting/loading state |
| Learning workspace | Tabs | Course Info | Switch tab | Switches local state | Local state | Loaded course data | Working | Medium | Add route/hash persistence if needed |
| Learning workspace | Tabs | Syllabus & Materials | Switch tab | Switches local state | Local state | LMS module/material routes | Working | Medium | Preserve tab selection on refresh |
| Learning workspace | Tabs | Study Plan | Switch tab | Switches local state | Local state | Roadmap routes | Working | Medium | Preserve tab selection on refresh |
| Learning workspace | Tabs | Assessments | Switch tab | Switches local state | Local state | Assignment routes | Working | Medium | Preserve tab selection on refresh |
| Learning workspace | Tabs | Quizzes | Switch tab | Switches local state | Local state | Quiz routes | Working | Medium | Preserve tab selection on refresh |
| Learning workspace | Tabs | Private Notes | Switch tab | Switches local state | Local state | Notes routes | Working | Medium | Preserve tab selection on refresh |
| Learning workspace | Tabs | Announcements | Switch tab | Switches local state | Local state | Announcement routes | Working | Medium | Preserve tab selection on refresh |
| Learning workspace | Tabs | Discussion | Switch tab | Switches local state | Local state | Discussion routes | Working | Medium | Preserve tab selection on refresh |
| Learning workspace | Notice | Dismiss notice | Clear status message | Clears local notice | Local state | None | Working | Low | Use variant-aware success/error styling |
| Syllabus | Module card | Add material | Open upload target for module | Opens upload modal with module selected | Local state | Materials POST | Working, insufficient role UI | High | Hide for learners and show permission errors |
| Syllabus | Material row | Mark studied/Studied | Toggle progress | Calls progress API and updates local completed state | API state update | `POST /lms/materials/:id/progress` | Working | High | Add optimistic rollback/loading state |
| Syllabus | Material row | Read Aloud | Open reader for material | Opens reader material state | Reader component | Material detail/list data | Working | High | Add reader error/loading state |
| Study Plan | Header | Create study roadmap | Open roadmap form | Opens modal; requires materials | Local state | `POST /lms/materials/:id/roadmap` | Working | High | Add loading and duplicate submission prevention |
| Study Plan | Roadmap | Study roadmap select | Switch roadmap and load plan | Updates ID and calls daily plan | Local state/API | `GET /lms/roadmaps/:id/daily` | Working | High | Add loading/error state |
| Study Plan | Today’s sections | Test recall | Select due card or first card | Starts local recall state | Local state | Existing roadmap data | Working | High | Confirm no-card and empty states |
| Study Plan | Study section | Mark complete | Toggle node completion | Calls API and reloads plan | API state update | `POST /lms/roadmap-nodes/:nodeId/complete` | Working | High | Add rollback/loading state |
| Study Plan | Recall | Show answer | Reveal answer | Local state reveal | Local state | None | Working | Medium | None |
| Study Plan | Recall | Again/Hard/Good/Easy | Submit FSRS rating | Calls API and selects next card | API state update | `POST /lms/reviews/:cardId` | Working | High | Prevent duplicate rating and add failure rollback |
| Assessments | Header | Create assignment | Open assignment form | Opens modal | Local state | `POST /lms/classes/:classId/assignments` | Working, insufficient role UI | High | Hide for learners |
| Assessments | Assignment row | Submit/Resubmit | Open submission modal | Opens modal | Local state | `POST /lms/assignments/:id/submissions` | Working | Critical | Persist file bytes, add loading/duplicate/late states |
| Quizzes | Quiz row | Start quiz | Create/resume attempt and show questions | Starts local quiz state but also creates attempt on final submit | Split API lifecycle | `POST /lms/quizzes/:id/attempts` | Partial | Critical | Start attempt when user starts, enforce timer and disable resubmission |
| Quizzes | Active quiz | Question choices | Record answers locally | Checkbox/radio state updates | Local state | Quiz list data | Working, not persisted until submit | Critical | Save answers during attempt and restore on refresh |
| Quizzes | Active quiz | Exit quiz | Leave active attempt | Clears local state | Local state | None | Partial | High | Confirm exit, preserve server attempt |
| Quizzes | Active quiz | Submit quiz | Save answers and score attempt | Calls answers PUT then submit POST | API routes exist | `PUT /lms/attempts/:attemptId/answers`, submit POST | Working in happy path | Critical | Add loading/timeout/double-submit/error states |
| Notes | Add note form | Save note | Validate and create private note | Calls API and prepends note | API state update | `POST /lms/classes/:classId/notes` | Working | High | Add edit/delete, autosave/conflict handling |
| Notes | Note card | Existing note text | Read note | Displays text | Local API data | `GET /lms/classes/:classId/notes` | Working | Medium | Add view/edit/delete controls |
| Announcements | Publish form | Pin checkbox | Mark announcement pinned | Sends pinned state | Form state/API | `POST /lms/classes/:classId/announcements` | Working, insufficient role UI | High | Hide for learners and add loading state |
| Announcements | Publish form | Publish | Create announcement | Calls API and prepends announcement | API state update | Announcement POST | Working, insufficient role UI | High | Hide for learners and add success/reset |
| Discussions | Post form | Related module | Select module | Sends module ID | Form state/API | `POST /lms/classes/:classId/discussions` | Working | Medium | Add search/pagination/replies |
| Discussions | Post form | Post question | Create discussion | Calls API and resets form | API state update | Discussion POST | Working | High | Add loading/error, duplicate prevention |
| Roadmap modal | Close X/Cancel/Backdrop | Dismiss modal | Close without mutation | Local close | Local state | None | Working | Medium | Add form reset and Escape handling |
| Roadmap modal | Generate roadmap | Generate roadmap | Validate and create roadmap | Calls API and closes | API state update | Roadmap POST | Working | High | Add submitting/loading/duplicate state |
| Module modal | Close X/Cancel/Backdrop | Dismiss modal | Close without mutation | Local close | Local state | None | Working | Medium | Add form reset and Escape handling |
| Module modal | Save module | Create module | Validate and append module | Calls API and closes | API state update | Module POST | Working, insufficient role UI | High | Add submitting/loading/duplicate state |
| Upload modal | Target module | Choose target | Bind material to module | Controlled local value | Local state | Materials POST | Working | High | Validate selected module belongs to class |
| Upload modal | File | Select PDF/DOCX/TXT | Read file and extract text | Reads file as base64 in browser | Browser FileReader/API | Materials POST | Working with format constraints | Critical | Add size/type limits and server validation |
| Upload modal | Paste text | Supply alternate text content | Send plain text | Sends plain text when no file | Form/API state | Materials POST | Working | High | Treat file and paste as exclusive |
| Upload modal | Cancel/Close | Dismiss modal | Close without upload | Local close | Local state | None | Working | Medium | Preserve unsaved state or confirm |
| Upload modal | Upload & extract text | Upload material | Extract text and append material | Calls API; shows extracting state | API state/update | Materials POST | Working but no progress | Critical | Add real progress, size limits, MIME validation |
| Assignment modal | Close X/Cancel/Backdrop | Dismiss modal | Close without mutation | Local close | Local state | None | Working | Medium | Add Escape handling |
| Assignment modal | Publish assignment | Create assignment | Validate, publish, update calendar/notices | Calls API and closes | API state update | Assignment POST | Working, insufficient role UI | High | Add loading/duplicate state |
| Submission modal | Close X/Backdrop | Dismiss modal | Close without submission | Local close | Local state | None | Working | Medium | Add unsaved-change confirmation |
| Submission modal | Submit | Submit/resubmit assignment | Validate text and metadata, persist version | Calls API and increments local version | API state update | Submission POST | Partial | Critical | Store files, prevent duplicate, show receipt and deadline |
| Reading reader | Reader controls | Read, pause, voice, speed, pitch | Control browser speech | Delegates to `ReadAloudReader` | Reader component | Material extracted text | Not fully browser-tested | High | Automated browser/accessibility testing |
