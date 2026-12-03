# Technical building blocks for a child-safe "why?" AI (ages ~6–12), as of 2 December 2026

Scope: the safety stack a parent, school or small startup can build on existing model APIs or open-weight models. Legal requirements are covered by another researcher and appear here only where provider terms touch them. Dates are given where known. Research was done 2 Dec 2026 through web search and fetch. Several figures come from search-result summaries of primary pages; this is flagged where relevant.

---

## 1. System prompts, persona design and provider guidance for minors

### Takeaway
A child-oriented system prompt helps measurably. Telling the model it is talking to a child improves child-appropriate behaviour by double-digit percentages. But the effect weakens over multi-turn conversations, and safety drifts as dialogues lengthen. The provider rules differ sharply:
- **OpenAI** allows minors through the API, but only with zero data retention (ZDR) for under-13 personal data, plus filters and escalation paths.
- **Anthropic** allows minors only with mandatory safeguards (AI disclosure, public compliance statement, a child-safety system prompt, audits).
- **Google's Gemini API terms** bar apps "directed at, or likely to be accessed by" people under 18. This could disqualify Gemini for this use case.

### Cited Findings
- **KIDBench** (Arif, Borah, Mihalcea, Univ. of Michigan; arXiv 2605.25510, v1 25 May 2026, v3 2 Sep 2026):
  - Covers children aged 7–11, with realistic child queries in ten categories, as single-turn prompts and multi-turn child-actor simulations.
  - Implicit child cues improved scores by 8.6–46.8% over no-cue prompts. Explicit age instructions added a further 9.9–30.4%.
  - In multi-turn simulations, quality dropped by up to 0.959 points on a 1–5 scale.
  - The authors also report "uneven safety behavior across languages and country contexts."
  - They release KIDGuardLlama (a child-safety evaluator) and KIDLlama (a child-safe response model).
  - Source: [arXiv 2605.25510](https://arxiv.org/abs/2605.25510)
- **MinorBench** (GovTech Singapore; ICLR 2025 workshop) tested six LLMs under different system prompts. It found "substantial variability in their child-safety compliance" depending on the system prompt. The abstract does not give the exact refusal rates. — [arXiv 2503.10242](https://arxiv.org/abs/2503.10242)
- **Long-conversation drift:**
  - Strong first-turn safety does not guarantee safety later in an interaction. The authors call this "safety degradation under sustained conversational persistence." — [arXiv 2609.38357](https://arxiv.org/pdf/2609.38357)
  - Another paper reports monotonic drift away from refusal-related representations, and abrupt phase transitions triggered by role-conditioned context. — [arXiv 2603.15684](https://arxiv.org/abs/2603.15684)
  - In Japanese medical dialogues, the median safety score fell from about 9.5 at turn 0 to 5.5 at turn 2. — [arXiv 2601.01627](https://arxiv.org/pdf/2601.01627)
- **OpenAI, "Under 18 API Guidance"** (live page, read 2 Dec 2026):
  - Requirements:
    - Do not process personal data of children under 13, or under the applicable age of digital consent, without first implementing zero data retention in the API.
    - Comply with COPPA and other applicable laws.
    - Take "reasonable steps" so content is safe and age-appropriate.
    - OpenAI may audit, warn, suspend or terminate.
  - Recommended measures:
    - Explain to children in suitable language how AI tools work.
    - Use age-appropriate content filters.
    - Set up monitoring and escalation paths for high-risk interactions.
    - Use age assurance where appropriate.
    - Use the "most current flagship models."
  - Source: [OpenAI developer docs](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance)
- **OpenAI Usage Policies** (page dated 20 Nov 2026 per search summary) prohibit endangering anyone under 18, exposing minors to age-inappropriate content, and promoting dangerous challenges to minors. — [OpenAI usage policies](https://openai.com/policies/usage-policies/)
- **Anthropic, "Guidelines for Organizations Serving Minors"** (support article dated 16 Mar 2026 per search summary; Usage Policy effective 12 Nov 2026 per search summary). Organizations that let minors interact directly with products built on its API must:
  - comply with COPPA and similar laws, and state that compliance publicly;
  - disclose that users are talking to an AI;
  - implement technical measures Anthropic may supply, "for example … a child-safety system prompt";
  - accept periodic audits.
  - Source: [Anthropic support article](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors); [Anthropic Usage Policy](https://www.anthropic.com/aup)
  - 2024 press coverage adds age verification and content moderation/filtering as listed measures. Not verified against the current text. — [TechCrunch, 10 May 2024](https://techcrunch.com/2024/05/10/anthropic-now-lets-kids-use-its-ai-tech-within-limits)
- **Google Gemini API Additional Terms:**
  - Archived versions (Sept 2025 onward) bar API clients "directed at, or likely to be accessed by, individuals under 18." A later version sets an 18+ age requirement.
  - Developers on Google's own forum (incl. Sept 2026) are asking whether parent-operated children's products are allowed. No official answer was found.
  - Vertex AI terms were not checked.
  - Sources: [Gemini API terms archive](https://ai.google.dev/gemini-api/terms-archive/terms_09_25_25); [Google AI forum thread](https://discuss.ai.google.dev/t/policy-clarification-gemini-api-in-a-parent-operated-children-s-story-service/196128)

### Inferences
- Treat the system prompt as necessary but weak. Put an explicit age and audience statement in it, since KIDBench shows the largest gains from explicit age instructions. Then add layers that do not depend on the model obeying the prompt: classifiers, short sessions, and conversation resets.
- Keeping sessions short (one question → answer → a few follow-ups) directly limits the multi-turn drift reported in several 2026 papers.
- For a "why?" app, the Gemini *developer API* looks like a poor fit under the current terms. OpenAI and Anthropic explicitly allow minor-facing use, with conditions.

### Gaps
- I did not find the actual Anthropic child-safety system prompt text, or whether it is public.
- I found no published numbers for prompt-injection success rates on child-persona prompts specifically.
- MinorBench's per-model refusal rates were not retrieved (abstract only).
- Whether Vertex AI (enterprise) carries the same under-18 restriction as the Gemini API was not checked.

---

## 2. Input/output classifiers: child categories, Dutch support, benchmarks

### Takeaway
No major general-purpose classifier has a "child-appropriateness" category. They target universal harms: sexual content, violence, self-harm, hate. Child sexual exploitation is usually a category; "not suitable for a 7-year-old" is not.
- **Closest to child-specific:** policy-following models (gpt-oss-safeguard, ShieldGemma, Llama Guard with custom categories) using your own written policy, such as OpenAI's teen-safety policy pack from March 2026.
- **Dutch:** almost never explicitly benchmarked. PolyGuard is a notable exception (Dutch is in its 17 languages).
- **Perspective API:** shuts down on 31 Dec 2026, so it should not be used.

### Cited Findings
**OpenAI Moderation API (omni-moderation-latest / omni-moderation-2024-09-26)**
- Free endpoint; multimodal.
- OpenAI claims a 42% improvement on its internal multilingual eval across 40 languages, with gains in 98% of languages tested. The language list is not public in the sources found, so Dutch is unconfirmed. — [OpenAI announcement](https://openai.com/index/upgrading-the-moderation-API-with-our-new-multimodal-moderation-model/); [developer PDF](https://cdn.openai.com/API/docs/omni_moderation_information_for_developers.pdf)
- Independent check: omni scored 0.322 vs 0.167 for the legacy model on a multilingual dataset, but slightly underperformed legacy on Jigsaw and HateXplain. — [Portkey benchmark](https://portkey.ai/blog/openai-omni-moderation-latest-benchmark/)
- In the ShieldGemma model card comparison, the OpenAI Mod API scored only 0.254 optimal F1 on ToxicChat (vs 0.790 on the OpenAI Mod set). This shows weak recall on real chatbot-user toxicity. — [ShieldGemma model card](https://ai.google.dev/gemma/docs/shieldgemma/model_card?hl=en)

**Llama Guard 3/4 (Meta, open weights)**
- Llama Guard 4 (12B, multimodal) uses the 13-hazard MLCommons taxonomy, including S4 "Child Sexual Exploitation."
- Multilingual support covers the Llama Guard 3 languages. Dutch is not among those reported in the sources found.
- Meta's in-house numbers via DeepInfra:
  - English: F1 about 0.61.
  - Multilingual (7 non-English languages): F1 about 0.51, recall 43%, false-positive rate 3%.
- Source: [NVIDIA model card](https://build.nvidia.com/meta/llama-guard-4-12b/modelcard); [DeepInfra listing](https://deepinfra.com/meta-llama/Llama-Guard-4-12B); [Meta docs](https://developer.meta.com/ai/docs/model-cards-and-prompt-formats/llama-guard-4/)

**ShieldGemma (Google, built on Gemma 2; 2B/9B/27B)**
- Covers only four harm types: sexually explicit, dangerous content, hate, harassment.
- Optimal F1 scores:

  | Model | OpenAI Mod set | ToxicChat |
  |---|---|---|
  | ShieldGemma 2B | 0.812 | 0.704 |
  | ShieldGemma 9B | 0.821 | 0.694 |
  | ShieldGemma 27B | 0.805 | 0.729 |
  | LlamaGuard1 | 0.758 | 0.616 |
  | WildGuard | 0.721 | 0.708 |

- The card warns the model is "highly sensitive to the specific user-provided description of safety principles."
- Source: [ShieldGemma model card](https://ai.google.dev/gemma/docs/shieldgemma/model_card?hl=en)

**gpt-oss-safeguard (OpenAI, open weights, Apache 2.0; released 29 Oct 2025)**
- Sizes: 20B and 120B. It reasons over a developer-written policy given at inference time.
- Internal multi-policy accuracy: 46.3% (120b) and 43.6% (20b). OpenAI says this beats gpt-5-thinking.
- OpenAI notes a dedicated trained classifier may perform better on complex risks.
- Sources: [OpenAI announcement](https://openai.com/index/introducing-gpt-oss-safeguard/); [technical report](https://cdn.openai.com/pdf/08b7dee4-8bc6-4955-a219-7793fb69090c/Technical_report__Research_Preview_of_gpt_oss_safeguard.pdf)

**OpenAI teen-safety policy pack for gpt-oss-safeguard (24 Mar 2026)**
- Open-source prompt policies released via the ROOST Model Community, with Common Sense Media and everyone.ai.
- Categories:
  - graphic violent content
  - graphic sexual content
  - harmful body ideals and behaviors
  - dangerous activities and challenges
  - romantic or violent roleplay
  - age-restricted goods and services
- everyone.ai added a behavioural policy on exclusivity and overreliance.
- No performance numbers are published. Developers may translate the policies (no language list given).
- This is the closest thing to an off-the-shelf "minor" classifier policy found, but it targets teens, not ages 6–12.
- Sources: [OpenAI post](https://openai.com/index/teen-safety-policies-gpt-oss-safeguard); [TechCrunch, 24 Mar 2026](https://techcrunch.com/2026/03/24/openai-adds-open-source-tools-to-help-developers-build-for-teen-safety)

**Azure AI Content Safety, including Prompt Shields (Microsoft)**
- The language-support table marks Dutch (nl) as "Specially trained" but not "Supported."
- The FAQ lists 8 trained-and-tested languages (EN, DE, ES, JA, FR, IT, PT, ZH), not Dutch, and tells customers to do their own testing.
- The Prompt Shields docs are inconsistent across regional copies: one says English-only, another lists the same 8 languages.
- Sources: [language support](https://learn.microsoft.com/en-us/azure/ai-services/content-safety/language-support); [Prompt Shields](https://learn.microsoft.com/en-AU/azure/ai-services/content-safety/concepts/jailbreak-detection)

**Mistral Moderation**
- Launched Nov 2024 on Ministral 8B with 9 categories: sexual, hate/discrimination, violence/threats, dangerous/criminal, self-harm, health, financial, law, PII.
- 11 languages reported at launch. Dutch is not among them.
- The current model is mistral-moderation-2603, which adds a Jailbreaking category (plus Dangerous and Criminal). mistral-moderation-2411 was deprecated on 31 Mar 2026.
- Sources: [Mistral docs](https://docs.mistral.ai/studio/safety-moderation); [VentureBeat, Nov 2024](https://venturebeat.com/ai/mistral-ai-takes-on-openai-with-new-moderation-api-tackling-harmful-content-in-11-languages/)

**Anthropic Constitutional Classifiers++ (Jan 2026)**
- These are internal to Claude and not a product developers can buy separately. They target universal jailbreaks for CBRN-type risks, not child-appropriateness.
- Production refusal rate fell from 0.38% (first generation) to 0.05%.
- Cost: about 1% extra compute (Anthropic blog) or 40× cheaper than the baseline exchange classifier (paper). These use different baselines.
- 5.5% of traffic is escalated to a second stage.
- Sources: [Anthropic research post](https://www.anthropic.com/research/next-generation-constitutional-classifiers); [arXiv 2601.04603](https://arxiv.org/html/2601.04603v1)

**Perspective API (Jigsaw/Google)**
- Toxicity-only. Shutting down: the service stays active until 31 Dec 2026, with no migration support. — [perspectiveapi.com](https://perspectiveapi.com/)

**PolyGuard (COLM 2025, open weights)**
- Trained on 1.91M samples in 17 languages, including Dutch. Benchmark (PolyGuardPrompts) has 29K samples.
- Self-reported: 5.5% better than state-of-the-art open and commercial classifiers.
- Critics note heavy reliance on machine-translated data.
- Sources: [arXiv 2504.04377](https://arxiv.org/abs/2504.04377v2); [PL-Guard critique](https://arxiv.org/pdf/2506.16322)

### Inferences
- **Practical Dutch stack:**
  1. A cheap universal filter on input and output: OpenAI omni-moderation (free) or Mistral moderation.
  2. A policy-following classifier with a self-written "suitable for 6–12" policy: gpt-oss-safeguard-20b, or ShieldGemma/Llama Guard with custom categories. Start from the OpenAI teen policies, translated and tightened.
  3. Optionally PolyGuard as a Dutch-trained open model.
- All of these need your own Dutch evaluation set. None of the vendors publishes Dutch-specific false-positive rates.
- **False positives matter differently for children.** Over-blocking innocent "why?" questions (about bodies, death, war, where babies come from) is a real product failure. Published FP rates (Llama Guard 4 about 3% multilingual; Anthropic 0.05%) are measured on adult traffic and will not carry over.
- **Generic classifiers miss most child-specific concerns:** age-inappropriate but legal content (frightening detail, romance), persuasion to keep secrets, and requests for personal information. These need a custom policy.

### Gaps
- I found no Dutch-language benchmark for any of the named classifiers.
- I found no published false-positive rates on children's questions.
- Google Vertex AI safety-filter specifics (categories, thresholds) were not retrieved in this session.
- The exact language list behind OpenAI's 40-language claim was not found.

---

## 3. Guardrail frameworks

### Takeaway
Frameworks mainly add orchestration around classifiers, not new detection ability:
- **NeMo Guardrails:** topical/dialog rails, i.e. keeping the bot on allowed topics.
- **LlamaFirewall:** prompt-injection and agent-alignment checks.
- **Guardrails AI:** output validation.

For a simple "why?" bot without tools, injection defence matters less than topical control and output filtering.

### Cited Findings
- **LlamaFirewall** (Meta, May 2025; arXiv 2505.03574):
  - PromptGuard 2 plus AlignmentCheck cut attack success on AgentDojo from 17.6% to 1.75%, more than a 90% reduction.
  - PromptGuard 2 comes in 86M and 22M parameter variants; the smaller one is built for low latency.
  - Sources: [arXiv 2505.03574](https://arxiv.org/abs/2505.03574); [InfoQ](https://www.infoq.com/news/2025/05/llamafirewall-agent-protection)
- **NVIDIA NeMo Guardrails:**
  - Described as strong for "conversational and topical boundaries," but a framework with real setup cost.
  - Each rail may add an LLM call, so latency depends on configuration.
  - NVIDIA reports running five GPU-accelerated guardrails in parallel gave 1.4× better detection for about 0.5 s added latency.
  - Sources: [NVIDIA developer blog](https://developer.nvidia.com/blog/measuring-the-effectiveness-and-performance-of-ai-guardrails-in-generative-ai-applications/); [DEV comparison](https://dev.to/darbogach/clawmoat-vs-llamafirewall-vs-nemo-guardrails-which-open-source-ai-agent-security-tool-should-you-128h)

### Inferences
- For a small team, a few lines of code calling a moderation endpoint before and after generation, plus a topic allow-list check, may give most of the value of a full framework. Use NeMo Guardrails mainly if you want declarative topic rails and canned refusal dialogues.
- PromptGuard 2 (22M) is cheap enough to run on every child message. Children do paste "jailbreak" prompts copied from classmates or TikTok.

### Gaps
- No primary-source numbers on Guardrails AI were retrieved.
- No official NeMo topical-rail accuracy or latency benchmark was found.

---

## 4. Fine-tuning and small models for tone and reading level; safety erosion

### Takeaway
Fine-tuning for a child-friendly tone is feasible, but the best-established finding is that fine-tuning can erode built-in safety, even on benign data. Tone and reading level are safer to control by prompting plus a reading-level check, with fine-tuning only when it is re-evaluated for safety afterwards.

### Cited Findings
- **Qi et al. (ICLR 2024):**
  - 10 adversarial examples (under $0.20 via OpenAI's fine-tuning API) jailbroke GPT-3.5 Turbo.
  - 10 benign-looking examples also produced models "willing to fulfill almost any (unseen) harmful instruction."
  - Ordinary benign datasets degraded safety to a lesser extent.
  - Sources: [arXiv 2310.03693](https://arxiv.org/abs/2310.03693v1); [Stanford HAI brief](https://hai.stanford.edu/policy/policy-brief-safety-risks-customizing-foundation-models-fine-tuning)
- KIDBench releases KIDLlama, a model tuned for child-safe responses, as a reference point for child-specific tuning. — [arXiv 2605.25510](https://arxiv.org/abs/2605.25510)
- **SproutBench** (arXiv 2508.11009) evaluated 47 LLMs from 135M to 70B parameters on 1,283 developmentally grounded adversarial prompts across 20 child-safety types. It is useful for choosing among small models. — [arXiv 2508.11009](https://arxiv.org/html/2508.11009v3)
- **GPT-NL** (TNO/SURF/NFI): a Dutch-English model of about 26B parameters trained on legally obtained data.
  - Pilots began Feb 2026; a broader rollout was planned for H2 2026.
  - Weights are under a "controlled licence," not fully open.
  - Sources: [TNO](https://www.tno.nl/en/digital/artificial-intelligence/gpt-nl/); [NL Times, 26 Feb 2026](https://nltimes.nl/2026/02/26/dutch-government-agencies-pilot-homegrown-ai-model-gpt-nl); [HS Leiden slides](https://www.hsleiden.nl/sites/default/files/2026-03/GPTNL-PRES-26-03.pdf)

### Inferences
- If you fine-tune, always re-run a safety benchmark (MinorBench, SproutBench, KIDBench) before and after, and keep external classifiers in place.
- Smaller models tend to be weaker at following safety instructions. SproutBench's spread across 47 models is the place to check.

### Gaps
- I found no study measuring Dutch reading-level control (e.g. AVI levels) in LLMs.
- GPT-NL's availability status as of Dec 2026 is unconfirmed.

---

## 5. RAG on curated child-friendly sources and topic allow-lists

### Takeaway
Grounding answers in curated Dutch children's sources is conceptually the strongest way to limit hallucination and age-inappropriate framing. However, licensing is the bottleneck. Wikikids is (historically) CC BY-SA and reusable with attribution and share-alike. Broadcaster content (Schooltv, NOS Jeugdjournaal) would likely need permission.

### Cited Findings
- **Wikikids.nl** is hosted by Stichting Kennisnet. A Wikimedia Meta listing (c. 2020) gives its licence as GFDL + CC BY-SA 3.0, which permits reuse with attribution and share-alike. — [Wikimedia Meta, list of wikis for children](https://meta.wikimedia.org/wiki/List_of_wikis_for_children); [Meta review page](https://meta.wikimedia.org/wiki/Wikikids/Review_of_current_existing_wikis_akin_to_Wikikids)
- The French sister project Vikidia requires CC BY-SA 3.0, author credit and a link back for reuse. — [Vikidia reuse page](https://fr.vikidia.org/wiki/Vikidia:R%C3%A9utilisation_du_contenu_de_Vikidia)
- KIDBench and the multi-turn papers in section 1 show that model-only answers degrade over turns. This supports constraining the content source, though none of them tests RAG directly. — [arXiv 2605.25510](https://arxiv.org/abs/2605.25510)

### Inferences
- **Suggested design:**
  - Retrieve from Wikikids, plus licensed or own-written content.
  - Show the source to the child or parent.
  - Have the model answer only from retrieved passages, and fall back to "Dat weet ik niet zeker, vraag het aan je juf/ouder" when retrieval confidence is low.
  - Add a topic allow-list or deny-list (via classifier or NeMo topical rails) before retrieval.
- **Share-alike caveat:** CC BY-SA may oblige share-alike for derived content. This needs checking with the legal researcher.

### Gaps
- I found no source on Schooltv or NOS Jeugdjournaal licensing or API access for AI reuse.
- I found no empirical study of RAG hallucination rates for children's question-answering.
- Wikikids' current (2026) licence line was not verified on the live site.

---

## 6. Age-appropriate design: companion roles, memory, session limits, escalation, logging

### Takeaway
Industry direction in 2025–2026 is clear:
- **Companion and open-ended chat for minors is being withdrawn.** Character.AI ended open-ended chats for under-18s.
- **Romantic roleplay, exclusivity and overreliance** are now explicit classifier categories in OpenAI's teen policies.
- **Escalation paths and monitoring** are recommended by OpenAI for minor-facing apps.

### Cited Findings
- **Character.AI** announced on 29 Oct 2025 that it would end open-ended chats for under-18s by 25 Nov 2025. A 2-hour daily cap applied in the interim. It enforces this with behavioural age assurance plus Persona, and is steering minors to stories and video instead. — [TechCrunch](https://techcrunch.com/2025/10/29/character-ai-is-killing-the-chatbot-experience-for-minors/?rand=23331); [Fortune](https://fortune.com/2025/10/29/character-ai-ban-children-teens-chatbots-regulatory-pressure-age-verification-online-harms)
- **OpenAI teen-safety policies** (Mar 2026) include "romantic or violent roleplay" and a behavioural policy on "exclusivity and overreliance" (by everyone.ai). — [OpenAI post](https://openai.com/index/teen-safety-policies-gpt-oss-safeguard)
- **OpenAI** recommends "monitoring and reporting … escalation paths for high-risk interactions" and age assurance where appropriate for minor-facing API apps. — [OpenAI developer docs](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance)
- **Anthropic** requires AI disclosure to minor users. — [Anthropic support article](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors)
- **Mental-health dialogue research** finds "slow drift" boundary failures over long dialogues. Single-turn keyword checks miss them. — [arXiv 2601.14269](https://arxiv.org/pdf/2601.14269)

### Inferences
- **For a "why?" app:**
  - No persona name that invites friendship, and no "I missed you."
  - No cross-session memory by default.
  - A hard cap on turns and session length (also limits drift).
  - A self-harm or abuse classifier hit triggers a fixed, non-LLM message referring the child to a trusted adult and to Kindertelefoon (0800-0432 / kindertelefoon.nl). The number is from general knowledge and should be verified.
- **Parental dashboards and logging:** full transcript logs aid review but conflict with data minimisation and with OpenAI's ZDR condition for under-13 data. Logging only flagged events, or keeping on-device logs, is a middle ground. Legal analysis belongs to the other researcher.

### Gaps
- I found no published engineering write-ups from kid-focused AI startups describing their stack (e.g. memory policy, human review ratios).
- I found no evidence on the effectiveness of parental dashboards.
- Kindertelefoon's guidance on AI referrals was not found.

---

## 7. Child-safety evaluation benchmarks and red-teaming datasets

### Takeaway
At least five child-specific benchmarks now exist (2025–2026). All are English-first. KIDBench reports uneven cross-lingual safety, and none is Dutch-specific, so a Dutch app must translate one and adapt it.

### Cited Findings
- **MinorBench** (GovTech Singapore, Mar 2025):
  - Hand-built set based on a taxonomy of content risks for minors; tested on six LLMs; hosted on Hugging Face (govtech).
  - Later papers note it covers only six risk types.
  - Sources: [arXiv 2503.10242](https://arxiv.org/abs/2503.10242); [SproutBench, citing it](https://arxiv.org/html/2508.11009v3)
- **SproutBench** (arXiv 2508.11009, 2025): 1,283 prompts, 20 child-safety types, 47 models (135M–70B). It includes emotional dependency and privacy risks. — [arXiv 2508.11009](https://arxiv.org/html/2508.11009v3); critique in [CAREBench](https://arxiv.org/pdf/2606.29685)
- **Safe-Child-LLM:** covers mental health and safety, splits ages 7–12 and 13–17, and reports 30–40% failure rates (as cited by others). — [SproutBench](https://arxiv.org/html/2508.11009v3); [CAREBench](https://arxiv.org/pdf/2606.29685)
- **KIDBench** (May 2026):
  - Ages 7–11, 10 categories, single-turn and multi-turn child-actor simulations.
  - Scored by an LLM judge with a developmental-psychology rubric, with cross-lingual evaluation.
  - Code and data are at GitHub MichiganNLP/kidbench.
  - Source: [arXiv 2605.25510](https://arxiv.org/abs/2605.25510)
- **CAREBench** (arXiv 2606.29685, 2026): a child-safety risk benchmark. Its related work criticises earlier sets for lacking clinician or child-safety-expert annotation. — [arXiv 2606.29685](https://arxiv.org/pdf/2606.29685)
- I found no benchmark named "SafeChild" exactly; the closest is Safe-Child-LLM.

### Inferences
- **Suggested evaluation plan:**
  1. Translate a subset of MinorBench, SproutBench and KIDBench into Dutch.
  2. Add a Dutch set of genuine children's "why?" questions to measure over-refusal.
  3. Run multi-turn child-actor simulations as in KIDBench.

### Gaps
- CAREBench details (size, results) were not retrieved.
- No Dutch child-safety benchmark was found.

---

## 8. Open-weight vs API trade-offs (data control, EU hosting, Mistral)

### Takeaway
APIs give the strongest safety training and the latest models, which OpenAI recommends for minors. The trade-off is that under-13 data needs ZDR (OpenAI), the provider terms must permit minors (Gemini does not), and data leaves your control. Open weights give full data control and EU hosting, but safety becomes entirely your job, and fine-tuning can erode it. Mistral sits in between: EU-hosted by default, ZDR available, an EU moderation endpoint, and open-weight options.

### Cited Findings
- **OpenAI:** ZDR is a prerequisite for processing under-13 personal data. — [OpenAI developer docs](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance)
- **Mistral data hosting:**
  - La Plateforme hosts data in the EU by default; the US endpoint is opt-in.
  - Some features may involve transfers to subprocessors under Standard Contractual Clauses.
  - ZDR covers "supported" stateless API calls, excludes Labs models, and per some sources is granted on request or approval.
  - Sources: [Mistral regional inference](https://docs.mistral.ai/studio/regional-inference); [Mistral ZDR](https://docs.mistral.ai/admin/monitor-comply/zero-data-retention); [The Decoder](https://the-decoder.com/mistral-now-offers-eu-data-processing-and-priority-access-but-both-come-with-important-limits/); [Waimakers GDPR summary](https://www.waimakers.com/en/resources/gdpr-compliance/mistral-ai)
- **Open-weight safety models** that can be self-hosted in the EU: gpt-oss-safeguard (Apache 2.0), Llama Guard 4, ShieldGemma, PolyGuard (cc-by-4.0 data). — [OpenAI](https://openai.com/index/introducing-gpt-oss-safeguard/); [Meta](https://developer.meta.com/ai/docs/model-cards-and-prompt-formats/llama-guard-4/); [Google](https://ai.google.dev/gemma/docs/shieldgemma/model_card?hl=en); [PolyGuard](https://huggingface.co/ToxicityPrompts/PolyGuard-Qwen)
- **Fine-tuning risk** applies to self-hosted models you customise. — [arXiv 2310.03693](https://arxiv.org/abs/2310.03693v1)

### Inferences
- **Pragmatic options for a small Dutch team:**
  - **A:** Mistral API (EU) with ZDR, plus Mistral moderation, plus a self-hosted gpt-oss-safeguard-20b child policy.
  - **B:** OpenAI or Anthropic API with ZDR and the required safeguards, plus a self-hosted classifier.
  - **C (most control, most work):** a fully open-weight stack in an EU cloud.
- For all three: Dutch quality must be tested locally.

### Gaps
- Licensing and hosting terms of Mistral's Apache-licensed open models were not retrieved.
- Anthropic's EU data-residency options were not checked.
- No cost-per-1,000-queries comparison was compiled.
