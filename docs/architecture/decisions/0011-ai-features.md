# 0011 AI runs only on the server, assists staff first, and never publishes on its own

**Status:** Deferred, 2026-11-30 (decided with the product owner: no AI in the product for now)

> **Deferred.** Nothing below is built. Staff write and translate by hand, and alt text is typed
> in the admin. Being found and cited by AI assistants is unaffected: that is SEO
> ([SEO and AI standard](../../standards/seo-and-ai.md)) and needs no model. If AI is taken up
> later, this ADR is the starting point, with a monthly budget agreed first.

## Context
"AI" covers two things here: being found and cited by AI assistants (an SEO concern, see
[SEO and AI standard](../../standards/seo-and-ai.md)), and using a language model inside the
product. A small team writing in five languages benefits from drafting help; a public chatbot that
invents prices or church opening hours would damage trust.

## Decision
- All model calls go through `LalibelaWonders.Ai` from the API or worker. The browser never holds
  a model key or calls a model directly. Keys come from the environment.
- Models: `claude-sonnet-5-5` for drafting and the trip planner; `claude-haiku-5-5` for
  classification and short suggestions. Model ids live in configuration, not code.
- **Phase 1–3, staff-only assists (in admin):**
  - draft translations of a tour, destination or story into another locale → saved as
    `machine-draft`, published only after a human marks it `reviewed`;
  - suggest SEO title, meta description and image alt text within length limits;
  - summarise an enquiry and draft a reply or quote message for staff to edit and send;
  - tag uploaded photos (place, festival, product type) for the media library.
- **Phase 4, public trip planner:** answers only from our own published tours, guides and FAQs
  (retrieval over our content, with links to the pages used), never quotes a price not in the
  catalogue, and hands off to WhatsApp or a custom trip request. Rate limited, Turnstile protected,
  conversations stored without personal data beyond what the visitor submits.
- Every AI output is labelled in the admin, and every accepted suggestion is audited with the
  model id.
- No customer personal data (passport, payment details) is sent to a model.

## Consequences
- Usage costs are per call; a monthly budget and per-feature counters are shown in the admin.
- The features work without AI: if the model is unavailable, the admin falls back to manual editing.
