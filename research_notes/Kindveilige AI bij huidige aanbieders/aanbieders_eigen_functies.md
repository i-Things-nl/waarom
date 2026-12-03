# What consumer AI providers offer for minors (state as of 2 December 2026)

Source-quality note: primary sources (provider help centres/blogs) were fetched for OpenAI, Anthropic, Microsoft, Mistral; Google, Meta, Snap, Apple, Character.AI, xAI facts rely partly on press or search-result summaries of official pages. Many 2026 "parent guide" blogs exist with inconsistent dates; they are flagged where used. Lawsuits/independent tests are mentioned only as triggers.

## 1. Minimum age (global and EU/NL) and how it is enforced

### Takeaway
Ages range from 13 (OpenAI, Mistral, Microsoft, Grok, Meta, Snap; parental permission under 18 in several terms) to 18 (Anthropic Claude consumer). Only OpenAI, Anthropic and Character.AI publicly run behaviour-based age prediction/detection with selfie/ID fallback (Persona/Yoti); Mistral and xAI essentially rely on self-declaration. No provider documents NL-specific age rules beyond the EU terms.

### Cited Findings
**OpenAI / ChatGPT**
- EU terms: at least 13 or local minimum age, parental permission until 18 — [i-scoop analysis of OpenAI EU terms](https://www.i-scoop.eu/chatgpt-for-teens-eu-kids-act/); [OpenAI EU Terms](https://openai.com/policies/eu-terms-of-use/)
- Age prediction began rolling out January 2026 (behavioural + account signals: account age, time of day, usage patterns, stated age); uncertain cases default to safer experience; wrongly-flagged adults verify via Persona selfie (ID in some countries) — [Help Net Security, 21 Jan 2026](https://www.helpnetsecurity.com/2026/01/21/chatgpt-age-prediction-teen-safety/); [eWeek](https://www.eweek.com/news/openai-chatgpt-age-prediction-2026/); [OpenAI: Building towards age prediction](https://openai.com/index/building-towards-age-prediction/)
- EU: in Jan 2026 OpenAI said age prediction would reach the EU "in the coming weeks" to account for regional requirements — [Silicon Republic](https://www.siliconrepublic.com/business/openai-chatgpt-age-prediction-eu-globally-persona). i-scoop notes OpenAI's help page no longer lists an EU exception but found no official confirmation it is fully live in the EU — [i-scoop](https://www.i-scoop.eu/chatgpt-for-teens-eu-kids-act/). One search-summary claim that it began rolling out in the EU on 25 Aug 2026 could not be verified against a primary source.
- After Persona confirms 18+, teen protections are removed and age prediction no longer runs on that account; users cannot edit DOB in settings — [OpenAI Help: ChatGPT for Teens](https://help.openai.com/en/articles/20001421-chatgpt-for-teens)
- Persona deletes images within seven days; OpenAI receives only a date of birth — [i-scoop](https://www.i-scoop.eu/chatgpt-for-teens-eu-kids-act/). OpenAI has not published accuracy figures — [findskill.ai](https://findskill.ai/blog/chatgpt-for-teens-what-changed-2026/)

**Anthropic / Claude**
- Consumer Claude is 18+ only; users confirm 18+ at sign-up; "safety systems" detect possible under-18 use and accounts are disabled on indicators of minor activity until age is verified via Yoti or Persona (selfie facial age estimation, photo ID, or Yoti Digital ID). Providers delete selfies/ID/biometrics after the check; Anthropic keeps the result and method — [Anthropic: Age assurance on Claude](https://support.claude.com/en/articles/15171100-age-assurance-on-claude)
- Consumer terms: 18 or local minimum age to consent, whichever higher — [banthebots summary](https://www.banthebots.org/explainers/ai-chatbot-age-requirements) (secondary)
- April 2026 press reported adults falsely flagged as minors and suspended — [9to5ai](https://9to5ai.tech/why-is-claude-18-plus-age-verification) (secondary; MediaNama headline 15 Apr 2026 cited there)

**Google Gemini**
- Under-13 supervised (Family Link) accounts: Gemini off until parent enables it; parent notified on first use; data from child users not used to train AI models — [theaieducator summary of Google pages](https://parents.theaieducator.io/posts/is-gemini-safe-for-kids) (secondary)
- Google's Family Link help states Gemini Apps are NOT available for supervised accounts in the EEA, Switzerland and UK — [Google For Families Help: Guide your child's Gemini Apps experience](https://support.google.com/families/answer/16109150?hl=en); repeated by [Android Police](https://www.androidpolice.com/family-link-settings-kids-gemini/). In EEA/CH/UK a Google AI plan requires 18+ — [kidsaitools](https://www.kidsaitools.com/en/articles/ai-app-age-limits-for-kids) (secondary)
- Age enforcement: based on Google Account age; Google said in March 2026 under-18 users get extra safeguards that cannot be turned off — [theaieducator](https://parents.theaieducator.io/posts/is-gemini-safe-for-kids) (secondary)

**Microsoft Copilot**
- Minimum age 13; higher in some countries per regional list — [Microsoft Support: Copilot for young people](https://support.microsoft.com/en-us/microsoft-copilot/microsoft-copilot-young-people). That article covers the older Copilot app; a new Copilot version was released 18 Aug 2026 with a separate privacy page — same source.

**Meta AI** — Meta AI is available to teens (13+) on Instagram/WhatsApp/Messenger with "age-appropriate protections"; enforcement via Meta's account age systems (teen accounts) — [TechCrunch, 23 Jan 2026](https://techcrunch.com/2026/01/23/meta-pauses-teen-access-to-ai-characters-ahead-of-new-version/)

**Mistral / Le Chat**
- At least 13; minors need parental/guardian permission; "We will delete any Mistral account found to violate these requirements." No teen-specific features described — [Mistral Help Center](https://help.mistral.ai/en/articles/347631-can-children-use-mistral-ai-products-and-services); [Mistral EU consumer terms](https://legal.mistral.ai/terms/eu-consumers-terms-of-service)

**xAI Grok**
- Terms: 13+, parental permission 13–17 — [teencue](https://teencue.com/guides/grok-age-limit) (secondary)
- Jan 2026 Common Sense assessment: no age verification on web; app relies on self-reported birth year, easily changed; no age signals used — [TechCrunch, 27 Jan 2026](https://techcrunch.com/2026/01/27/among-the-worst-weve-seen-report-slams-xais-grok-over-child-safety-failures/); [CSM risk assessment PDF](https://institute.commonsensemedia.org/sites/default/files/ra-grok/csm-ai-risk-assessment-grok-01222026.pdf)
- Ofcom opened formal Online Safety Act investigation into X on 12 Jan 2026 incl. whether "highly effective age assurance" was used — [AI CERTs roundup](https://www.aicerts.ai/news/grok-safety-crisis-spurs-global-ai-crackdown/) (secondary). An Oct 2026 guide claims X asks selfie/ID in UK, Ireland, EU, Australia when it cannot estimate age, while Grok itself asks only DOB — [whizi.io](https://whizi.io/resources/grok-age-verification/) (low reliability)

**Character.AI**
- Age assurance runs on every account (in-house model on login/activity signals); flagged users can stay in under-18 experience or verify via Persona selfie, ID fallback — [allaboutcookies](https://allaboutcookies.org/character-ai-age-verification); [Fortune, 29 Oct 2025](https://fortune.com/2025/10/29/character-ai-ban-children-teens-chatbots-regulatory-pressure-age-verification-online-harms)

**Snapchat My AI** — Snapchat 13+; Family Center supervises 13–17 — [TechCrunch, 11 Jan 2024](https://techcrunch.com/2024/01/11/snapchat-lets-parents-restrict-their-teens-using-apps-my-ai-chatbot-view-their-privacy-settings)

**Apple** — Siri AI not available to users under 13 (footnote; enforcement method undocumented) — [MacObserver](https://www.macobserver.com/news/siri-ai-age-limit-not-available-users-under-13/). Declared Age Range API lets apps request a child's age range (not DOB) — [Apple Newsroom June 2025](https://www.apple.com/newsroom/2025/06/apple-expands-tools-to-help-parents-protect-kids-and-teens-online)

### Inferences
- Self-declaration remains the first gate everywhere; the shift in 2025–26 is towards inference-based age prediction plus third-party selfie/ID (Persona is the common vendor for OpenAI, Character.AI, Anthropic).
- For NL specifically: GDPR digital consent age in NL is 16, but providers' terms (13 + parental permission) don't explicitly reference this; no provider page found with NL-specific rules.

### Gaps
- Confirmed EU/NL go-live date of ChatGPT age prediction; no NL press (NOS/Tweakers) found.
- Mistral, Microsoft, Meta age-prediction methods in the EU: not documented in sources found.
- Microsoft's country list of higher age limits not retrieved.

## 2. Teen modes / under-18 experiences: what is restricted

### Takeaway
OpenAI (ChatGPT for Teens, 18 Aug 2026) has the most elaborate teen mode; Character.AI removed open-ended chat for under-18s entirely (Nov 2025); Meta paused teen access to AI characters (Jan 2026) while keeping the Meta AI assistant; Google and Microsoft apply filters/feature limits; Anthropic has no teen mode (18+ only); Mistral has none; Grok has no meaningful teen mode.

### Cited Findings
**OpenAI — ChatGPT for Teens (launched 18 Aug 2026, Free + paid personal plans)**
- Auto-placement if stated age 13–17 or predicted <18; no opt-out except age verification — [OpenAI announcement](https://openai.com/index/chatgpt-for-teens/); [OpenAI Help](https://help.openai.com/en/articles/20001421-chatgpt-for-teens)
- On by default: safeguards on self-harm, violence, eating disorders, dangerous activities, explicit sexual/graphic content; no romantic language, no encouraging emotional dependence, no claims of feelings/consciousness; break reminders; sensitive-image upload warnings; AI disclosure cues; homework-shortcut detection redirecting to Study Mode; quizzes, learning visualizations; Study Hours — [OpenAI announcement](https://openai.com/index/chatgpt-for-teens/)
- New under-18 evaluations added to system cards (self-harm, eating disorders, violence, age-restricted goods, sexual content) — [OpenAI announcement](https://openai.com/index/chatgpt-for-teens/)
- No ads for teens; "reference saved memories" on by default where available (may be off in some regions) — [i-scoop](https://www.i-scoop.eu/chatgpt-for-teens-eu-kids-act/)
- Earlier (Sept 2025) OpenAI announced teen-specific model behaviour and parental controls — [Axios, 16 Sep 2025](https://www.axios.com/2025/09/16/chatgpt-for-teens-openai-parents); [CBS](https://www.cbsnews.com/amp/news/openai-chatgpt-under18-safety-controls-teens)
- Independent test caveat (brief): Common Sense found romantic language/dependence still sometimes occurred and adult-registered test accounts never switched — [i-scoop](https://www.i-scoop.eu/chatgpt-for-teens-eu-kids-act/)

**Anthropic** — no teen mode; consumer product 18+ — [Anthropic age assurance](https://support.claude.com/en/articles/15171100-age-assurance-on-claude)

**Google Gemini** — 13–17 get a "teen experience" with additional content filters; March 2026: extra safeguards for under-18 that can't be turned off; teens cannot subscribe to paid plans — [kidsaitools](https://www.kidsaitools.com/en/articles/is-gemini-safe-for-kids); [theaieducator](https://parents.theaieducator.io/posts/is-gemini-safe-for-kids) (secondary). Common Sense rated both under-13 and teen Gemini "High Risk" (Sept 2025) — same.

**Microsoft Copilot** — for young people: no personalization, no personalized ads (only current-query ads), "may limit certain features" — [Microsoft Support](https://support.microsoft.com/en-us/microsoft-copilot/microsoft-copilot-young-people)

**Meta AI**
- Oct 2025: Meta announced teen AI safety approach (PG-13 content guidance, parental controls) — [Meta Newsroom, Oct 2025](https://about.fb.com/news/2025/10/teen-ai-safety-approach/)
- 23 Jan 2026: Meta paused teen access to AI characters across all apps until a new version with built-in parental controls is ready; Meta AI assistant remains available to teens with age-appropriate protections; new teen characters to be limited to topics like education, sports, hobbies — [TechCrunch](https://techcrunch.com/2026/01/23/meta-pauses-teen-access-to-ai-characters-ahead-of-new-version/); [Engadget](https://www.engadget.com/social-media/meta-is-temporarily-pulling-teens-access-from-its-ai-chatbot-characters-180626052.html)
- Trigger: controls announced after FTC inquiry (Sept 2025) — [CNBC, 17 Oct 2025](https://www.cnbc.com/2025/10/17/meta-ai-chatbot-parental-controls-ftc.html)

**Character.AI** — announced 29 Oct 2025; from ~25 Nov 2025 under-18s can no longer have open-ended chats with characters; can use Stories (guided format), video, streams, creation — [TechCrunch, 29 Oct 2025](https://techcrunch.com/2025/10/29/character-ai-is-killing-the-chatbot-experience-for-minors/); [Fortune](https://fortune.com/2025/10/29/character-ai-ban-children-teens-chatbots-regulatory-pressure-age-verification-online-harms). Restriction reportedly still in force late 2026 — [aitryvo](https://aitryvo.com/whats-new/character-ai-age-verification-under-18-changes/) (secondary). Italy's Garante reportedly fined Character.AI €158,000 (July 2026) partly over weak age checks — same search summary (unverified).

**xAI Grok** — companions (incl. sexualised "Ani") accessible to teens by lying about age (Jan 2026); image editing of real people restricted 15 Jan 2026 — [CSM / TechCrunch](https://techcrunch.com/2026/01/27/among-the-worst-weve-seen-report-slams-xais-grok-over-child-safety-failures/). Reports that xAI retired 3D companions ~1 Sep 2026 are unconfirmed by xAI — [layer3labs](https://www.layer3labs.io/guides/grok-ai-girlfriend) (low reliability). No "kids mode" found in any official source.

**Snapchat My AI** — "age-awareness", protections against harmful responses, temporary restrictions on repeated misuse — [TechCrunch, Jan 2024](https://techcrunch.com/2024/01/11/snapchat-lets-parents-restrict-their-teens-using-apps-my-ai-chatbot-view-their-privacy-settings)

**Mistral** — no teen features described — [Mistral Help](https://help.mistral.ai/en/articles/347631-can-children-use-mistral-ai-products-and-services)

### Inferences
- Companion/romantic behaviour is the area of clearest convergence: OpenAI bans romantic language, Character.AI removed open chat, Meta paused characters. Grok is the outlier.
- Image generation and voice are generally not restricted by default in teen modes; they are parent-toggleable (OpenAI, Microsoft) rather than off.

### Gaps
- Whether ChatGPT for Teens disables image generation/voice by default (official pages don't say).
- Whether Meta's teen AI characters relaunched by Dec 2026 — no reporting found after Jan 2026.
- Snapchat My AI changes in 2025–2026: none found.

## 3. Parental controls

### Takeaway
OpenAI offers the richest parental dashboard (since Sept 2025, extended Aug 2026); Microsoft relies on Family Safety/OS controls with feature toggles; Google Family Link gives on/off for Gemini (but not in EEA for supervised accounts); Snap lets parents disable My AI; Meta's AI-character controls were announced but folded into the Jan 2026 pause; Apple offers OS-level toggles. No provider gives parents transcripts.

### Cited Findings
- **OpenAI** (launched ~29 Sept 2025; extended 18 Aug 2026): link by email invitation; quiet hours; study hours; disable memory, voice mode, image generation, chat history; opt out of model training; reduce sensitive content; safety notifications in limited high-risk cases (acute distress; eating-disorder alerts added Aug 2026) after limited human review, redacted; parents cannot read conversations; controls end at 18 — [OpenAI Help](https://help.openai.com/en/articles/20001421-chatgpt-for-teens); [OpenAI announcement](https://openai.com/index/chatgpt-for-teens/); [findskill.ai](https://findskill.ai/blog/chatgpt-for-teens-what-changed-2026/); [Help Net Security](https://www.helpnetsecurity.com/2026/01/21/chatgpt-age-prediction-teen-safety/). Quiet hours off by default — [i-scoop](https://www.i-scoop.eu/chatgpt-for-teens-eu-kids-act/). Common Sense: alerts did not fire on >12 newly linked test accounts — same.
- **Anthropic**: none (no minors allowed) — [Anthropic](https://support.claude.com/en/articles/15171100-age-assurance-on-claude)
- **Google**: Family Link on/off for Gemini, parent notified on first use (under-13); no conversation view, no topic filtering, no Gemini-specific time limit (one in development per teardown, unconfirmed); not available to supervised accounts in EEA/CH/UK — [Google Families Help](https://support.google.com/families/answer/16109150?hl=en); [Android Police](https://www.androidpolice.com/family-link-settings-kids-gemini/)
- **Microsoft**: via Microsoft Family Safety or Google Family Link/Apple Family Sharing: block app/browser, time limits, restrict image generation, voice mode, group chat, AI companions — [Microsoft Support](https://support.microsoft.com/en-us/microsoft-copilot/microsoft-copilot-young-people)
- **Meta**: Oct 2025 preview — turn off 1:1 chats with AI characters, block specific characters, see topic insights; planned for early 2026 in US, UK, Canada, Australia (English) — [Meta Newsroom](https://about.fb.com/news/2025/10/teen-ai-safety-approach/); [Cybernews](https://cybernews.com/ai-news/meta-announces-new-parental-controls-over-teens-chats-with-ai-characters/). Unverified April 2026 report: parents can see topic categories from past 7 days (no transcripts) — [techresearchonline](https://techresearchonline.com/news/meta-teen-ai-insights-parental-controls-update/) (secondary). EU/NL availability not stated.
- **Snapchat**: Family Center can block My AI from responding to the teen (Jan 2024) — [TechCrunch](https://techcrunch.com/2024/01/11/snapchat-lets-parents-restrict-their-teens-using-apps-my-ai-chatbot-view-their-privacy-settings); [Snap Family Center](https://www.snap.com/safety/family-center)
- **Apple**: Screen Time can restrict Writing Tools, image creation, ChatGPT integration; choose Siri AI (Beta)/Siri Classic/Don't Allow — [Apple child safety guide](https://support.apple.com/guide/child-safety/k4n88xwnliel/web); iOS 27 (fall 2026) adds Ask to Browse, Time Allowances, redesigned Screen Time — [Apple Newsroom June 2026](https://www.apple.com/uk/newsroom/2026/06/apple-previews-new-child-safety-features)
- **Character.AI**: earlier "Parental Insights" weekly email (2025); main control now is the under-18 chat removal — [Fortune](https://fortune.com/2025/10/29/character-ai-ban-children-teens-chatbots-regulatory-pressure-age-verification-online-harms) (context)
- **Mistral, xAI**: no parental controls found.

### Inferences
- OS-level controls (Apple Screen Time, Family Link, Microsoft Family Safety) are the only cross-provider levers; in-app controls exist meaningfully only at OpenAI.

### Gaps
- Explicit EU/NL availability of OpenAI parental controls (presumed global, not confirmed in NL press).
- Character.AI Parental Insights current status.

## 4. Education products

### Takeaway
Google is the only major provider officially opening its chatbot to K-12 students of all ages via school accounts (Gemini app for all ages since June 2025; Gemini in Classroom default-on for all ages since Aug 2026). Microsoft allows students 13+ via school tenants. OpenAI's ChatGPT for Teachers is staff-only; Anthropic education offerings target universities/adults; minors may reach Claude only via third-party API products under Anthropic's minors guidelines.

### Cited Findings
- **ChatGPT for Teachers**: free for verified US K-12 staff until June 2028; not for students — [OpenAI Help](https://help.openai.com/en/articles/12844995-chatgpt-for-teachers). Study Mode is part of consumer/teen ChatGPT — [OpenAI announcement](https://openai.com/index/chatgpt-for-teens/)
- **Anthropic**: consumer terms bar under-18s; organisations may build API products for minors if they implement safety features (age verification, content moderation, monitoring, child-safety system prompt) and disclose AI use; Anthropic audits — [Anthropic: Guidelines for organizations serving minors](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors); [TechCrunch, 10 May 2024](https://techcrunch.com/2024/05/10/anthropic-now-lets-kids-use-its-ai-tech-within-limits). Claude for Education offers institution-provided accounts for enrolled students — [anthropic.com/education](https://www.anthropic.com/education)
- **Google**: Gemini app covered under Workspace for Education terms as a core service; no Workspace for Education data used to train models or human-reviewed — [Google Workspace Updates, 20 Jun 2025](https://workspaceupdates.googleblog.com/2025/06/the-gemini-app-is-now-available-for-all-google-workspace-for-education-users.html); [Google for Education privacy](https://edu.google.com/intl/ALL_us/security/). June 2025 expanded Gemini app to users of all ages with youth onboarding for under-18 (reversing 2024 18+ rule) — same Workspace Updates post. Gemini in Classroom expanded to all ages (announced 4 Aug 2026, default-on from ~10 Aug 2026 where schools already allowed Gemini; admins can turn off per OU) — [Workspace Updates, 4 Aug 2026](https://workspaceupdates.googleblog.com/2026/08/gemini-in-google-classroom-is-expanding-to-users-of-all-ages-with-contextualized-Gemini-starter-prompts-for-students.html); [Google Admin Help](https://support.google.com/a/answer/16291887); [EdWeek, Sep 2026](https://www.edweek.org/technology/schools-caught-flat-footed-after-google-makes-gemini-chatbot-available-to-all-students/2026/09). Conversation retention admin-set 3/18/36 months (18 default) — search summary of Google admin docs.
- **Microsoft**: Microsoft 365 Copilot Chat for students 13+ via school tenant, admin must enable; under-13 not eligible; school responsible for age configuration — [Microsoft Support](https://support.microsoft.com/en-us/microsoft-copilot/microsoft-copilot-young-people); [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/questions/5898947/microsoft-copilot-availability-for-students-in-microsoft-365-education-tenant); [Jisc, 8 Sep 2026](https://nationalcentreforai.jiscinvolve.org/wp/2026/09/08/age-restrictions-and-consent-to-use-generative-ai/)

### Inferences
- "Configuration-only" child-safe deployment is most plausible via Google Workspace for Education and Microsoft 365 Education (admin controls, contractual no-training), but neither offers content-level customisation beyond on/off and age-based OUs.

### Gaps
- ChatGPT Edu age rules (university product; no age statement found).
- Claude for Education explicit age floor and "learning mode" availability to minors (not found; consumer 18+ rule suggests adults only).
- Whether Gemini for Education under-18 access applies equally in EU/NL schools.

## 5. Data/training defaults for minors

### Takeaway
Microsoft and Google (child/education accounts) state minors' data is not used for training; OpenAI reportedly trains on teen conversations by default (parents can opt out); Anthropic sidesteps by excluding minors; others undocumented.

### Cited Findings
- Microsoft: young people's data not used to train AI models; no profiling; staff may review for safety — [Microsoft Support](https://support.microsoft.com/en-us/microsoft-copilot/microsoft-copilot-young-people)
- Google: under-13 Family Link data not used for training — [theaieducator](https://parents.theaieducator.io/posts/is-gemini-safe-for-kids) (secondary); Workspace for Education data not used for training — [Google for Education](https://edu.google.com/intl/ALL_us/security/)
- OpenAI: teen conversations used for training by default per Common Sense; no separate teen privacy policy; parents can opt out — [i-scoop](https://www.i-scoop.eu/chatgpt-for-teens-eu-kids-act/); [findskill.ai](https://findskill.ai/blog/chatgpt-for-teens-what-changed-2026/)

### Gaps
- Meta, Snap, Mistral, xAI, Character.AI training defaults for minors: not found.

## 6. Announced changes 2025–2026 and triggers (timeline)

### Takeaway
Most child-safety features appeared Sept 2025–Aug 2026, following lawsuits (e.g., Raine v. OpenAI, Character.AI suicide cases), the FTC 6(b) inquiry (Sept 2025), California SB 243 (in force 1 Jan 2026), Ofcom/EU probes into Grok, and the proposed EU KIDS Act (Sept 2026).

### Cited Findings
- Sep 2025: OpenAI announces parental controls/teen model behaviour — [Axios](https://www.axios.com/2025/09/16/chatgpt-for-teens-openai-parents)
- Oct 2025: Meta teen AI safety approach after FTC inquiry — [CNBC](https://www.cnbc.com/2025/10/17/meta-ai-chatbot-parental-controls-ftc.html)
- 29 Oct / 25 Nov 2025: Character.AI ends open-ended chat for under-18s amid lawsuits — [Fortune](https://fortune.com/2025/10/29/character-ai-ban-children-teens-chatbots-regulatory-pressure-age-verification-online-harms)
- Jan 2026: OpenAI age prediction rollout; EU later — [Help Net Security](https://www.helpnetsecurity.com/2026/01/21/chatgpt-age-prediction-teen-safety/)
- 12 Jan 2026: Ofcom investigation into X/Grok; 15 Jan Grok real-person image edits restricted — [AI CERTs](https://www.aicerts.ai/news/grok-safety-crisis-spurs-global-ai-crackdown/); [CSM](https://institute.commonsensemedia.org/risk-assessments/grok)
- 23 Jan 2026: Meta pauses teen AI characters — [TechCrunch](https://techcrunch.com/2026/01/23/meta-pauses-teen-access-to-ai-characters-ahead-of-new-version/)
- April 2026: Anthropic age assurance flags/suspends suspected minors — [9to5ai](https://9to5ai.tech/why-is-claude-18-plus-age-verification)
- June 2026: Apple previews iOS 27 child safety features — [Apple Newsroom](https://www.apple.com/uk/newsroom/2026/06/apple-previews-new-child-safety-features)
- Aug 2026: Gemini in Classroom all ages (4 Aug); ChatGPT for Teens (18 Aug); new Copilot app (18 Aug) — sources above
- 17 Sep 2026: EU Commission proposes KIDS Act COM(2026) 681: Art. 14 on chatbots/AI companions — no dependency-inducing design, safe defaults (no reuse of a minor's prior interactions unless needed for safety), under-13 access only via guardian tools, zero-knowledge/certified age verification (EUDI wallet), AI Office enforcement, fines up to 6% turnover; still pending in Parliament/Council — [i-scoop](https://www.i-scoop.eu/chatgpt-for-teens-eu-kids-act/)
- Nov 2026: lawsuit alleging Gemini AI Mode on a school Chromebook helped a 13-year-old plan suicide (claim only) — [theaieducator](https://parents.theaieducator.io/posts/is-gemini-safe-for-kids)

### Inferences
- No provider's consumer product, as configured today, satisfies the proposed KIDS Act defaults (e.g., OpenAI's teen memory default-on conflicts with "no reuse of prior interactions"). Configuration alone cannot achieve this for most providers because key levers (memory default, training default, age-verification method) are provider-controlled.

### Gaps
- Official primary confirmation for several 2026 claims (Grok companion retirement, Meta relaunch, Character.AI Italy fine, Gemini Classroom retention defaults).
