# Life OS — Personal Command Center

A responsive, offline-first installable web app for personal planning, learning, fitness, personal care, goals, journaling and money tracking. The app is static and has no server database, analytics SDK or paid AI API.

## Install on iPhone
1. Open the HTTPS app URL in Safari.
2. Tap Share → Add to Home Screen. Enable Open as Web App if offered.
3. Launch Life OS from the Home Screen.
4. Import your separately supplied private starter JSON using Today → Import starter. The source distribution does not include personal data.
5. Open Data Vault, create an encrypted recovery file, and save it in Files → iCloud Drive or your private OneDrive folder. Reopen it with Verify existing file.

## Windows / self-hosting
In the Site source checkout, open a terminal in the dist directory and run `python -m http.server 8080`. In the GitHub Pages ZIP, run that command from its extracted root. Open http://localhost:8080/. HTTPS or localhost is required for service workers and browser cryptography. The Site source checkout serves the `dist` folder; the GitHub Pages ZIP contains its contents at root.

## Free GitHub Pages hosting
This repository contains the complete public application. For first-time deployment, open Settings → Pages, select Deploy from a branch, main, / (root), then Save. Subsequent changes to main automatically trigger a Pages deployment. Open the resulting HTTPS Pages URL. The app code is public; **never upload the private starter, progress photos, financial exports or backups to the repository.** GitHub Pages hosting is available for public repositories on GitHub Free subject to GitHub's terms and service limits.

This GitHub Pages deployment includes the original ONNX Runtime WebAssembly binary compressed losslessly as `.wasm.gz`. Voice and CPU workers decompress it on-device and verify its exact SHA-256 before initialization. This reduces transfer size and requires a current browser with DecompressionStream.

## Intelligence — version 4
The built-in record engine works without AI downloads. It calculates detailed activity coverage, comparable month-to-date money trends, recorded spending pace scenarios, budget comparisons, study and certification deadlines, workout records, wellbeing check-ins, care inventory alerts and goal dates. Missing data is not treated as proof of inactivity. AI Studio provides Assistant, Deep analysis and Knowledge modes, private report export, and review-before-save agenda proposals.

Two optional CPU/WASM models (SmolLM2 135M and 360M) provide local explanations even without WebGPU. The 135M model was verified to initialize and generate text in a test browser, but its reasoning is limited; deterministic record facts remain authoritative. CPU models are used for explanation or knowledge requests rather than exact tracker calculations. Repetitive output is rejected. Optional WebLLM runs supported downloadable language models on browser WebGPU: SmolLM2 360M, Qwen2.5 1.5B and 3B, Qwen3.5 4B, Qwen2.5 7B and Qwen3.5 9B. Start with the smallest model on a phone. Large models require substantially more GPU memory and storage; they may not load on iPhone or Windows devices. The same built-in analytics remain available without a model. The optional language model is not trained on your records and may make mistakes; authoritative record facts are shown separately. Context toggles govern whether aggregate money and wellbeing records are included. The model uses local inference, not a paid AI API. Internet is required initially for third-party model-weight downloads. Models may need re-downloading if browser caches are evicted. Actual iPhone inference has not been verified.

## Private voice
The optional Whisper Tiny English or multilingual model runs through Transformers.js and ONNX Runtime WebAssembly in a dedicated worker. Downloads are required initially. Record a short question or select a local audio file (maximum 30 seconds), review the editable transcript, and submit manually. The app does not upload audio to an AI API or retain recordings. Browser-native recognition is available only if the browser supports enforced local processing and its installed language pack. Spoken responses support browser-provided offline system voices (select a voice and pace) and optional SpeechT5 neural English speech, which synthesizes short excerpts locally. SpeechT5 was initialized and played a synthetic test sentence in the browser. Use text when playback is unavailable. No background listening, wake word or automatic microphone activation. The browser must have microphone permission for recording. Speech accuracy varies by language, noise and model. Unload the language model if voice runs out of memory.

## Storage, privacy and disaster recovery
Life records, photo data and recovery checkpoints are stored in IndexedDB in the same browser/origin. The hosting service stores application code, not personal data. Device database encryption is optional: after verifying a current independent backup, enable AES-256-GCM passphrase protection in Data Vault. The app atomically replaces the plaintext record and recovery keys and uses a new IV on each write. Existing plaintext remnants in browser or OS storage cannot be guaranteed erased. Metadata and browser model caches are not encrypted. Browser storage can still be evicted or wiped, even after requesting persistence.

Data Vault displays the size of record payloads, browser quota/usage estimates, last save, current revision, external backup verification status, and up to 5 prior checkpoints (30 MiB combined). An atomic IndexedDB transaction commits record changes and checkpoint metadata. A stale tab cannot overwrite a revision written by another tab; reload before editing. The checkpoint history is local, not an independent backup.

Recovery files use AES-256-GCM with fresh salt/IV and PBKDF2-SHA256 (600,000 iterations in v2). They include records and progress photos, not downloaded model weights. New backups require 12+ character passphrases; legacy encrypted v1 files remain readable. The app encrypts and verifies the payload before offering save/share. Verify the actual saved file via Data Vault → Verify existing file. Restore previews record counts and requires a separate confirmation before replacing records. The previous workspace is checkpointed if it fits the local limit; if it does not fit, verify a current independent backup first.

On iPhone, save/share the encrypted file to private Files/iCloud Drive or another location you control. Create a new backup after important changes or at least weekly. On supported Windows Chrome/Edge, optionally choose a private folder (e.g. an existing OneDrive sync folder) in Data Vault. Unlock backups with your passphrase for the current open session; changed records are backed up after about five minutes while the app is open, unlocked, and foregrounded. Dated files are read back and verified locally, not overwritten or automatically deleted. Folder permissions, sync quota and cloud sync completion are controlled by the OS/provider. No background iPhone backup or automatic synchronization. Decrypt a recovery file on the other device and choose Merge new records for a reviewed, local-wins merge. Use a separate passphrase and maintain multiple copies. Without the file and passphrase, lost device data cannot be recovered.

A different hostname/browser/device has a separate database. Use encrypted backup/restore to transfer. No native HealthKit or Face ID integration.

Your Money Control app stays separate; export its JSON and import into Life OS → Money. Accounts, transactions and budgets are copied, sync credentials and settings are ignored. Legacy exports require confirmation of the monetary unit. No live writeback or automatic sync. Review records and balances after import.

## Development and test
Requires a current Node.js for built-in tests: `npm test`. Static source needs no build for deployment. WebLLM is vendored under Apache-2.0; see vendor/LICENSE-webllm.txt. Transformers.js, Jinja and ONNX Runtime license notices are in vendor/whisper. Optional model downloads are subject to their respective licenses.

## Earlier version 2 features retained
The existing app database is migrated automatically from v1, v2 or v3 on the same origin. The private starter JSON remains compatible. No cloud migration or re-import is necessary on the same browser/origin. A different browser, device or hostname still requires backup/restore.
- Planner: dated tasks with time, category, priority, duration and completion; rescheduling and recurring routines.
- Focus: durable start/pause/resume timer using elapsed wall-clock time. Review the actual focused duration before logging; no automatic background alarm or native notification.
- Wellbeing: optional self-reported sleep hours, energy and mood, separate from medical assessments.
- Insights: 7/30/90-day period comparisons, navigable activity calendar, six-month recorded cash flow, budget comparisons, goal dates and actionable record-based signals.
- Learning: rolling study-target progress and searchable local handbook excerpts. AI conversation history (up to 60 messages) is saved locally and can be cleared.
- Fitness: optional main exercise, sets, reps and load; two-image progress comparison and photo labels.
- Data: CSV exports for individual trackers (plaintext; keep private). Existing encrypted backups remain supported.

## Life OS 5
The public host delivers app code only. The existing version-4 data schema is extended additively; existing workspace data, encryption, and backups remain compatible with this release (older releases may not retain the new fields). New Life Hub records cover device summaries, bike expenses and service, capture inbox, and explicitly saved assistant memories. No automatic sensor, location, microphone or finance monitoring.

One selected optional language model is Qwen2.5-1.5B-Instruct-q4f32_1-MLC via WebLLM. It is pretrained; personal adaptation uses local record retrieval and user-approved memory, not fine-tuning. First use downloads model assets; WebGPU and sufficient browser memory are required. Core analytics work without the model. Whisper multilingual recognition runs on-device after the initial download; local system voices provide reply playback where available. No remote inference or API keys.

On iPhone, install as a Home Screen web app. Camera capture, share-sheet calendar file export, and deep links for manually configured Shortcuts are supported when available. Apple Health daily summaries can be imported via a user-created Shortcut or JSON file containing `{"format":"life-os-device-v1","days":[{"date":"YYYY-MM-DD","steps":5000,"distanceKm":3.2,"activeMinutes":25,"sleepHours":7}]}` (example only). Missing values are not treated as zero; repeated dates are skipped. Native HealthKit, Apple Intelligence/Siri intents, live background tracking, and Face ID integration are not provided by GitHub Pages. Keep separate encrypted backups in Files/iCloud Drive or Windows storage; cross-device synchronization is not automatic.

## Life OS 5.1 — iPhone Intelligence bridge
No Apple API key, Mac or cloud LLM is required. An optional, user-configured iPhone Shortcut can use Apple Intelligence's On-Device model. Enable Apple Intelligence in iPhone Settings. In Shortcuts create a shortcut named exactly **Life OS Intelligence**, with four actions: Get Clipboard → Use Model (On-Device; prompt = Clipboard) → Copy to Clipboard (Response) → Show Result (Response). Test with non-private content. Life OS → Assistant → Ask on iPhone lets you review an editable question, optionally insert limited aggregate tracker facts, copy the prompt, and launch the Shortcut. Its fixed custom URL contains only the shortcut name; no question, result, health data, or financial data is included in the URL. Return to Life OS → Paste reply, manually paste, and save it as unverified user-provided text. Nothing is executed from the response. The web app cannot verify whether the Shortcut was configured to use an on-device rather than a cloud model; do not use Cloud or ChatGPT for private data. Clipboard may sync between Apple devices, so never copy secrets. No native framework access, callback query parameters, automatic clipboard reads, or background monitoring. Qwen and deterministic local analysis remain available on Windows and iPhone. Existing workspace and backup format are unchanged.

## Life OS 6.0 — connected personal intelligence

- Today has a morning/evening review, weekly report, upcoming deadlines, and honest logged/not-started status. Life Hub opens nine connected tracking modules.
- New records: hydration, meal diary and plans, exercises, career milestones, flashcards and spaced repetition, bills/EMIs, appointments, decisions. Existing learning, workouts, photos, care, ledger and planner are retained.
- Timeline searches local records; weekly insights distinguish missing data from zero. Expense projection assumes constant pace and sufficient observed dates; not a guaranteed forecast. Sleep/study association is shown only with seven paired days and variation. No health diagnosis or exam prediction.
- Local OCR: Tesseract 7 English model and WASM runtime are included under vendor/ocr, with license files. On first scan, the public assets are loaded from the app origin; raw camera image and receipt text are not sent to a remote OCR service. The total is a suggestion and requires review. Manual entry remains available.
- One optional Qwen2.5 1.5B model and local Whisper voice are retained. The small intent router is trained on synthetic phrases locally in JavaScript, not on your private life data. Retrieved memories are explicit user-entered records. Handbook quizzes use optional Qwen generation (review required) or text-derived recall prompts. No model fine-tuning on user data.
- Device protection: IndexedDB schema upgrade is additive. Enable passphrase-based encryption after verifying a current backup, then lock the app manually or after inactivity (5 minutes idle / 2 minutes hidden; operations in progress finish first). Keys stay in session memory. Do not use a short numeric PIN. A forgotten passphrase cannot be reset by GitHub or Life OS. Restore an independent backup in a separate browser profile. Keep more than one verified dated copy.
- Merge adds new IDs, skips local conflicts and keeps current settings/profile/conversations. It is not continuous sync. Import only trusted copies. Calendar export includes planned appointments and open tasks.
- Native iOS APIs, Face ID, ongoing HealthKit access and spontaneous background voice are outside the PWA's privileges. Action Button and Apple Intelligence require the user's Shortcut configuration. No recurring paid API or backend.

Run `npm test` to validate core logic, local calculations, encryption and backup compatibility.

## Life OS 7.0 — streamlined command center
- Compact daily dashboard includes scheduled tasks, routines, appointments, recorded activity, quick capture and next actions. Completion percentages are plan completion only, not personal or medical scores.
- Universal search works across local record titles, notes, handbook contents and actions with ranked matching; it never indexes photo pixels. Common commands create reviewable drafts. Deep links such as `#studio/finance` open modules directly.
- Monthly transactions have a type/text filter and incremental rendering; search indices are cached per record revision. AI retrieval includes relevant planner and learning records and labels model explanations separately from verified facts.
- Receipt scanning resizes high-resolution images locally, supports cancellation and timeout, and still requires manual confirmation. The demo offers a synthetic receipt for OCR tests.
- Offline app code is versioned separately from stable public vendor assets; upgrades preserve previously cached runtime assets, plus the immediately previous shell, when possible. Browser eviction can still occur.
- The optional demo at `?demo=1#today` is a separate IndexedDB database seeded with fictional records. It never reads or modifies the actual private workspace. Do not import real private data into the demo. Exit it to return to your workspace.
- System check reports actual browser capabilities and cached assets. Model, sensor, and native iOS features are conditional on browser support. No paid backend, no new external account.

## Life OS 8.0 — personal operations
- Priority radar ranks existing overdue tasks, due obligations, upcoming deadlines, high-priority tasks, due flashcards, inbox entries and routines. It uses explicit deterministic local rules, not medical, financial or personality scores.
- Smart time planner fits existing unfinished tasks into a user-specified time window, with configurable buffers, no overlap with known timed commitments, explicit 60-minute appointment / 15-minute routine estimates and warnings about untimed commitments. Overdue moves are opt-in. Unfitting tasks stay unchanged. The selected schedule is recomputed and checked against the local revision before a single reviewed transaction.
- Batch capture accepts up to 20 lines, shows explicit record kind and values, catches invalid amounts/durations, flags exact repeated entries without prohibiting intentional repeats, and saves only selected records in one transaction. Unknown text is an inbox note. No model is required.
- My priorities assistant command uses the same record-backed ranking. Existing Qwen and Whisper remain optional local model downloads. No new paid service, external AI endpoint, schema migration or collection of personal records.
- Existing encryption/backups and separate fictional demo remain compatible. Service worker caches the new version while retaining prior shell and public runtime cache.

### 8.0.1 UI hotfix
Hidden native file pickers now remain hidden even when the global input style sets display:block. The normal import/camera/receipt/audio action buttons remain unchanged. Critical inline CSS prevents the controls flashing into the layout while CSS loads. A versioned stylesheet and new service-worker cache deliver the fix without touching the database.

## Life OS 9.0 — guided personal workspace
- First-run setup presents actual completion of profile, planning, first record, and independently verified current recovery copy. Guided setup asks for editable optional personal fields and explicit routine selections. It preserves baseline profile fields and skips existing routine titles. It never fabricates completed activities.
- Life Pulse shows seven days of record coverage across planning, learning, fitness, wellbeing, food/water, personal care, money, and personal life. Plan cells show completed/scheduled, other cells count entries; empty means not logged, not zero activity or failure. Tap a date or row cell to see and open that day's actual records and plan items. Planned meals and cancelled appointments are not counted as activity. Day review and check-in link to existing records, not duplicates.
- Search has real category and date filters, accurate match counts, all-term matching, recent records, incremental results, and everyday keyword aliases. Photos are metadata-only; the photo payload is never searched. Assistant "search: keyword" returns exact local references, respects finance and wellbeing context scope settings, and never invokes the optional LLM for those search results.
- The prior local Qwen/Whisper, batch capture, planner, trackers, encryption and recovery are retained. No new paid endpoint or schema migration. File picker visibility fix persists, with a versioned shell and previously cached assets.
