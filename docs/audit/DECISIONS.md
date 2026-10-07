# Architectural, Clinical & Privacy Decision Records
**Project:** MedGemma OB/GYN Consultation Gateway (v1.1.0)  
**Target:** Klinik Arissa (dr. Kemas Anhar, SpOG, MARS), Palembang, Indonesia  
**Audit Phase:** Phase 1 Deliverables  
**Status:** Working Draft for Clinician & Legal Alignment  

---

## 1. Summary of Autonomous Engineering Decisions
The following engineering and security fixes represent unambiguous best practices and are adopted immediately without requiring external policy approval:

### DEC-01: Gating or Removing `/api/lmstudio/v1/chat/completions` (SEC-01)
- **Decision:** Restrict or remove the unauthenticated `/api/lmstudio/v1/chat/completions` endpoint. In production, this route must either require an internal administrative Bearer token or be disabled by default via environment configuration (`ENABLE_LOCAL_PROXY=false`).
- **Rationale:** Prevents arbitrary external abuse of host GPU/CPU compute while maintaining backward compatibility for internal testing when explicitly enabled.

### DEC-02: Rate Limiting & Proxy IP Validation (SEC-02, SEC-03)
- **Decision:** Configure SlowAPI to only extract client IP from `X-Forwarded-For` or `CF-Connecting-IP` if the incoming socket connection (`request.client.host`) originates from a trusted reverse proxy (e.g., loopback `127.0.0.1` or specific cloud load balancer IP ranges). Otherwise, fall back strictly to `request.client.host`.
- **Rationale:** Prevents rate limit bypass via spoofed HTTP headers.
- **Spend Circuit Breaker:** Implement an in-memory sliding hourly token budget for Gemini API calls to prevent financial exhaustion.

### DEC-03: Dependency & Packaging Integrity (OPS-01)
- **Decision:** Explicitly add `tenacity>=8.2.0` to `backend/requirements.txt` and pin core versions to prevent supply-chain breakage on fresh installs.
- **Rationale:** Resolves immediate startup crash in clean Docker and virtual environments.

### DEC-04: Port Alignment Across Environments (OPS-01)
- **Decision:** Standardize port configuration across `package.json`, Docker, and Vite proxy to use `PORT=8080` uniformly in production and default local dev, while allowing `PORT` environment overrides.
- **Rationale:** Eliminates connection failures between the Vite development server proxy and the Uvicorn backend.

### DEC-05: Regex Statefulness Bug in Clinical Highlighter (FNT-01)
- **Decision:** Fix `highlightMedicalTerms()` in `frontend/src/components/ChatBubble.tsx` by instantiating regex without stateful leakage or explicitly resetting `lastIndex = 0` on every iteration.
- **Rationale:** Ensures all medical terms in AI responses are reliably and deterministically styled.

### DEC-06: Hardening Input Sanitization & Parameter Validation (SEC-07, SEC-08, SEC-09)
- **Decision:** 
  1. Apply Unicode NFKC normalization and multi-pass tag stripping in `sanitize_user_input()`.
  2. Validate and sanitize `name` and `lmp` fields in `PatientContextModel`.
  3. Validate `role` attributes in incoming `chatHistory` so clients cannot inject synthetic `system` or unauthorized `assistant` prompts.

---

## 2. Clinical & Medical Decisions Requiring Clinician Alignment (dr. Kemas Anhar, SpOG)

The following items involve medical ethics, diagnostic scope, and doctor-patient communication policies. They are submitted to **dr. Kemas Anhar, SpOG, MARS** for clinical concurrence:

### CLN-DEC-01: Handling of Patient Ultrasound Images (Finding CLN-01)
- **Context:** The frontend currently allows patients to upload ultrasound images (up to 5MB), but the backend ignores the image bytes completely and runs text-only inference.
- **Options:**
  - **Option A (Transparent Triage - Recommended for Small Clinic):** Retain the image upload feature for human clinic staff, but clearly inform the patient in the chat interface that *the automated AI assistant cannot interpret ultrasound scans*, and automatically package the image for the WhatsApp clinic staff referral.
  - **Option B (Multimodal Gemini Vision Pipeline):** Pass the base64 image data to Google Gemini 2.5 Flash Vision for preliminary landmark extraction (e.g., detecting gestational sac, CRL text tags, or placental position) with a strict disclaimer that automated image reading is non-diagnostic.
  - **Option C (Disable Image Upload):** Remove image upload from the AI intake entirely until a validated medical imaging pipeline is formally implemented.
- **Recommendation:** Option A. It avoids deceptive AI claims, eliminates heavy multimodal API costs, and preserves the image for the human doctor's in-person review via WhatsApp.

### CLN-DEC-02: Physician Persona vs. Virtual Assistant Identity (Finding CLN-02)
- **Context:** Currently, the system prompts instruct the AI to speak in the first person as "dr. Kemas Anhar, SpOG" and explicitly forbid AI disclaimers in general conversations.
- **Legal & Ethical Risk:** Under Indonesian Health Law (UU No. 17/2023) and Indonesian Medical Disciplinary Board (MKDKI) rules, practicing medicine requires a valid STR and SIP. An autonomous bot speaking as a named physician creates direct medical malpractice liability for Dr. Kemas.
- **Options:**
  - **Option A (Clinic Virtual Assistant - Recommended):** Reposition the AI persona as **"ArisMom AI — Asisten Virtual Klinik Arissa (Didampingi arahan klinis dr. Kemas Anhar, SpOG)"**. The AI uses first-person plural ("Kami di Klinik Arissa" or "Tim dr. Kemas") rather than impersonating the individual doctor. Always maintain an unobtrusive medical disclaimer.
  - **Option B (Maintain First-Person Persona with Mandatory Disclaimer):** Keep Dr. Kemas's first-person voice but strictly mandate an upfront AI disclosure badge on every message.
- **Recommendation:** Option A. Safely insulates the physician from unauthorized automated claims while maintaining warm, professional clinic branding.

### CLN-DEC-03: Resolving FAQ Hijacking of Medical Symptoms (Finding CLN-05)
- **Context:** Deterministic regexes for clinic schedules (`SCHEDULE_REGEX`) currently match any query containing words like "jadwal" or "buka", preempting clinical triage even when the patient mentions acute abdominal pain or bleeding.
- **Decision:** Enforce clinical priority ordering:
  1. Check for emergency triage keywords first.
  2. If symptoms or clinical keywords (pain, bleeding, pregnancy complaint) are present, suppress FAQ fast-path and route to medical triage.
  3. Only trigger the FAQ fast-path if no clinical distress markers are detected.

### CLN-DEC-04: Emergency Triage Term Expansion & Negation Handling (Finding CLN-03)
- **Context:** Current triage regex matches 12 keywords blindly, failing on negations ("tidak pendarahan") and missing common variations ("perdarahan hebat", "pecah ketuban", "kejang-kejang").
- **Decision:** 
  1. Implement negation pre-checking (e.g., regex negative lookbehinds or sentence negation detection for "tidak ada", "bukan", "sembuh").
  2. Add medical synonyms: "perdarahan", "pendarahan", "pecah ketuban", "cairan ketuban merembes", "kejang", "darah mengalir", "pingsan", "hilang kesadaran".
  3. Ensure that when clinical extraction emits `REKOMENDASI IGD`, the gateway sets `role: "system_triage"` so the frontend prominently renders the amber/red emergency card with the 119 dial button.

---

## 3. Legal & Regulatory Decisions (UU PDP No. 27/2022)

The following items are submitted for formal compliance alignment:

### PRV-DEC-01: Cross-Border Health Data Transfer Disclosure (Finding PRV-01)
- **Context:** Health data processed by Gemini Cloud crosses international borders to US-based Google servers.
- **Requirement:** UU PDP Pasal 56 mandates explicit disclosure of cross-border data transfers and assurance of equivalent protection standards.
- **Action:** Update `TermsPrivacyModal.tsx` and onboarding consent copy to explicitly state that AI-assisted analysis utilizes encrypted cloud services hosted by Google LLC under enterprise data protection standards.

### PRV-DEC-02: Minor Consent Handling (Finding PRV-04)
- **Context:** The system accepts patients aged 10–17 without verifying parental or legal guardian consent.
- **Requirement:** UU PDP Pasal 25 requires parental or guardian consent when processing personal data of children under 18 years old.
- **Action:** For patients under 18, require a checkbox confirming that consultation is undertaken with the knowledge and consent of a parent or legal guardian.

---

## 4. Clinician Review Checklist (`docs/audit/CLINICIAN_REVIEW.md`)
Prior to applying changes affecting medical triage patterns, clinic hours, or prompts, the changes must be logged in `docs/audit/CLINICIAN_REVIEW.md` and approved by the clinical director.
