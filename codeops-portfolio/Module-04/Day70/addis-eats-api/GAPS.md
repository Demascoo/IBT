# Known Gaps (Day 70 Audit)

1. **No Database:** In-memory repositories; data is lost on server restart.
2. **Auth Refresh:** Refresh tokens are not stored/revoked (Module 7 concern).
3. **File Storage:** Local disk only; S3 is not wired yet.
4. **Throttling:** In-memory counters; multiple instances would bypass limits.
5. **Email:** Console mailer only; no real SMTP provider wired.
6. **AI:** FakeAiService is used; real OpenAI keys not configured.
7. **Testing:** Only API tests exist; no unit tests for services.