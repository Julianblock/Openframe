# Reporting and privacy

Please use [private vulnerability reporting](https://github.com/Julianblock/Openframe/security/advisories/new) where enabled. Otherwise contact the maintainer privately before disclosing technical details. Do not post keys, private prompts, raw projects or diagnostic dumps in a public issue.

This is an early desktop build for trusted workstations. It has no account service or telemetry. The renderer runs sandboxed with context isolation, no Node integration, navigation denied, a restrictive content policy, and a sender-checked IPC dispatcher. Project data and media are ordinary local files, unencrypted. Keep them off shared drives. Treat .oframe files as sensitive because they contain prompts, source footage and job inputs.

API tokens are imported in the main process, encrypted through Electron safeStorage and stored separately. Basic-text Linux key storage is rejected. OS keyrings have platform-specific limitations. Delete plaintext token source files yourself. Never place credentials in scripts, prompts, graphs, project metadata or footage. Diagnostics export a fixed set of status fields. Provider authorization headers and response bodies are not logged. User-entered secrets in creative fields cannot be automatically identified.

Submitting external jobs transfers the selected inputs to the provider. Existing authorized queued jobs can start and outstanding jobs can poll on relaunch. An agent with write permission can modify local projects but cannot submit paid jobs. A local inference service may itself forward data. Verify its configuration. Imported workflow instructions are enumerated operations, never shell code.

Use patched FFmpeg builds. External decoders run as the user and are not separately sandboxed. Protocol restrictions, type checks, input bounds and checksums reduce risk without making malicious media safe. Only use trusted projects and graphs. Downloads require public IPv4 HTTPS and reject redirects. Some valid provider CDN configurations will fail. A failed download may still be billable. This release has not had an independent security audit.

Voice samples, typed transcripts, synthetic speech, derived clips and consent flags are sensitive project data. A project archive can contain them. The optional Python worker runs with local user privileges, offline model settings and a restricted environment. It is not an OS sandbox. Only install trusted upstream code and weights. The reference segment uses temporary storage with best-effort cleanup. Acknowledgments document user intent and cannot prove consent. Do not impersonate people. Disclose synthetic performances.

The assistant parses navigation and edit requests locally. Edits require a click. Optional Ollama replies are displayed as text and cannot call tools. After native confirmation, the local server receives the question, recent messages and project duration. Verify the server and model are local before sharing private material.
