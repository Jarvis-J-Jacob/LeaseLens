This is not legal advice.

# LeaseLens risky clause library: residential rentals in Bangalore, Karnataka

This library holds 112 example clauses that are unfair or risky for a tenant in a Bangalore residential rental agreement. It covers the 14 clause types the brief asked for, 8 clauses in each type. The files are `clauses.json` (array of objects) and `clauses.csv` (same rows, one header line).

Each row has these fields: `id` (LL-BLR-001 to LL-BLR-112), `category`, `risky_text` (a typical example of the clause, written in the style of an Indian rent agreement), `plain_meaning` (one sentence, 25 words at most), `why_risky` (one sentence), `risk_level` (High, Medium or Low), `law_reference` (the Karnataka Rent Act 1999 or Model Tenancy Act 2021 provision, or "None found"), `safer_text` (a fairer replacement clause) and `source_url` (the page where the clause type or rule is documented).

## Counts

| Category | Clauses |
| --- | --- |
| deposit | 8 |
| lock-in | 8 |
| notice-period | 8 |
| painting-charges | 8 |
| cleaning-charges | 8 |
| rent-increase | 8 |
| maintenance | 8 |
| repairs | 8 |
| landlord-entry | 8 |
| subletting | 8 |
| pets | 8 |
| guests | 8 |
| broker-fees | 8 |
| deductions-at-move-out | 8 |
| **Total** | **112** |

Risk levels: 38 High, 52 Medium, 22 Low. 49 rows carry "None found" in `law_reference`.

## Sources

Primary law, read in full text:

1. The Karnataka Rent Act, 1999 (Karnataka Act 34 of 2001), Department of Parliamentary Affairs and Legislation, Government of Karnataka: https://dpal.karnataka.gov.in/storage/pdf-files/ao2001/34%20of%202001%20(E).pdf
2. The Model Tenancy Act, 2021, Ministry of Housing and Urban Affairs: https://mohua.gov.in/static/uploads/2025/11/0e6aea16d11ed1a622f1de43ff3710b4.pdf

Agreement templates, legal and property articles, and tenant discussion:

3. Hindustan Times, "Bengaluru tenant shocked by rental terms: 30 days' rent for painting, security deposit refund after a month and more" (real Bengaluru agreement clauses): https://www.hindustantimes.com/real-estate/real-estate-guide/bengaluru-tenant-shocked-by-rental-terms-30-days-rent-for-painting-security-deposit-refund-after-a-month-and-more-101788189814903.html
4. NoBroker, "Lock-In Period Clause in Rent Agreement" (typical lock-in wording and penalties): https://www.nobroker.in/rental-agreement/guides/lock-in-period-clause-in-rent-agreement/
5. NoBroker, "Karnataka Rent Control Act: Tenant Rights and Rental Laws Explained" (Bengaluru agreement rules, deposit practice): https://www.nobroker.in/rental-agreement/guides/karnataka-rent-control-act/
6. Claurivo, "Painting and Repainting Charges in Indian Rent Agreements: What is Fair?" (painting clauses and wear and tear): https://www.claurivo.com/blog/painting-and-repainting-charges-in-indian-rent-agreements
7. SANGAU, "Top Clauses Every Bangalore Rental Agreement Must Include" (entry, maintenance, pets, subletting, deposit clauses): https://sangau.com/knowledge-hub/documentation/top-clauses-every-bangalore-rental-agreement-must-include
8. Business Standard, "From lock-ins to rent hikes: Rental clauses that can trip up tenants" (lawyer interviews on lock-in, deposit and maintenance clauses): https://www.business-standard.com/finance/personal-finance/from-lock-ins-to-rent-hikes-rental-clauses-that-can-trip-up-tenants-125072200869_1.html
9. Times of India, "Want a conflict-free rent agreement? Know these clauses for landlords and tenants" (clause checklist from advocates): https://timesofindia.indiatimes.com/business/india-business/want-a-conflict-free-rent-agreement-know-these-clauses-for-landlords-and-tenants/articleshow/108588499.cms
10. ToletForRent, "Rent Agreement in Bangalore" (Bangalore template terms and fair standard clauses): https://www.toletforrent.com/rent-agreement/bangalore
11. Reddit r/bangalorerentals, "Landlord deducted one month rent (24k) as painting charges even though he never painted the flat" (tenant experience): https://www.reddit.com/r/bangalorerentals/comments/1oozh9j/need_advice_landlord_deducted_one_month_rent_24k/

## How the law references were checked

Every section number in `law_reference` was read in the official PDF of the Act, not taken from a summary. The Karnataka Rent Act 1999 references are section 4 (tenancy agreement in writing), 9 (revision of rent limited to 10% a year of an agreed improvement cost), 10 (written notice of revision), 11 (unlawful charges), 16 (written receipt for rent and other payments), 27 (protection of tenants, grounds for eviction), 32 (subletting only with written consent, no premium for consent), 47 (landlord's duty to keep the premises in good repair, and the tenant's right to repair and deduct after notice) and 48 with Schedule V Part B (tenant's day-to-day repairs).

The Model Tenancy Act 2021 references are section 4 (written agreement informed to the Rent Authority), 5 (period of tenancy), 7 (subletting by supplementary agreement), 8 and 9 (rent and revision), 11 (security deposit capped at two months' rent for residential premises and refunded on vacant possession), 12 (agreement in duplicate), 13 (receipt for rent), 15 (repairs, Second Schedule, deduction from rent), 16 (tenant's duties), 17 (entry after 24 hours written notice, not before sunrise or after sunset), 20 (no withholding of essential supply), 21 (eviction grounds), 23 (enhanced rent for holding over), 24 (refund of advance rent) and 29 (one month notice by a tenant where the agreement is silent).

Where no section applies to the clause type, the row says "None found". This is common for broker fees, pet and guest rules, cleaning charges and fixed painting charges: they are contract terms, and the Acts do not regulate them directly.

## Limits of this data

The Model Tenancy Act 2021 is a model law for states. Karnataka has not enacted it as binding law, so its sections are used here as a benchmark of fair practice, not as rules a Bengaluru landlord must follow. The Karnataka Rent Act 1999 applies only to premises and areas covered by its application provisions, and parts of the state's rental market operate outside it, so a section may not bind a particular tenancy.

`risky_text` is a typical example written for this library. It follows wording patterns seen in Bengaluru agreements and in the sources above, but it is not copied from any single signed agreement, and it is not a quotation. Source pages change or move; check them before relying on them.

Section numbers were verified against the PDFs listed above as they were on 29 November 2026. Amendments, notifications and court decisions after that date are not reflected. Risk levels are editorial judgements about how much money or security the clause puts at stake, not legal conclusions. A tenant with a real dispute should speak to a lawyer or approach the Karnataka Rent Authority or Rent Court. This library is general information only.

This is not legal advice.
