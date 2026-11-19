---
trigger: manual
---

#plan first
##staging only, never touch prod, never print secrets. the triage regex is owner-managed, tests run only against staging with synthetic data, and the deploy scripts need explicit approval.