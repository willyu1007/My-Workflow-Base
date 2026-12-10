# My-Workflow-Base Rules

Reusable workflow contracts, conformance checks, and templates — NOT a runtime service, store, or deployed package. Copy `templates/host-runtime/` and `templates/scenario-module/` as scaffolds; consume `templates/web-workbench/` as a published package.

- **Product-agnostic**: no My-Chat/Education/Nurture semantics in reusable contracts or templates (ecosystem ownership docs live in `docs/context/ecosystem/`).
- **No LLM config**: no `.ai/llm` or prompt/model routing.
- **Distribution**: only the 3 paths in `docs/context/ecosystem/contract-distribution.md` (copy+hash, package, pinned-source).
- **Checks**: root `package.json` scripts.
