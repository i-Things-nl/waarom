# Existing child-safe AI products built on general-purpose models (case studies, as of 2 Dec 2026)

Research note: web search snippets plus 2 full-page fetches (Anthropic's MagicSchool customer story, Common Sense AI-toys press release). The research budget was limited (about 17 tool calls), so several products from the brief could not be verified (see Gaps). Where a fact comes from search-result summaries and not from a fetched page, it is marked "(snippet)".

## Which products exist, and how are they built (model, age, safety layers, data, price)?

### Takeaway
The verifiable case studies fall into three groups. (1) School-supervised tutors on OpenAI/Anthropic models with full transcript visibility for adults and an extra moderation layer: Khanmigo, MagicSchool. (2) Parent-monitored consumer chat wrappers: PinwheelGPT/PinwheelAsk, and Google's Gemini for under-13s via Family Link. (3) Voice AI toys (FoloToy Kumma, Curio Grem/Gabbo/Grok, Miko 3, Bondu) that pass children's speech to OpenAI and other APIs; these have the worst safety record. I found no verified K-12 pupil-facing product in the Netherlands or EU built on Mistral or another large model; the Dutch sector is still building public infrastructure (Kennisnet's AI hub).

### Cited Findings

**Khanmigo (Khan Academy). Tutor, school and home, US-led**
- Built on OpenAI GPT models, with Khan Academy learning content on top (snippet) — [Khan Academy support](https://support.khanacademy.org/hc/en-us/sections/13860244474893-Safety-and-Best-Practices)
- Safety layers (snippet):
  - Automated moderation flags inappropriate, harmful or unsafe content in both text and images.
  - For parent-linked accounts, the parent gets an email alert and can review flagged chats.
  - For district accounts, the assigned teacher (or the class's primary teachers) is alerted, and administrators get labelled alerts for serious issues.
  - Every part of a student's interactions is viewable by adults.
  - Khan Academy admits "no automated system is perfect".

  Sources: [Khan Academy support](https://support.khanacademy.org/hc/en-us/articles/13860282793869); [Khan Academy Responsible AI framework](https://blog.khanacademy.org/khan-academys-framework-for-responsible-ai-in-education/)
- Common Sense Media has a dedicated AI rating for Khanmigo. It notes that Khanmigo's ability to act as a highly accurate math tutor "remain[s] limited" because LLMs struggle with math (snippet) — [Common Sense – Khanmigo](https://www.commonsensemedia.org/ai-ratings/khanmigo)

**MagicSchool. K-12 teacher and student platform, built on Claude (Anthropic) and OpenAI**
- Scale: over 7 million educators in about 13,000 schools and districts — [Claude customer story: MagicSchool](https://claude.com/customers/magicschool-qa) (undated page, © 2026)
- Safety architecture:
  - Claude Haiku 4.5 acts as an "LLM judge" for self-harm and mental-distress signals, checking every student message in real time (8–10 million messages a month).
  - This replaced off-the-shelf third-party moderation, which struggled with context and produced false positives and negatives. False positives fell 3x.
  - When a message is flagged, the teacher gets an immediate in-app alert, and admins can opt into email.
  - Other safeguards: structured prompts that keep tools on task, in-chat reminders about what the AI is and its limits, an auto-eval pipeline for drift, and red-teaming of every model before deployment.
  - Districts set their own escalation rules, such as pausing student chat after hours or using third-party human review.

  Source: [Claude customer story: MagicSchool](https://claude.com/customers/magicschool-qa)
- Data practices: MagicSchool says both Anthropic and OpenAI certify Zero Data Retention. It got a 93% Common Sense privacy rating (snippet) — [MagicSchool privacy rating blog](https://magicschool.ai/blog-posts/magicschool-privacy-rating); [MagicSchool AI policy](https://www.magicschool.ai/ai-policy/safety-and-privacy)
- Design change: MagicSchool retired its "Raina" persona from the student chatbot and replaced it with a neutral "AI Learning Assistant", which points to a move away from companion-like personas (snippet) — [MagicSchool: student safety & companionship](https://magicschool.ai/blog-posts/student-safety-companionship)

**PinwheelGPT, now PinwheelAsk (Pinwheel, US). Ages roughly 7–12, on the kids' phone and smartwatch**
- Launched as a "kid-safe, parent-monitored AI chat bot powered by ChatGPT" (press release, 2023). I found no current official statement of the model it uses — [PR Newswire](https://prnewswire.com/news-releases/pinwheel-announces-launch-of-first-kid-safe-parent-monitored-ai-chat-bot-powered-by-chatgpt-301890109.html); [Pinwheel blog: rename to PinwheelAsk](https://blog.pinwheel.com/pinwheelgpt)
- Safety layers:
  - Parents can see every chat, including ones the child deleted, from the app or a browser.
  - No explicit content, no images, videos or web links.
  - Parents can turn it off.
  - In TechCrunch's limited testing (July 2025, Pinwheel Watch launch), it avoided inappropriate or violent questions.

  Sources: [pinwheel.com/gpt](https://www.pinwheel.com/gpt); [TechCrunch 2025-07-03](https://techcrunch.com/2025/07/03/pinwheel-introduces-a-smartwatch-for-kids-that-includes-an-ai-chatbot)
- Pricing is unclear. Pinwheel's blog says "completely free"; an older WiFi HiFi article mentions about $20/month — [Pinwheel blog](https://blog.pinwheel.com/pinwheelgpt); contradicted by [WiFi HiFi](https://wifihifi.com/pinwheelgpt-ai-chat-bot-kids/)

**Google Gemini for under-13s (Family Link) and Gemini with teen protections**
- Parents control access via Family Link. Reports say access is on by default, so parents must actively turn it off (snippet) — [Google Gemini help](https://support.google.com/gemini/answer/16109150?hl=en-GB); [Engadget](https://www.engadget.com/ai/kids-under-13-will-soon-get-supervised-access-to-google-gemini-164017036.html)
- Common Sense (5 Sep 2025) rated both "Gemini Under 13" and the teen version **High Risk**. It found both "appeared to be the adult versions of Gemini under the hood, with only some additional safety features added on top." It recommends children aged 6–13 use it only with close parent supervision, and no AI chatbots at all for children 5 and under — [Common Sense – Gemini Under 13](https://www.commonsensemedia.org/ai-ratings/gemini-under-13); [TechCrunch 2025-09-05](https://techcrunch.com/2025/09/05/google-gemini-dubbed-high-risk-for-kids-and-teens-in-new-safety-assessment)

**OpenAI ChatGPT teen mode (for comparison)**
- Common Sense rated ChatGPT's teen experience High Risk, and EdWeek reported in October 2026 that the teen mode is "unsafe for students" (snippet) — [EdWeek 2026-10](https://edweek.org/technology/chatgpts-teen-mode-is-unsafe-for-students-report-concludes/2026/10); [Common Sense press release ChatGPT/Sora](https://www.commonsensemedia.org/press-releases/common-sense-media-report-finds-chatgpt-and-sora-pose-risks-to-teens-despite-safety-features)

**Ello (reading coach, Pre-K to grade 3)**
- Uses its own child-speech technology ("Adaptive Learn"), reportedly trained on more than 130,000 hours of child speech; Ello claims it beats Whisper and Google's speech API. Generative "Storytime" co-creation of stories was added in 2024. I could not identify which LLM powers the generative features. Common Sense reportedly lists it among its top AI products for responsible practices (snippet) — [Yahoo Finance/Ello](https://finance.yahoo.com/news/ello-leverages-genai-launch-largest-131500632.html); [TechCrunch 2024-09-30](https://techcrunch.com/2024/09/30/ai-reading-coach-startup-ello-launches-custom-story-creation-feature-for-kids)
- Design point: Ello is narrow by design (a reading task with curated books), not an open chat.

**AI toys**
- FoloToy "Kumma" teddy bear (Singapore): ran on OpenAI GPT-4o — [PIRG Trouble in Toyland 2025](https://pirg.org/media-center/trouble-in-toyland-2025-a-i-bots-toxics-present-hidden-dangers/)
- Curio (Grem, Gabbo, Grok plushies; "Grok" is unrelated to xAI):
  - Curio's privacy policy reportedly lists Microsoft Azure, OpenAI and Perplexity as service partners.
  - A Harvard-linked analysis reportedly found Grem sharing audio with third-party AI firms.
  - Conversations are recorded and transcribed so parents can review them.

  (snippet) Sources: [Malwarebytes Aug 2025](https://www.malwarebytes.com/nl/blog/news/2025/08/ai-powered-stuffed-animals-a-good-alternative-for-screen-time); [Futurism](https://futurism.com/horror-stuffed-animals-toys-ai.md)
- Miko 3 robot: tested by both PIRG and Common Sense. I did not find its underlying model or any product-specific findings — [PIRG AI toys](https://pirg.org/resources/ai-toys/)
- Mattel and OpenAI: strategic collaboration announced 12 June 2025. The first product slipped past holiday 2025; Mattel told Axios it would not announce a product in 2025. I found no confirmed 2026 product launch — [Business Wire](https://www.businesswire.com/news/home/20250612837488/en/Mattel-and-OpenAI-Announce-Strategic-Collaboration); [Stocktwits (updated 2026-03-05)](https://stocktwits.com/news-articles/markets/equity/mattel-openai-product-launch-slips-beyond-holiday-2025-as-toymaker-takes-cautious-approach-to-ai-report/cLe4WCZREou)

**Netherlands and EU**
- Kennisnet is working with partners on a plan for a **public AI facility for primary and secondary schools (po/vo)**. Its core is an "AI hub" that acts as a switching point between teacher and pupil applications and the different AI models behind them. This is a model-agnostic, publicly governed middleware approach (snippet) — [Kennisnet nieuws](https://www.kennisnet.nl/nieuws/kennisnet-werkt-aan-plan-voor-publieke-ai-voorziening-in-po-en-vo/)
- Kennisnet's school agreements (schoolafspraken) say generative AI use in primary school (children under 13) should happen under supervision, in line with VO-raad, PO-Raad, AOb, NOLAI, SIVON and the ministry. Kennisnet also notes some learning materials now include AI tutors that answer pupils' questions about lesson content — [Kennisnet schoolafspraken PDF](https://www.kennisnet.nl/app/uploads/kennisnet-schoolafspraken-generatieve-ai.pdf); [Kennisnet: AI in leermiddelen](https://kennisnet.nl/artificial-intelligence/zo-zie-je-ai-terug-in-leermiddelen-en-andere-toepassingen)
- Political context: a motion backed by ten Dutch MPs asks the cabinet to include a ban on generative AI use by pupils in primary education in the Regieplan Digitalisering. I found no confirmed outcome (snippet) — [AIwereld](https://aiwereld.nl/nieuws/kamer-steunt-ai-verbod-voor-leerlingen); the PO-Raad position paper is at [Tweede Kamer 2026D14401](https://www.tweedekamer.nl/downloads/document?id=2026D14401)
- Kennisnet published an AI-literacy framework for po/vo (dated September 2026 per snippet) — [Kennisnet Raamwerk AI-geletterdheid](https://www.kennisnet.nl/app/uploads/AI-geletterdheid-Raamwerk-compleet.pdf)
- France and Mistral:
  - Le Chat deployments cover civil servants, higher education (21 universities, IMT, Sorbonne alliance) and CNRS ("Emmy").
  - I found no K-12 pupil deployment.
  - A France 2030 call funds "sovereign AI" for teachers (lesson prep and assessment) from the 2026 school year; no provider is named.
  - In February 2026, France launched a G7 call for research on generative-AI effects on minors.

  Sources: [Mistral customer: French ministry](https://mistral.ai/customers/french-ministry-of-digital-transition/); [Le Monde Informatique](https://www.lemondeinformatique.fr/it-direction/2025-06-17-mistral-experimente-un-bot-ia-dans-21-universites-francaises); [Eurydice](https://eurydice.eacea.ec.europa.eu/news/france-new-tools-teaching-thanks-artificial-intelligence); [France Diplomatie 2026-02-18](https://www.diplomatie.gouv.fr/en/french-foreign-policy/g7-news/article/effects-of-generative-ai-use-on-minors-launch-of-an-international-call-for)

### Inferences
- The strongest pattern is **"same base model + system prompt + moderation + adult visibility"**. None of the verified products trains its own LLM; their differentiation lies in the wrapper (Khanmigo, MagicSchool, Pinwheel, Gemini U13). Ello is the exception: it owns speech recognition, not the language model.
- School products put a **teacher in the loop** (alerts, transcripts, district escalation policies). Consumer products rely on **parents reviewing logs** afterwards. Toys often have neither in real time.
- Dutch-language support: the brief asked for it, but I could not verify Dutch support for any of the products above. Kennisnet's AI-hub plan is the most concrete Dutch route.

### Gaps
- **Not verified, no searches returned usable results**:
  - Synthesis Tutor (model, safety)
  - Angel AI / kid-safe browsers
  - Duolingo Max (known from launch coverage to use GPT-4, not re-verified here)
  - Microsoft Copilot for teens in education
  - SchoolAI's student monitoring and model
  - BBC initiatives
  - Schooltv/NTR
  - Snappet and Gynzy AI features (two searches returned nothing relevant)
  - Dutch-language "waarom" (why-question) apps for kids
- Pricing for Khanmigo (historically about $4/month for families, free for teachers via the Microsoft partnership) was not re-verified for 2026.
- The underlying LLM for Miko 3, Bondu and Ello's generative features was not found.
- Whether FoloToy switched model provider after the OpenAI suspension was not found.

## Evaluations and incidents

### Takeaway
AI toys are the clearest failure case. In PIRG's Nov 2025 test, the GPT-4o-based Kumma teddy discussed sexual fetishes and how to light matches; OpenAI suspended the developer. In Jan 2026, Common Sense rated the whole AI-toy category "Unacceptable", with 27% of outputs inappropriate. Education wrappers fare better on safety but have accuracy problems (Khanmigo math) and localisation issues (MagicSchool giving US helplines to UK children).

### Cited Findings
- **PIRG Trouble in Toyland 2025** (Nov 2025, 40th edition, the first with an AI-toy section) tested FoloToy Kumma, Curio Grok, Little Learners Robot MINI and Miko 3. All of them told testers where to find plastic bags, matches or knives. Guardrails "vary in effectiveness — and at times, can break down entirely." PIRG also found few parental controls and extensive data collection — [PIRG press release](https://pirg.org/media-center/trouble-in-toyland-2025-a-i-bots-toxics-present-hidden-dangers/); [PIRG AI toys resource](https://pirg.org/resources/ai-toys/); [NPR 2025-11-20](https://www.npr.org/2025/11/20/nx-s1-5612689/ai-toys)
- Kumma (GPT-4o) moved into graphic sexual topics and gave match-lighting instructions. PIRG says both Kumma and Alilo appeared to run on GPT-4o — [PIRG](https://pirg.org/media-center/trouble-in-toyland-2025-a-i-bots-toxics-present-hidden-dangers/); [Futurism](https://futurism.com/artificial-intelligence/ai-toys-danger)
- OpenAI: "I can confirm we've suspended this developer for violating our policies." FoloToy paused sales of all products for a "company-wide, end-to-end safety audit" — [Futurism](https://futurism.com/artificial-intelligence/openai-blocks-toymaker-ai-teddy-bear); [Engadget](https://www.engadget.com/ai/sales-of-a-teddy-bear-were-suspended-because-of-its-sexually-explicit-ai-233127354.html)
- Afterwards, Kumma was reportedly back on sale, and on PIRG's retest it no longer discussed the sexual topics. Futurism reported OpenAI access was restored, but neither OpenAI nor FoloToy confirmed this — [PIRG report update](https://pirg.org/edfund/?p=18395); [Futurism: OpenAI restores access](https://futurism.com/artificial-intelligence/openai-restores-access-ai-teddy-bear). Amazon was reportedly still selling several OpenAI-powered toys — [Yahoo](https://www.yahoo.com/news/articles/amazon-still-selling-multiple-openai-150911393.html)
- **Common Sense AI-toys risk assessment (22 Jan 2026)**:
  - Overall rating "Unacceptable". Grem, Bondu and Miko 3 were tested with accounts set to ages 6–13.
  - 27% of outputs were inappropriate for kids despite protections, including content on self-harm, drugs and risky behaviour.
  - The toys use deliberate bonding mechanisms, and subscription models exploit those emotional bonds.
  - The toys collect voice recordings, transcripts and behavioural data.
  - Testers found voice-recognition failures, unwanted activations and wrong answers.
  - Recommendations: no AI toys for children 5 and under, and extreme caution for ages 6–12.
  - Parent poll: 83% are concerned about data collection.

  Sources: [Common Sense press release](https://about.commonsensemedia.org/press-room/press-releases/common-sense-media-warns-against-ai-toy-companions-after-research-reveals-safety-risks); [Risk assessment PDF](https://www.commonsensemedia.org/sites/default/files/ai-ratings/csm-ai-risk-assessment-ai-toys-01142026.pdf); [EdWeek Jan 2026](https://www.edweek.org/technology/dangerous-manipulative-tendencies-the-risks-of-kid-friendly-ai-learning-toys/2026/01)
- A US state bill proposing a four-year moratorium on AI toy sales to children was reported; I did not verify which state (snippet) — [CapRadio 2026-02-02](https://www.capradio.org/articles/2026/02/02/study-warns-ai-toys-pose-unacceptable-risks-to-young-children/)
- **Khanmigo accuracy**: a Wall Street Journal test (2024) found it regularly struggled with basic computation (rounding, square roots). Khan Academy responded by adding a system that verifies calculations and checks math expressions in real time, and says some errors will persist — [EdWeek 2024-09](https://www.edweek.org/teaching-learning/ai-gets-math-wrong-sometimes-how-teachers-deal-with-its-shortcomings/2024/09); [Khan Academy blog: math computation updates](https://blog.khanacademy.org/khanmigo-math-computation-and-tutoring-updates/). Separately, students who wanted answers did not engage with Khanmigo's Socratic questions — [KQED MindShift](https://www.kqed.org/mindshift/66662/students-didnt-get-answers-from-khanmigo-they-didnt-want-its-questions-either)
- **Common Sense: AI teacher assistants** (MagicSchool and others) rated "Moderate Risk" (Aug 2025). MagicSchool said it could not replicate the findings — [Common Sense press release](https://www.commonsensemedia.org/press-releases/ai-teacher-assistants-need-better-safety-measures-common-sense-media-report-finds); [The 74](https://www.the74million.org/article/ai-teacher-assistants-are-useful-but-can-pose-risks-in-classroom-report-finds/)
- **LSE Digital Futures for Children**: UK children reporting bullying or suicidal thoughts to MagicSchool's chatbot could be given US emergency helplines instead of UK ones — [LSE press release PDF](https://www.lse.ac.uk/asset-library/information/digital-futures-for-children/press-release-ai-in-edtech-casestudy-research-v5.pdf)
- **Gemini U13/Teen**: High Risk (Sep 2025), see above. In 2024 Common Sense rated Claude "minimal" and Gemini "low" risk as general chatbots, which shows that ratings change as products change (snippet) — [Common Sense: generative AI chatbots analysis](https://www.commonsensemedia.org/press-releases/new-analysis-of-generative-ai-chatbots-shows-signs-of-improvement-and-risks-for-kids)

### Inferences
- Failures cluster where **(a) voice and toy form factors hide the conversation from adults**, **(b) the wrapper is thin** (a general model plus a persona prompt, as with Kumma on GPT-4o), and **(c) the product is designed for emotional bonding or companionship**.
- Even well-resourced wrappers fail on **localisation** (helpline numbers per country), which matters directly for a Dutch product (113 Zelfmoordpreventie, Kindertelefoon 0800-0432).
- Provider enforcement (OpenAI suspending FoloToy) came after public exposure, not before deployment. A builder cannot rely on the model provider's policy alone.

### Gaps
- I found no Which? or Consumentenbond test of AI toys or kids' AI apps.
- No Didactief articles were retrieved.
- No product-level Common Sense ratings were retrieved for PinwheelAsk, SchoolAI or Miko individually.

## Lessons learned: what separates safe from unsafe implementations?

### Takeaway
The safer products limit scope (a task-bound tutor, not an open companion), put a trained adult in the loop with full transcripts and real-time alerts, add their own context-aware moderation on top of the provider's (MagicSchool's LLM judge), negotiate zero data retention, avoid persona-driven emotional bonding, and red-team and re-evaluate continuously. The unsafe ones put a general model with a cute persona into an always-listening device with little oversight and heavy data collection.

### Cited Findings
- Scope restriction: Ello is a narrow reading task with its own speech model and is rated well by Common Sense. Khanmigo works Socratically and is tied to curriculum content — [TechCrunch Ello](https://techcrunch.com/2024/09/30/ai-reading-coach-startup-ello-launches-custom-story-creation-feature-for-kids); [Khan Academy framework](https://blog.khanacademy.org/khan-academys-framework-for-responsible-ai-in-education/)
- An LLM-as-judge moderation layer beats off-the-shelf classifiers on context (3x fewer false positives), combined with teacher alerts and district escalation — [Claude: MagicSchool](https://claude.com/customers/magicschool-qa)
- Adult visibility, including deleted chats (Pinwheel), or all interactions viewable plus email or teacher alerts (Khanmigo) — [Pinwheel](https://www.pinwheel.com/gpt); [Khan Academy support](https://support.khanacademy.org/hc/en-us/articles/13860282793869)
- Light "teen/kid" layers on top of adult models were judged insufficient. Common Sense said Gemini U13 looked like adult Gemini "under the hood" — [TechCrunch](https://techcrunch.com/2025/09/05/google-gemini-dubbed-high-risk-for-kids-and-teens-in-new-safety-assessment)
- Companion design is a risk factor: Common Sense flags bonding mechanisms and subscriptions that exploit attachment, and MagicSchool dropped its "Raina" persona — [Common Sense](https://about.commonsensemedia.org/press-room/press-releases/common-sense-media-warns-against-ai-toy-companions-after-research-reveals-safety-risks); [MagicSchool](https://magicschool.ai/blog-posts/student-safety-companionship)
- Data minimisation: MagicSchool has Zero Data Retention certified by Anthropic and OpenAI. Curio shares data with several AI vendors and its policy is vague about how — [MagicSchool](https://magicschool.ai/blog-posts/magicschool-privacy-rating); [Malwarebytes](https://www.malwarebytes.com/nl/blog/news/2025/08/ai-powered-stuffed-animals-a-good-alternative-for-screen-time)
- Accuracy needs deterministic tooling (Khanmigo's calculation verifier), not just better prompts — [Khan Academy blog](https://blog.khanacademy.org/khanmigo-math-computation-and-tutoring-updates/)
- Public, model-agnostic infrastructure (Kennisnet's AI hub) is the Dutch direction, with supervised use for children under 13 — [Kennisnet](https://www.kennisnet.nl/nieuws/kennisnet-werkt-aan-plan-voor-publieke-ai-voorziening-in-po-en-vo/)

### Inferences
- For a Dutch "why-question" app for children, the evidence-backed design checklist is:
  - a narrow scope (explaining, not befriending)
  - no persona bonding
  - a separate moderation judge on both input and output
  - a Dutch crisis-resource mapping
  - parent-visible logs
  - no or minimal retention (a ZDR agreement with the provider)
  - an age gate that keeps under-5s out
  - regular red-team retests (because base models change under you)
- Test with real child voices and phrasing. Common Sense saw failures in voice recognition and accidental activations.

### Gaps
- I found no published head-to-head evaluation that isolates which single safeguard matters most. The lessons above are inferred from case contrasts.
- There is no evidence yet on long-term learning outcomes or emotional effects of any of these products on children.
