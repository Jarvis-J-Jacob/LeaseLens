# LeaseLens TODO

## Input screen
- [x] Large paste box for the agreement text.
- [x] File upload for PDF (text extracted in the browser) and images (text read by the vision model).
- [x] Full-width button "Check my agreement".
- [x] Button "Try a sample agreement" that loads the sample text and shows the full result at once.

## Sample agreement
- [x] About 400 words, realistic Bangalore rental agreement.
- [x] 6 risky clauses: 10-month deposit, 11-month lock-in with deposit loss, 1-month painting charge, 10% rent increase every 6 months, entry with no notice, tenant pays structural repairs.
- [x] 3 fair clauses: 2-month notice, clear rent due date, clear maintenance amount.
- [x] Clause about returning Annexure A items in the same condition.
- [x] "Annexure A: Furniture and Fittings" list: 1 sofa (3-seater), 1 double bed with mattress, 2 wardrobes, 1 dining table, 4 dining chairs, 1 refrigerator, 1 washing machine, 3 ceiling fans, 2 geysers, 1 TV unit.

## AI analysis (server side, no keys in the frontend)
- [x] Strict JSON for each risky clause: clause, risk (High/Medium/Low), meaning, why_it_matters, ask_landlord.
- [x] Compare with common Bangalore practice.
- [x] Retry one time when the JSON is not valid.

## Result screen
- [x] Lease Score 0-100 in a large circle: red 0-40, amber 41-70, green 71-100.
- [x] One-sentence summary below the score.
- [x] One card for each risky clause, sorted High to Low.
- [x] Each card: colored risk tag, meaning, why it matters, ask-landlord sentence with a Copy button.
- [x] "Copy all questions" button copies one WhatsApp-ready message.

## Language
- [x] Selector: English, ಕನ್ನಡ (Kannada), हिन्दी (Hindi).
- [x] The meaning, why-it-matters and ask-landlord text change language. The clause text stays in the source language.
- [x] Sample: all 3 languages saved, no new AI request.
- [x] Live agreement: translate only when a language is selected, then save the translation.

## Design
- [x] Mobile-first for 375 px, one accent color, much white space.
- [x] Header "LeaseLens" and tagline "Know what you sign."
- [x] Loading state "Reading your agreement..."
- [x] Footer "LeaseLens gives information, not legal advice."
- [x] Fonts show Kannada and Devanagari text correctly.

## Errors
- [x] Empty text: "Paste your agreement or try the sample."
- [x] Under 100 characters: "This text is too short to be an agreement."
- [x] AI failure: "Something went wrong. Please try again." No blank screen.

## Deploy and report
- [ ] Public URL, feature list, tech stack, and a test of the sample flow.
