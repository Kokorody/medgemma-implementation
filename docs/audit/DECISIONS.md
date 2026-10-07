# Architectural, Clinical & Privacy Decision Records (Weighted Scoring Matrix)
**Project:** MedGemma OB/GYN Consultation Gateway (v1.1.0)  
**Target:** Klinik Arissa (dr. Kemas Anhar, SpOG, MARS), Palembang, Indonesia  
**Audit Phase:** Phase 2 Decision Matrix & Consensus Records  
**Evaluation Weights:**  
- **Patient Safety (35%)**
- **Privacy & Legal / UU PDP (20%)**
- **Reliability & Availability (15%)**
- **Cost & Resource Efficiency (10%)**
- **Simplicity & Maintainability (10%)**
- **Latency & User Experience (10%)**

---

## 1. Core Architectural & Security Decisions

### DEC-01: Rate-Limit Trust Model & Storage Architecture
- **Finding:** SEC-01 (Unauthenticated LLM proxy), SEC-02 (Spoofable IP key via headers), SEC-03 (Uncapped spend).
- **Options Evaluated:**
  - **Option 1: In-process limiter with Trusted Reverse-Proxy CIDR validation + fallback to socket IP + route protection + daily token cap.**  
    *Weights:* Safety: 5 (1.75) | Privacy: 4 (0.80) | Reliability: 5 (0.75) | Cost: 5 (0.50) | Simplicity: 5 (0.50) | Latency: 5 (0.50) -> **Score: 4.80**
  - **Option 2: Redis-backed distributed rate limiter.**  
    *Weights:* Safety: 5 (1.75) | Privacy: 4 (0.80) | Reliability: 3 (0.45) | Cost: 2 (0.20) | Simplicity: 2 (0.20) | Latency: 4 (0.40) -> **Score: 3.80**
  - **Option 3: Strict socket-only IP limiter (ignore all headers).**  
    *Weights:* Safety: 3 (1.05) | Privacy: 4 (0.80) | Reliability: 3 (0.45) | Cost: 4 (0.40) | Simplicity: 5 (0.50) | Latency: 5 (0.50) -> **Score: 3.70** (breaks behind Cloudflare/Cloud Run).
- **Decision:** **Option 1 (Score 4.80).**  
  *Rationale:* Eliminates the spoofing vulnerability completely by validating client IP headers only when the direct connection is from a trusted proxy (e.g., loopback or Cloudflare CIDR). Protects all routes (including `/api/lmstudio/*` which is disabled or admin-gated) and adds an hourly spend cap without introducing external Redis infrastructure.

---

### DEC-02: Session Integrity & Turn-Cap Architecture
- **Finding:** SEC-09 (Client role forgery), CLN-03 (30-turn cap bypass), PRV-05 (Phantom 403 timeout & purge).
- **Options Evaluated:**
  - **Option 1: Signed (HMAC-SHA256) Stateless Session Token.**  
    Issued on initial intake or first turn. Contains `{session_id, created_at, turn_count, consent_given}` signed by server secret. Token is validated on every request. Client cannot forge turn counts or past doctor statements. Enforces true 30-minute inactivity timeout (HTTP 403) and 30-turn cap truthfully while remaining 100% database-free.  
    *Weights:* Safety: 5 (1.75) | Privacy: 5 (1.00) | Reliability: 5 (0.75) | Cost: 5 (0.50) | Simplicity: 4 (0.40) | Latency: 5 (0.50) -> **Score: 4.90**
  - **Option 2: Server-side Persistent Database (PostgreSQL / SQLite).**  
    *Weights:* Safety: 4 (1.40) | Privacy: 3 (0.60) | Reliability: 3 (0.45) | Cost: 2 (0.20) | Simplicity: 2 (0.20) | Latency: 4 (0.40) -> **Score: 3.25**
  - **Option 3: Pure client-supplied stateless history with relaxed validation.**  
    *Weights:* Safety: 2 (0.70) | Privacy: 3 (0.60) | Reliability: 4 (0.60) | Cost: 4 (0.40) | Simplicity: 5 (0.50) | Latency: 5 (0.50) -> **Score: 3.30**
- **Decision:** **Option 1 (Score 4.90).**  
  *Rationale:* Provides cryptographic tamper-resistance for turn caps and inactivity timeouts without persistent storage liability under UU PDP.

---

### DEC-03: Triage Strategy (Deterministic Floor vs. LLM Escalation)
- **Finding:** CLN-03 (Regex negation blindness and missing synonyms), CLN-04 (Latest-message only).
- **Options Evaluated:**
  - **Option 1: Normalized Negation-Aware Deterministic Floor + Multi-turn Context Scan + Escalation-Only LLM Support.**  
    Deterministic layer is strictly non-negotiable and cannot be downgraded. Normalizes spelling (`perdarahan`, `pendarahan`, `pecah ketuban`, `ngucur`), detects negation particles (`tidak ada`, `bukan`), scans both current message and initial complaint, and checks high-risk context (e.g. 3rd trimester + prior C-section with severe pain). LLM layers can escalate to IGD triage, but can NEVER downgrade a deterministic triage flag.  
    *Weights:* Safety: 5 (1.75) | Privacy: 5 (1.00) | Reliability: 5 (0.75) | Cost: 5 (0.50) | Simplicity: 4 (0.40) | Latency: 5 (0.50) -> **Score: 4.90**
  - **Option 2: Pure LLM-based Triage Classifier.**  
    *Weights:* Safety: 2 (0.70) | Privacy: 4 (0.80) | Reliability: 2 (0.30) | Cost: 3 (0.30) | Simplicity: 3 (0.30) | Latency: 2 (0.20) -> **Score: 2.60**
  - **Option 3: Static 12-keyword list as-is.**  
    *Weights:* Safety: 1 (0.35) | Privacy: 3 (0.60) | Reliability: 4 (0.60) | Cost: 5 (0.50) | Simplicity: 5 (0.50) | Latency: 5 (0.50) -> **Score: 3.05**
- **Decision:** **Option 1 (Score 4.90).**  
  *Rationale:* Guarantees sub-millisecond emergency safety while preventing alert fatigue caused by negation blindness.

---

### DEC-04: Drug Guardrail Strategy
- **Finding:** CLN-06 (Dangerous text inversion, missing Indonesian abortifacients, skipped on fallback).
- **Options Evaluated:**
  - **Option 1: Context-Aware Dual-Stage Drug Guardrail with Complete Route Enforcement.**  
    Expands catalog to include Indonesian abortifacients (`gastrul`, `misoprostol`, `cytotec`, `mifepristone`, `obat pelancar haid`, `obat penggugur`), 3rd-trimester contraindicated NSAIDs (`ibuprofen`), and prescription dosages. Preserves protective clinical warnings ("jangan minum misoprostol") while redacting unprompted recommendations. Executed across ALL response routes (MEDICAL, GENERAL, FAQ, degraded fallback).  
    *Weights:* Safety: 5 (1.75) | Privacy: 5 (1.00) | Reliability: 5 (0.75) | Cost: 5 (0.50) | Simplicity: 4 (0.40) | Latency: 5 (0.50) -> **Score: 4.90**
  - **Option 2: Simple blind string replacement across existing 8 keywords.**  
    *Weights:* Safety: 2 (0.70) | Privacy: 4 (0.80) | Reliability: 4 (0.60) | Cost: 5 (0.50) | Simplicity: 5 (0.50) | Latency: 5 (0.50) -> **Score: 3.50**
- **Decision:** **Option 1 (Score 4.90).**  
  *Rationale:* Protects clinical meaning while eliminating pharmacological liability and unauthorized termination instructions.

---

### DEC-05: Provider Abstraction & Latency Governance
- **Finding:** OPS-02 (Latency cascade exceeding client 60s timeout), CLN-07 (Provenance omission).
- **Options Evaluated:**
  - **Option 1: Unified Provider Pipeline with a Strict 40s Backend Deadline Budget & Circuit Breaker.**  
    Encapsulates providers (GGUF, LM Studio, Gemini Primary, Gemini Fallback). Computes remaining deadline budget before each hop; if remaining budget < 8s, falls back immediately to structured clinical summary rather than timing out. Circuit breaker trips if LM Studio port 1234 fails twice. Returns execution metadata (model used, latency) in response.  
    *Weights:* Safety: 5 (1.75) | Privacy: 4 (0.80) | Reliability: 5 (0.75) | Cost: 4 (0.40) | Simplicity: 4 (0.40) | Latency: 5 (0.50) -> **Score: 4.60**
  - **Option 2: Ad-hoc nested timeouts with client timeout raised to 120s.**  
    *Weights:* Safety: 3 (1.05) | Privacy: 4 (0.80) | Reliability: 3 (0.45) | Cost: 3 (0.30) | Simplicity: 3 (0.30) | Latency: 1 (0.10) -> **Score: 3.00**
- **Decision:** **Option 1 (Score 4.60).**  
  *Rationale:* Ensures the backend always returns before the frontend's 60s abort controller fires, eliminating 504 Gateway Timeouts.

---

### DEC-06: Config & Clinic Metadata Single Source of Truth
- **Finding:** CLN-08 (Duplicated hours/phone/prices), OPS-01 (Port 8000 vs 8080 drift).
- **Options Evaluated:**
  - **Option 1: Centralized Configuration Module (`backend/config.py`) using Pydantic Settings.**  
    Single definition for clinic hours, WhatsApp number, pricing, and ports. Exposed to frontend via a `/api/clinic-config` endpoint and mirrored in frontend config.  
    *Weights:* Safety: 4 (1.40) | Privacy: 5 (1.00) | Reliability: 5 (0.75) | Cost: 5 (0.50) | Simplicity: 5 (0.50) | Latency: 5 (0.50) -> **Score: 4.65**
  - **Option 2: Retain decentralized `os.getenv` with manual synchronization.**  
    *Weights:* Safety: 2 (0.70) | Privacy: 3 (0.60) | Reliability: 3 (0.45) | Cost: 5 (0.50) | Simplicity: 3 (0.30) | Latency: 5 (0.50) -> **Score: 3.05**
- **Decision:** **Option 1 (Score 4.65).**  
  *Rationale:* Eliminates port drift, fixes missing dependencies (`tenacity`), and ensures clinic operational facts never go out of sync.

---

## 2. Clinical & Ethical Decisions (dr. Kemas Anhar, SpOG Alignment)

### CLN-DEC-01: Ultrasound Image Handling (CLN-01)
- **Options Evaluated:**
  - **Option 1 (Transparent Triage & WhatsApp Package - Recommended):** Retain image upload for WhatsApp referral to human clinic staff. Explicitly state in the AI chat response that the AI bot does not interpret ultrasound images and that scan images will be reviewed by Dr. Kemas in person.  
    *Score:* **5.00**
  - **Option 2 (Gemini Vision OCR / Landmark Extraction):** Send base64 image to Gemini 2.5 Flash Vision for preliminary text extraction.  
    *Score:* **2.85** (high hallucination risk in obstetric ultrasound, prohibitive API cost).
  - **Option 3 (Remove image upload entirely):**  
    *Score:* **3.80** (degrades patient conversion from Linktree).
- **Decision:** **Option 1 (Score 5.00).**  
  *Rationale:* Eliminates false patient reassurance and clinical misdiagnosis risk while maintaining the Linktree booking pipeline.

---

### CLN-DEC-02: Bot Identity & Persona (CLN-02)
- **Options Evaluated:**
  - **Option 1 (Clinic Virtual Assistant Persona - Recommended):** Reposition the AI as **"ArisMom AI — Asisten Virtual Edukasi & Triase Klinik Arissa (di bawah bimbingan dr. Kemas Anhar, SpOG, MARS)"**. Uses warm clinic voice ("Kami di Klinik Arissa"), always carries a subtle medical disclaimer, and eliminates direct personal physician impersonation.  
    *Score:* **5.00**
  - **Option 2 (Keep first-person impersonation "Saya dr. Kemas" with footer disclaimer):**  
    *Score:* **2.10** (severe malpractice & medical board exposure).
- **Decision:** **Option 1 (Score 5.00).**  
  *Rationale:* Safeguards Dr. Kemas personally from regulatory sanctions under UU No. 17/2023 while maintaining a caring, maternal clinic tone.

---

### CLN-DEC-03: Clinic FAQ vs. Medical Complaint Priority (CLN-05)
- **Options Evaluated:**
  - **Option 1: Clinical Symptom Check Before FAQ Intercept.**  
    If clinical distress keywords (kram, flek, pusing, nyeri, mual, janin) are detected in the query, bypass the deterministic FAQ intercept and route to clinical triage, even if the query mentions "jadwal" or "buka".  
    *Score:* **5.00**
  - **Option 2: Status quo (FAQ regex executed before clinical gatekeeper).**  
    *Score:* **2.20**
- **Decision:** **Option 1 (Score 5.00).**  
  *Rationale:* Patient medical safety takes absolute precedence over clinic operational inquiries.

---

## 3. Selected High-Value Enhancements Beyond Bug Fixes

Applying the same weighted matrix (Patient Safety 35%, Privacy/Legal 20%, Reliability 15%, Cost 10%, Simplicity 10%, Latency 10%), the following **4 enhancements** are selected:

1. **Enhancement 1: Cryptographic Stateless HMAC Session Tokens (Score: 4.90)**  
   *Value:* Truly enforces turn limits, session expiration, and tamper-proof intake data without storing sensitive health data in a database.
2. **Enhancement 2: Dynamic Clinic Operational Hours & Out-of-Hours Night/Holiday Alerting (Score: 4.85)**  
   *Value:* Proactively detects if the user is messaging outside of clinic operating hours (Mon–Sat 20:00–22:00 WIB) and alerts them to proceed to 24/7 hospital emergency rooms if acute symptoms are present.
3. **Enhancement 3: Automated PII Masking Expansion (Score: 4.80)**  
   *Value:* Masks Indonesian honorific names (`Ibu ...`, `Ny. ...`), formatted phone numbers (`0812-3456-7890`), and emails before transmission to any external logs or LLMs, adhering strictly to UU PDP No. 27/2022.
4. **Enhancement 4: Circuit-Breaker Pipeline with Unified 40s Backend Deadline (Score: 4.60)**  
   *Value:* Prevents client 504 timeouts and eliminates wasted GPU/cloud compute on disconnected clients.

### Rejected Enhancements (and Rationale)
- *Rejected: Persistent PostgreSQL / SQLite Database.* (Score: 3.15). Storing patient medical chats on disk introduces substantial UU PDP data security, breach notification, and right-to-erasure liabilities for a single-node clinic setup.
- *Rejected: Autonomous Multimodal Ultrasound AI Diagnostic Engine.* (Score: 2.85). Automated ultrasound reading by general LLMs has high hallucination rates and creates unacceptable clinical risk.
- *Rejected: Live WhatsApp Chatbot Bridge.* (Score: 3.20). Out of scope for the web gateway and increases vendor lock-in.
