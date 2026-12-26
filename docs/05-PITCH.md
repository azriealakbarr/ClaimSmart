# 05 - PITCH: 3-Minute Video, Plain-Language Glossary & Judge Q&A Defense

> Built for **GenHacks 2026** (`Healthcare & Environmental` track).
> Hard video limit: **3 minutes (180 seconds)** on YouTube or Vimeo with embedding enabled.
> Judging criteria: **Impact, Technical Execution, Creativity, Presentation, Readability**.
> Live demo: https://claimsmart-drab.vercel.app/ (`api` mode).
> Labels and numbers below match the final UI (T26 in `docs/04-TODO.md`): the landing labels were read from the production build, and the queue numbers are the ones the Golden Demo test asserts (`src/lib/data/__tests__/golden-demo.test.ts`). If the UI or the seed changes, re-run `docs/DEMO-RUNBOOK.md` and update this file in the same commit.

## 1. Before Recording

- Record on the live demo at https://claimsmart-drab.vercel.app/, or follow `docs/DEMO-RUNBOOK.md` "Clean start" for a local run. Use `api` mode so the two-tab live update is real.
- Browser at 1440 px wide, Light theme, zoom 100%. Hide bookmarks and extensions.
- Open three tabs in one window, in this order: `/` (landing), Tab A `/coder?claim=CLM-2026-0104`, Tab B `/auditor`. Click **Reset seed** once and confirm the role pill reads `HC · Hospital Coder`.
- Narration is about 395 words, an average of 132 words per minute (fastest segment about 150). Read it aloud twice with a timer before recording.

## 2. 180-Second Video Script

| Time | Screen action (exact UI labels) | Narration |
| :--- | :--- | :--- |
| **0:00 - 0:13** | Landing `/`. Wait for the splash to settle, then hold on the hero **Living Claim Folio**: `Inpatient claim · Metro General Hospital`, `CLM-2026-0104`, `R57.1 Hypovolemic shock` (`secondary Dx`), Billed DRG `DRG-391-MCC`, Claimed tariff `$2,140`, Risk index `84 /100`, `Payer review · 60-100`. | "A 34-year-old is admitted with uncomplicated gastroenteritis. Blood pressure 118 over 76, home in two days. One extra code, hypovolemic shock, moves the claim from 680 dollars to 2,140." |
| **0:13 - 0:28** | Click **Specimen** in the navbar. In the **Audit Specimen**, click stage `04 Routing`, then **Simulate FHIR Fix**: the readout moves from `84 /100` `Payer review` `DRG-391-MCC $2,140` to `0 /100` `Fast-track` `DRG-392 $680`. Scroll to **Published Context**: `20 to 40%` (`WHO, 2010`) and `Up to 1/5` (`OECD, 2017`). Switch to Tab A. | "The WHO estimates that 20 to 40 percent of health resources are lost to inefficiency. Most claim review still happens after the money is paid. ClaimSmart checks the clinical evidence before the claim leaves the hospital." |
| **0:28 - 0:57** | Tab A `/coder`. Top bar: `Metro General · Morning Shift · Snapshot 08:50`, `Simulated FHIR Sandbox`, `Live`, `HC · Hospital Coder`. Point to the dark result card (`84 / 100`, `Scored by /api/v1`, Clinical code `84`) and the **Extracted clinical signals** pill (`deterministic-lexicon` without a key, `gemini-structured` when the server holds `GEMINI_API_KEY`), then scroll to **Substantiation checklist**: five `R57.1` lines marked `MISSING` (`Recorded 118 mmHg`, `90 mmHg`, `84 bpm`, `1.1 mmol/L`, no bolus `Procedure`). | "This is Tier 1, the hospital coding desk. ClaimSmart reads the claim's HL7 FHIR R4 record. To support shock, the rule asks for at least two signs such as systolic pressure under 90 or lactate of 2 or more, plus a fluid bolus or vasopressor. The chart has none, and the discharge note says hemodynamically stable. Risk index 84 out of 100. That is a review priority, not a fraud probability." |
| **0:57 - 1:08** | Click **Align to DRG-392 ($680)**. Card changes to `0 / 100`, `Fast-track`, Variance `$0`, `Findings (0)`. Click **Submit to payer**. | "One click aligns the claim to the base group. The server re-scores it to zero, fast-track, and the coder submits." |
| **1:08 - 1:25** | Switch to Tab B `/auditor` without reloading. Point to `Fast-track 3 / 5`, `Needs decision 2` (workflow status Pended), `High-risk tier 2` (risk score Payer review 60-100), `Tariff variance at risk $0`, then the **Decision log** row `HC · Hospital Coder · Auto-approved · Submitted at risk 0: fast-track.` | "This is the payer's screen in another tab. Nobody pressed refresh. The tab polls the server for events and updated itself: three of five claims on fast-track, two still need a decision, and the 1,460 dollars at risk is now zero. The submission sits in an append-only log." |
| **1:25 - 1:55** | Click row `CLM-2026-0109` (`92/100`). Show **Cross-facility encounters**: Metro General Hospital `2026-12-18 to 2026-12-21` and Harbor Regional Clinic `2026-12-19 to 2026-12-22`, both `Inpatient overlap`, token `sha256:f3c6906e...28cd6e`. Show the **DUR alerts** row `Atorvastatin 20 mg`, `Therapeutic duplication`, `21 days of active remaining supply`. Scroll to **FHIR & cross-claim evidence graph** and Tab onto the overlap finding to light its path. | "Claim 0109 scores 92. The same patient token is billed as an inpatient at two hospitals on overlapping nights. Only a salted hash crosses the facility boundary, never the raw ID. The prescription check also catches a 30-day statin refill while 21 days of an earlier fill remain. The graph shows exactly which records support each finding." |
| **1:55 - 2:20** | In **Adjudication**, choose **Request clinical addendum**, type a rationale, click **Record decision**. Show `403 FORBIDDEN · Only a payer verifier or sandbox administrator can record a Tier 2 verdict.` Click **Switch to PA · Payer Verifier**, then **Record decision**. Show log row `PA · Payer Verifier · Addendum requested`. | "We are still signed in as the hospital coder, so the server refuses the payer decision with a 403. Switch to the payer verifier and record it. The auditor asks for clinical notes instead of denying the claim. ClaimSmart never auto-denies; people decide at both tiers." |
| **2:20 - 2:40** | Open **FHIR Inspector**. Show `Schema valid · 8 rules evaluated` and `Payer review · 84/100`. Click **Malformed sample**, then **Validate and audit**: `Schema rejected · 8 issues` with field paths. Point to **Patient pseudonymization**. | "Every bundle is validated against our FHIR R4 schemas before scoring, and a malformed bundle is rejected field by field. Scoring is plain TypeScript rules with unit tests. A language model may only extract facts from notes, and it is off by default." |
| **2:40 - 3:00** | Return to Tab B `/auditor` queue. End on the `Simulated FHIR Sandbox` badge. | "Everything you saw is synthetic data, and our tests replay this demo against both the live API and the offline mode. Our next step is a retrospective study on de-identified claims with a casemix team. ClaimSmart: check the evidence before the money moves." |

**Numbers on screen, for the caption track:** `$680`, `$2,140`, `+$1,460`, `84 / 100`, `0 / 100`, `Fast-track 3 / 5`, `Needs decision 2`, `High-risk tier 2`, `$0`, `92/100`, `2026-12-18 to 2026-12-21`, `2026-12-19 to 2026-12-22`, `21 days`, `403 FORBIDDEN`, `Schema rejected · 8 issues`. Spoken figures outside the UI: WHO 20 to 40 percent (landing reference [1]).

## 3. Plain-Language Glossary (for Non-Medical Judges)

### Money and claims

| Term | What it means |
| :--- | :--- |
| **Claim** | The bill a hospital sends to an insurer or public health plan after treating a patient. |
| **Payer** | Whoever pays the bill: a public health plan (for example Indonesia's BPJS Kesehatan) or a private insurer. |
| **ICD-10 code** | A short code for each diagnosis, such as `A09` for gastroenteritis or `R57.1` for hypovolemic shock. Published by the WHO. |
| **DRG (Diagnosis-Related Group)** | A price bucket. The payer pays one fixed amount per hospital stay based on the diagnoses, not per pill or test. More severe diagnoses land in a more expensive bucket. |
| **Casemix desk** | The hospital team that turns doctors' notes into codes and builds the claim. |
| **Upcoding** | Coding a patient as sicker than the record shows, which moves the claim into a more expensive DRG. |
| **Unbundling** | Splitting one continuous illness episode into separate claims so the hospital is paid twice. |
| **Overlap (phantom) billing** | Billing a stay that could not have happened, for example the same patient admitted at two hospitals on the same night. |
| **Tariff variance** | The difference between what was billed and what the evidence supports (`+$1,460` for `CLM-2026-0104`). |
| **Adjudication** | The payer's decision on a claim: approve, adjust the price, or ask for more information. |
| **Clinical addendum** | A note the hospital adds later to explain or correct the record. |

### Clinical terms in the demo

| Term | What it means |
| :--- | :--- |
| **Hypovolemic shock** | A dangerous state where the body has lost so much fluid or blood that organs stop getting enough oxygen. It needs emergency fluids or drugs. |
| **Systolic blood pressure** | The top number of a blood pressure reading. Under 90 mmHg is low. The demo patient had 118. |
| **MAP (mean arterial pressure)** | An average pressure that shows whether organs are getting blood. Under 65 mmHg is a warning sign. |
| **Lactate** | A blood test that rises when tissues lack oxygen. 2.0 mmol/L or more is a warning sign. The demo patient had 1.1. |
| **IV bolus** | A large volume of fluid pushed quickly into a vein to treat shock. |
| **Warfarin** | A blood thinner taken long term to prevent clots. |
| **Ketorolac** | A strong anti-inflammatory painkiller (an NSAID). With warfarin it raises the risk of stomach bleeding. |
| **Atorvastatin** | A daily cholesterol pill, usually dispensed as a 30-day supply. |
| **DUR (Drug Utilization Review)** | Checking a prescription at the moment it is written for dangerous combinations, duplicates, or too-large doses. South Korea's HIRA runs this nationwide. |
| **Therapeutic duplication** | Getting a new supply of a drug while an earlier supply should still be in the cabinet. |

### Data and software terms

| Term | What it means |
| :--- | :--- |
| **HL7 FHIR R4** | A common format for health records, so any hospital system can send data the same way. R4 is the widely adopted release. |
| **FHIR resource** | One typed record inside FHIR: `Patient`, `Encounter` (a visit or stay), `Condition` (a diagnosis), `Observation` (a vital sign or lab result), `Procedure` (something done to the patient), `MedicationRequest` (a prescription), `Composition` (a document such as the discharge summary). |
| **Bundle** | A package of FHIR resources that belong together, here everything behind one claim. |
| **Schema validation (Zod)** | An automatic check that the incoming data has every required field in the right type before any rule runs. |
| **Pseudonymization** | Replacing a real ID with a code so records can be linked without showing who the person is. |
| **Salted SHA-256** | The method used for that code: a secret extra string (the salt) is added to the ID, then a one-way hash function turns it into a fixed-length code. |
| **Risk index (0 to 100)** | ClaimSmart's score for how urgently a claim needs human review. It is a sum of rule penalties, not a probability of fraud. |
| **Fast-track / Coder hold / Payer review** | The three routes: `0-19` pays straight through, `20-59` goes back to the hospital coder, `60-100` goes to a payer reviewer. |
| **Tier 1 / Tier 2** | Tier 1 is the hospital's own check before submitting. Tier 2 is the payer's review after submission. |
| **Event polling** | Each open tab asks the server every few seconds (and whenever you return to it) whether anything changed, then refreshes. It is how Tab B updated without a reload. |
| **403 Forbidden** | The server's answer when the current user is not allowed to perform an action. |
| **TRL (Technology Readiness Level)** | A 1 to 9 scale of maturity, from idea (1) to proven in real operation (9). |

## 4. Judge Q&A Defense

> Format follows `AquaSeq-Explaination/docs/05_KILLER_QA_DEFENSE_JURI.md`: the question, why the judge asks it, and an answer that states what is built, what is not, and the source. Answers are written to be spoken in about 30 seconds.
>
> **TRL boundary (use in every answer that touches readiness):** ClaimSmart is at **TRL 3 to 4**. The rules, API, and UI work end to end in a lab setting on 5 synthetic golden claims (175 automated tests). It has not seen a real claim, has not been validated by clinicians or coders, and has no measured sensitivity or specificity. Scale definitions follow the European Commission's Horizon 2020 TRL annex [R12].

### Clinical Medical Director

#### Q1. "Who decided that shock needs systolic under 90 and lactate of 2? Patients are often resuscitated in the emergency room before admission, so the ward vitals look normal."
- **Why they ask:** They want to know whether the rubric is clinical or invented, and whether it punishes hospitals that treated the patient well.
- **Answer:**
  > "The thresholds are borrowed from published shock criteria: MAP under 65 and lactate above 2 come from the Sepsis-3 consensus [R3], and the fluid-bolus requirement follows the Surviving Sepsis Campaign's 30 mL per kg starting dose [R4]. Hypovolemic shock has no single consensus definition, so we treat these as a starting rubric that a hospital's coding committee must review, not as a diagnosis.
  > Your emergency-room point is exactly why the rule reads every `Observation` and `Procedure` in the bundle, including the emergency encounter, and asks for two markers plus an intervention. If the ER data is missing, the result is a coder hold or an addendum request. ClaimSmart never denies a claim. We have not validated the rubric on real charts; that is our TRL 4 to 5 step."

#### Q2. "Some doctors do prescribe an NSAID with warfarin, with stomach protection. Won't your DUR alerts cause alert fatigue?"
- **Why they ask:** Point-of-care alerts that fire too often get ignored.
- **Answer:**
  > "The combination is a known bleeding risk: Battistella and colleagues found higher rates of hospitalization for upper GI bleeding in older warfarin users who also took NSAIDs [R5]. Korea's nationwide DUR program screens for this kind of interaction at the point of care, and Kim and colleagues evaluated its effect on interactions and outcomes [R1]. Clinician acceptance of those alerts has been surveyed separately [R2], and fatigue is a real design concern.
  > Our sandbox has three interaction pairs, not a drug database. An alert adds a fixed penalty (+35 for warfarin with ketorolac) and offers **Hold ketorolac**; it does not block the prescription. A production version would license a maintained drug compendium and let the hospital tune which severities interrupt the prescriber."

### Enterprise Architect

#### Q3. "SQLite inside a Next.js app? How would this run for a national payer?"
- **Why they ask:** They are checking whether the team knows the difference between a demo and a system.
- **Answer:**
  > "SQLite is the disposable sandbox store, chosen so judges can run the demo with one command and no database. The important boundary is elsewhere: all scoring lives in pure TypeScript functions in `src/lib/engine/` with no I/O, and the `/api/v1` contract is written down in `docs/09-API-CONTRACT.md`. That lets the engine move behind a queue or a worker pool without changes.
  > What we measured: a median of 0.015 milliseconds per golden claim in a loop on one Xeon server, and 3.4 milliseconds for a preview request over loopback. Those are single-machine numbers, not throughput. We have not load-tested, and the live sync polls an events table every 500 ms, which suits a demo, not a national queue. Production would need Postgres, a message broker, and real authentication."

#### Q4. "Real hospitals send claims as X12 or national e-claim files, not FHIR bundles. How do you integrate?"
- **Why they ask:** Interoperability is where most health-tech pilots stall.
- **Answer:**
  > "Correct. In the US, the claim itself usually travels as an X12 837 transaction. ClaimSmart reads the clinical side, which is moving to FHIR R4: US certified health IT must offer a FHIR R4 API under the ONC Cures Act Final Rule [R8], and Indonesia's SATUSEHAT platform exchanges FHIR resources under the 2022 medical-records regulation [R10]. We would join the clinical bundle to the claim by claim ID.
  > Honest limit: our Zod schema validates a simplified ClaimSmart bundle shape built from seven R4 resource types. It is not full FHIR profile validation, and we have not connected to a real FHIR server. The adapter that maps a real R4 bundle into our shape is the first integration task."

### Healthcare Privacy Counsel

#### Q5. "National IDs have a small keyspace. Can't anyone reverse a salted SHA-256 hash by trying every ID?"
- **Why they ask:** Hashing an ID is often presented as anonymization when it is not.
- **Answer:**
  > "Yes, if they know the salt. ENISA's pseudonymisation guidance describes exactly this brute-force and dictionary risk for hashed identifiers [R6]. In the sandbox the salt is a public constant in the code, and the synthetic bundle carries the raw ID into the engine. That is fine for a demo and wrong for production.
  > In production the token must be a keyed HMAC whose key sits in a key-management service held by the payer or the health exchange, and the hospital should send only the token. Even then, pseudonymized data is still personal data under GDPR [R7], so we do not claim anonymization, HIPAA compliance, or any certification."

#### Q6. "You send discharge notes to Gemini. Isn't that patient data leaving your control?"
- **Why they ask:** Free-text notes often contain names and other identifiers.
- **Answer:**
  > "The Gemini path is off unless an operator sets `GEMINI_API_KEY`, and the demo runs without it. When enabled, it receives only the narrative, never the structured IDs; its output must pass a Zod schema; it times out after 3.5 seconds; and on any failure we fall back to a deterministic word list. It extracts facts such as 'note says hemodynamically stable'. It never scores, routes, or decides.
  > The honest gap: our sandbox notes are synthetic, so they are clean. Real notes can contain names, and removing them reliably is hard. A real deployment needs a data-processing agreement with the model provider, a de-identification step we have not built, or an on-premise model."

### Venture / Impact Judge

#### Q7. "Why would a hospital buy a tool that lowers its own bill?"
- **Why they ask:** Adoption incentives decide whether this ever leaves the hackathon.
- **Answer:**
  > "Because the alternative is worse for the hospital: a disputed claim, delayed payment, or a clawback after an audit. Tier 1 runs before submission, so the hospital fixes a weak claim privately instead of defending it later. In the demo, CLM-2026-0104 loses 1,460 dollars of unsupported billing but goes straight to payment.
  > Regulation also pushes in this direction. In Indonesia, Permenkes 16 of 2019 sets out how fraud in the national health insurance program is prevented and handled, including duties for health facilities [R9]. We expect the payer to be the first buyer, with the hospital module as part of the network. We have no customers, pilots, or revenue yet, and we do not quote a market size we have not sized ourselves."

#### Q8. "How do you know it works? Upcoding is subtle; your demo has five claims."
- **Why they ask:** They want evidence, not a polished demo.
- **Answer:**
  > "The problem is well documented: Silverman and Skinner showed hospitals shifting Medicare pneumonia cases into the highest-paying DRG between 1989 and 1996, with the largest shifts at for-profit hospitals and hospitals converting to for-profit status [R11]. What we have proven is narrower: the rules, the API, and the two-tier flow behave as specified on five synthetic claims, with 175 automated tests, including the full demo against both the live API and offline mode.
  > We have not measured accuracy on real claims. The next step is a retrospective study: run ClaimSmart on de-identified historical claims where the auditor's decision is already known, and report how often it agrees, misses, and over-flags. That moves us from TRL 4 toward 5. Until then we present ClaimSmart as a review-prioritization tool, not a fraud detector."

## 5. References

[R1] to [R6], [R8], [R9], and [R11] were checked against PubMed, the publisher, or the issuing agency on 2026-12-25. [R7], [R10], [R12], and [R13] are primary legal or standards texts cited by name. Landing-page references [1] to [4] on `/` are the WHO 2010, OECD 2017, Kim et al. 2021 [R1], and HL7 FHIR R4 entries.

- **[R1]** Kim DS, Je NK, Park J, Lee S. Effect of nationwide concurrent drug utilization review program on drug-drug interactions and related health outcome. *Int J Qual Health Care.* 2021;33(3):mzab118. doi:10.1093/intqhc/mzab118. PMID 34402911.
- **[R2]** Lee SM, et al. Physicians' and pharmacists' perceptions on real-time drug utilization review system: a nationwide survey. *Int J Qual Health Care.* PMID 28992160.
- **[R3]** Singer M, Deutschman CS, Seymour CW, et al. The Third International Consensus Definitions for Sepsis and Septic Shock (Sepsis-3). *JAMA.* 2016;315(8):801-810. doi:10.1001/jama.2016.0287.
- **[R4]** Evans L, Rhodes A, Alhazzani W, et al. Surviving Sepsis Campaign: international guidelines for management of sepsis and septic shock 2021. *Crit Care Med.* 2021;49(11):e1063-e1143. doi:10.1097/CCM.0000000000005337.
- **[R5]** Battistella M, Mamdani MM, Juurlink DN, Rabeneck L, Laupacis A. Risk of upper gastrointestinal hemorrhage in warfarin users treated with nonselective NSAIDs or COX-2 inhibitors. *Arch Intern Med.* 2005;165(2):189-192. PMID 15668365.
- **[R6]** ENISA. *Pseudonymisation techniques and best practices.* European Union Agency for Cybersecurity; 2019.
- **[R7]** Regulation (EU) 2016/679 (General Data Protection Regulation), Recital 26 and Article 4(5).
- **[R8]** Office of the National Coordinator for Health IT. 21st Century Cures Act: Interoperability, Information Blocking, and the ONC Health IT Certification Program. Final rule, 85 FR 25642, 1 May 2020; criterion 45 CFR 170.315(g)(10).
- **[R9]** Peraturan Menteri Kesehatan Republik Indonesia Nomor 16 Tahun 2019 tentang Pencegahan dan Penanganan Kecurangan (Fraud) serta Pengenaan Sanksi Administrasi terhadap Kecurangan (Fraud) dalam Pelaksanaan Program Jaminan Kesehatan.
- **[R10]** Peraturan Menteri Kesehatan Republik Indonesia Nomor 24 Tahun 2022 tentang Rekam Medis.
- **[R11]** Silverman E, Skinner J. Medicare upcoding and hospital ownership. *J Health Econ.* 2004;23(2):369-389. PMID 15019762.
- **[R12]** European Commission. Horizon 2020 Work Programme 2014-2015, General Annexes, G. Technology readiness levels (TRL).
- **[R13]** HL7 International. FHIR Release 4 (v4.0.1). https://hl7.org/fhir/R4/
